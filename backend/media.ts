import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { authorize, Denied, type Principal } from './auth.ts';
type Mime='image/jpeg'|'image/png'|'video/mp4'|'video/webm'|'application/pdf';
type Purpose='product'|'verification'|'receipt';
type Validation={clean:boolean; sanitized?:Buffer; width?:number;height?:number;duration?:number};
type Validator=(bytes:Buffer,mime:Mime)=>Promise<Validation>;
type Metadata={id:string;owner:string;mime:Mime;purpose:Purpose;size:number;digest:string;consent:boolean;status:'pending'|'approved'|'withdrawn';derivative:boolean};
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const limits:Record<Mime,number>={'image/jpeg':6*1024**2,'image/png':6*1024**2,'video/mp4':12*1024**2,'video/webm':12*1024**2,'application/pdf':5*1024**2};
function signature(bytes:Buffer,mime:Mime){
  if(bytes.length<12)return false;
  switch(mime){
    case 'image/jpeg':return bytes.subarray(0,3).equals(Buffer.from([255,216,255]))&&bytes.subarray(-2).equals(Buffer.from([255,217]));
    case 'image/png':return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    case 'video/mp4':return bytes.subarray(4,8).toString()==='ftyp';
    case 'video/webm':return bytes.subarray(0,4).equals(Buffer.from([26,69,223,163]));
    case 'application/pdf':return bytes.subarray(0,5).toString()==='%PDF-' && bytes.subarray(-1024).includes(Buffer.from('%%EOF'));
  }
}
export class PrivateMedia {
  #root:string;#validator:Validator;#records=new Map<string,Metadata>();#busy=0;
  private constructor(root:string,validator:Validator){this.#root=root;this.#validator=validator;}
  // Dedicated OS-created temp directory; nothing lives in public assets or the build output.
  static async open(validator:Validator){return new PrivateMedia(await mkdtemp(join(tmpdir(),'hos-synthetic-media-')),validator);}
  async upload(p:Principal,owner:string,purpose:Purpose,mime:Mime,input:Buffer,consent:boolean){
    authorize(p,['supplier','owner','staff','warehouse']);
    if(p.role==='supplier'&&(p.org!==owner||purpose==='receipt'))throw new Denied();
    if(p.role==='warehouse'&&purpose!=='receipt')throw new Denied();
    if(!['product','verification','receipt'].includes(purpose)||!Object.hasOwn(limits,mime)||!Buffer.isBuffer(input)||input.length>limits[mime]||!signature(input,mime)|| (purpose==='product'&&(!consent||mime==='application/pdf')))throw new Denied();
    if(this.#busy>=2||this.#records.size>=100||[...this.#records.values()].filter(r=>r.owner===owner).length>=20)throw new Denied();
    const original=Buffer.from(input);this.#busy++;
    const id=randomUUID();
    try{
      const v=await this.#validator(original,mime);if(!v.clean)throw new Denied();
      // Validator must decode and sanitize media. No original is ever made public.
      if(mime.startsWith('image/')&&(!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width!<=0||v.height!<=0||v.width!*v.height!>30_000_000))throw new Denied();
      if(mime.startsWith('video/')&&(!Number.isFinite(v.duration)||v.duration!<=0||v.duration!>60))throw new Denied();
      const derivative=v.sanitized?Buffer.from(v.sanitized):undefined;
      if(purpose==='product'&&(!derivative||derivative.length>limits[mime]||!signature(derivative,mime)))throw new Denied();
      if(this.#records.size>=100||[...this.#records.values()].filter(r=>r.owner===owner).length>=20)throw new Denied();
      await writeFile(join(this.#root,id),original,{flag:'wx',mode:0o600});
      if(derivative&&purpose==='product')await writeFile(join(this.#root,id+'.public'),derivative,{flag:'wx',mode:0o600});
      const meta:Metadata={id,owner,mime,purpose,size:original.length,digest:digest(original),consent:purpose==='product'&&consent,status:'pending',derivative:!!derivative&&purpose==='product'};
      this.#records.set(id,meta);return {id,purpose,mime,status:meta.status,size:meta.size};
    }catch(e){await rm(join(this.#root,id),{force:true});await rm(join(this.#root,id+'.public'),{force:true});throw e;}
    finally{this.#busy--;}
  }
  #get(id:string){const meta=this.#records.get(id);if(!meta)throw new Denied();return meta;}
  async privateRead(p:Principal,id:string){
    const meta=this.#get(id);authorize(p,['supplier','owner','staff','warehouse']);
    if(meta.status==='withdrawn'||(p.role==='supplier'&&p.org!==meta.owner)||(p.role==='warehouse'&&meta.purpose!=='receipt'))throw new Denied();
    const data=await readFile(join(this.#root,meta.id));if(this.#get(id).status==='withdrawn'||digest(data)!==meta.digest)throw new Denied();
    return {data,mime:meta.mime,disposition:'attachment',cacheControl:'no-store'};
  }
  approve(p:Principal,id:string){authorize(p,['owner']);const m=this.#get(id);if(m.status!=='pending'||m.purpose!=='product'||!m.consent||!m.derivative)throw new Denied();m.status='approved';}
  withdraw(p:Principal,id:string){authorize(p,['owner','supplier']);const m=this.#get(id);if(p.role==='supplier'&&p.org!==m.owner)throw new Denied();m.status='withdrawn';m.consent=false;}
  // Synthetic projection only. Not mounted as a public endpoint. Product publication has additional stock/price gates.
  async approvedDerivative(id:string){const m=this.#get(id);if(m.status!=='approved'||!m.consent||m.purpose!=='product'||!m.derivative)throw new Denied();const data=await readFile(join(this.#root,m.id+'.public'));if(m.status!=='approved'||!m.consent)throw new Denied();return {data,mime:m.mime};}
  async close(){await rm(this.#root,{recursive:true,force:true});this.#records.clear();}
}
