// Local-only backend foundation. No production route imports this module.
import { randomBytes, scrypt, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv } from 'node:crypto';
const derive = (password:string,salt:Buffer,length:number,options:Parameters<typeof scrypt>[3]) => new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,length,options,(err,key)=>err?reject(err):resolve(key)));
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const same = (a: string,b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export type Role = 'owner'|'staff'|'warehouse'|'finance'|'supplier'|'retail'|'wholesale';
export type Kind = 'platform'|'artisan'|'customer'|'trade';
export type Locale = 'en'|'si'|'ta';
export type Account = { id:string; email:string; passwordHash:string; active:boolean; verified:boolean; version:number; org:string; kind:Kind; role:Role; approved:boolean; locale:Locale; mfa?:string; lastMfaStep?:number };
export type Principal = Readonly<{id:string;org:string;role:Role;locale:Locale;version:number}>;
const roleKind:Record<Role,Kind> = {owner:'platform',staff:'platform',warehouse:'platform',finance:'platform',supplier:'artisan',retail:'customer',wholesale:'trade'};
const privileged = (role:Role) => roleKind[role] === 'platform';
export class Denied extends Error { constructor(){super('Request not permitted');} }
export function authorize(p:Principal, roles:readonly Role[], org?:string) {
  if (!roles.includes(p.role) || (org !== undefined && p.org !== org)) throw new Denied();
}
export async function passwordHash(password:string):Promise<string> {
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password)>256) throw new Denied();
  const salt=randomBytes(16);
  const key=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}) as Buffer;
  return 'scrypt-v1:'+salt.toString('hex')+':'+key.toString('hex');
}
export async function verifyPassword(password:string, stored:string) {
  if (typeof password!=='string' || Buffer.byteLength(password)>256 || !/^scrypt-v1:[0-9a-f]{32}:[0-9a-f]{128}$/.test(stored)) return false;
  const [,salt,key]=stored.split(':');
  const actual=await derive(password,Buffer.from(salt!,'hex'),64,{N:32768,r:8,p:1,maxmem:64*1024*1024}) as Buffer;
  return timingSafeEqual(actual,Buffer.from(key!,'hex'));
}
// Operator-provisioned MFA secret encrypted at rest; onboarding UI and recovery remain gated.
export function encryptMfa(secret:Buffer,key:Buffer) {
  if(key.length!==32 || secret.length<20) throw new Denied();
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  return Buffer.concat([iv,cipher.update(secret),cipher.final(),cipher.getAuthTag()]).toString('base64url');
}
export function decryptMfa(value:string,key:Buffer) {
  const blob=Buffer.from(value,'base64url');
  const cipher=createDecipheriv('aes-256-gcm',key,blob.subarray(0,12));
  cipher.setAuthTag(blob.subarray(-16));
  return Buffer.concat([cipher.update(blob.subarray(12,-16)),cipher.final()]);
}
export function totp(secret:Buffer, step:number) {
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));
  const mac=createHmac('sha1',secret).update(counter).digest(),off=mac[mac.length-1]! & 15;
  return String((mac.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,'0');
}
type Session={accountId:string;version:number;csrfHash:string;created:number;last:number; mfa:boolean};
export class LocalAuth {
  #accounts: Map<string,Account>;
  #sessions = new Map<string,Session>();
  #throttles=new Map<string,{count:number;until:number}>();
  #activeChecks=0;
  #dummy:string;
  #key:Buffer;
  #clock:()=>number;
  constructor(accounts:Account[],dummyHash:string,key:Buffer,clock=Date.now) {
    this.#accounts=new Map(accounts.map(a=>[a.id,{...a}]));this.#dummy=dummyHash;this.#key=Buffer.from(key);this.#clock=clock;
  }
  #eligible(a:Account|undefined):a is Account {
    return !!a && a.active && a.verified && a.approved && roleKind[a.role]===a.kind;
  }
  #throttle(key:string,limit:number,now:number) {
    const prior=this.#throttles.get(key);
    if(!prior||prior.until<=now){
      if(this.#throttles.size>=2048) {for(const [k,v] of this.#throttles) if(v.until<=now)this.#throttles.delete(k);}
      if(this.#throttles.size>=2048) throw new Denied();
      this.#throttles.set(key,{count:1,until:now+60_000});return;
    }
    if(prior.count>=limit)throw new Denied(); prior.count++;
  }
  async login(email:string,password:string,code?:string,source='local') {
    if (typeof email!=='string'||email.length>254||typeof password!=='string'||Buffer.byteLength(password)>256)throw new Denied();
    const now=this.#clock(), normalized=email.trim().toLowerCase();
    this.#throttle('source:'+hash(source),30,now);this.#throttle('account:'+hash(normalized),5,now);
    if(this.#activeChecks>=2)throw new Denied();
    const account=[...this.#accounts.values()].find(a=>a.email===normalized);
    this.#activeChecks++;
    let matched:boolean;
    try{matched=await verifyPassword(password,account?.passwordHash??this.#dummy);}finally{this.#activeChecks--;}
    if(!matched||!this.#eligible(account))throw new Denied();
    const requiresMfa=privileged(account.role);
    if(requiresMfa){
      if(!account.mfa||typeof code!=='string'||!/^\d{6}$/.test(code))throw new Denied();
      const secret=decryptMfa(account.mfa,this.#key), current=Math.floor(this.#clock()/30_000);
      const step=[current-1,current,current+1].find(s=>s>=0&&s>(account.lastMfaStep??-1)&&same(totp(secret,s),code));
      secret.fill(0);
      if(step===undefined)throw new Denied(); account.lastMfaStep=step;
    }
    const now2=this.#clock();
    for(const [k,v] of this.#sessions)if(now2-v.last>=30*60_000||now2-v.created>=8*60*60_000)this.#sessions.delete(k);
    if(this.#sessions.size>=4096)throw new Denied();
    const raw=token(),csrf=token();
    this.#sessions.set(hash(raw),{accountId:account.id,version:account.version,created:now2,last:now2,csrfHash:hash(csrf),mfa:requiresMfa});
    return {token:raw,csrf,cookie:'__Host-hos_session='+raw+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800'};
  }
  authenticate(raw:string,write=false,csrf?:string):Principal {
    if(typeof raw!=='string'||!/^[\w-]{43}$/.test(raw))throw new Denied();
    const id=hash(raw),s=this.#sessions.get(id),now=this.#clock();
    const a=s&&this.#accounts.get(s.accountId);
    if(!s||!this.#eligible(a)||a.version!==s.version||(privileged(a.role)&&!s.mfa)||now-s.last>=30*60_000||now-s.created>=8*60*60_000){this.#sessions.delete(id);throw new Denied();}
    if(write&&(typeof csrf!=='string'||csrf.length!==43||!same(hash(csrf),s.csrfHash)))throw new Denied();
    s.last=now;return Object.freeze({id:a.id,org:a.org,role:a.role,locale:a.locale,version:a.version});
  }
  logout(raw:string,csrf:string){this.authenticate(raw,true,csrf);this.#sessions.delete(hash(raw));}
  // Local operator fixture control only; not exposed as an endpoint.
  revokeAccount(id:string){const a=this.#accounts.get(id);if(a){a.active=false;a.version++;}}
}
