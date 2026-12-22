import { randomUUID, createHash } from 'node:crypto';
import { authorize, Denied, type Principal } from './auth.ts';
type Currency='GBP'|'EUR'|'LKR'|'USD';
type Lot={id:string; supplier:string; product:string; available:number; received:number; reserved:number; sold:number; agreedMinor:number; currency:Currency; retailMinor:number; wholesaleMinor:number; landedMinor:number; customerRef?:string; ownership:'supplier'|'platform'; unique:boolean};
type Order={id:string; buyer:string; lot:string; qty:number; priceMinor:number; supplierMinor:number; currency:Currency; status:'reserved'|'sold'|'cancelled'};
type Posting={account:string;debit:number;credit:number};
type Entry={id:string;supplier:string;currency:Currency;source:string;postings:Posting[];payableDelta:number};
type Batch={id:string;supplier:string;currency:Currency;amount:number;preparer:string;approver?:string;status:'draft'|'approved'|'recorded'};
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const positive=(n:number)=>valid(n)&&n>0;
const check=(x:unknown)=>{if(!x)throw new Denied();};
const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
type State={lots:Lot[];orders:Order[];journal:Entry[];batches:Batch[];ops:Record<string,{digest:string;result:unknown}>;audit:{actor:string;action:string;id:string}[]};
export class SyntheticCommerce {
  #s:State;
  #queue:Promise<unknown>=Promise.resolve();
  constructor(lots:Lot[]){
    const originals=new Set<string>(), ids=new Set<string>();
    for(const l of lots){check(!ids.has(l.id)&&[l.available,l.received,l.reserved,l.sold,l.agreedMinor,l.retailMinor,l.wholesaleMinor,l.landedMinor].every(valid)&&l.available+l.reserved+l.sold===l.received);
      if(l.unique){check(l.received===1&&!originals.has(l.product));originals.add(l.product);}ids.add(l.id);}
    this.#s={lots:structuredClone(lots),orders:[],journal:[],batches:[],ops:Object.create(null),audit:[]};
  }
  // Serialized copy-on-write fixture transaction; not a substitute for database row locks.
  #tx<T>(p:Principal,operation:string,key:string,input:unknown,fn:(s:State)=>T):Promise<T>{
    if(!/^[\w-]{1,80}$/.test(key))return Promise.reject(new Denied());
    const mapKey=digest([p.id,p.org,p.version,operation,key]),fingerprint=digest(input);
    const job=this.#queue.then(()=>{
      const existing=this.#s.ops[mapKey];if(existing){check(existing.digest===fingerprint);return structuredClone(existing.result) as T;}
      const next=structuredClone(this.#s),result=fn(next);
      next.ops[mapKey]={digest:fingerprint,result:structuredClone(result)};
      next.audit.push({actor:p.id,action:operation,id:key});this.#s=next;return structuredClone(result);
    });this.#queue=job.catch(()=>undefined);return job;
  }
  supplierView(p:Principal) {
    authorize(p,['supplier']);
    return this.#s.lots.filter(l=>l.supplier===p.org).map(l=>({id:l.id,product:l.product,received:l.received,available:l.available,reserved:l.reserved,sold:l.sold,agreedMinor:l.agreedMinor,currency:l.currency}));
  }
  buyerOrders(p:Principal){
    authorize(p,['retail','wholesale']);return this.#s.orders.filter(o=>o.buyer===p.org).map(({id,lot,qty,priceMinor,currency,status})=>({id,lot,qty,priceMinor,currency,status}));
  }
  reserve(p:Principal,lotId:string,qty:number,key:string) {
    authorize(p,['retail','wholesale']);check(positive(qty));
    return this.#tx(p,'reserve',key,{lotId,qty},s=>{
      const l=s.lots.find(l=>l.id===lotId);if(!l||l.available<qty)throw new Denied();
      // Fixture trade prices are accessible only to approved wholesale sessions. No client price/currency.
      const price=p.role==='wholesale'?l.wholesaleMinor:l.retailMinor;
      check(valid(price*qty)&&valid(l.agreedMinor*qty));l.available-=qty;l.reserved+=qty;
      const order:Order={id:randomUUID(),buyer:p.org,lot:l.id,qty,priceMinor:price,supplierMinor:l.agreedMinor,currency:l.currency,status:'reserved'};
      s.orders.push(order);return {id:order.id,qty,priceMinor:price,currency:order.currency,status:order.status};
    });
  }
  cancel(p:Principal,id:string,key:string){
    authorize(p,['retail','wholesale']);
    return this.#tx(p,'cancel',key,{id},s=>{const o=s.orders.find(o=>o.id===id&&o.buyer===p.org);if(!o||o.status!=='reserved')throw new Denied();
      const l=s.lots.find(l=>l.id===o.lot)!;l.reserved-=o.qty;l.available+=o.qty;o.status='cancelled';return {id,status:o.status};});
  }
  fulfil(p:Principal,id:string,key:string){
    authorize(p,['owner','warehouse']);
    return this.#tx(p,'fulfil',key,{id},s=>{
      const o=s.orders.find(o=>o.id===id);if(!o||o.status!=='reserved')throw new Denied();const l=s.lots.find(l=>l.id===o.lot)!;
      l.reserved-=o.qty;l.sold+=o.qty;o.status='sold';
      if(l.ownership==='supplier'){const n=o.qty*o.supplierMinor;if(n>0)this.#post(s,l.supplier,o.currency,'sale:'+o.id,n,[{account:'consignment-cost',debit:n,credit:0},{account:'supplier-payable',debit:0,credit:n}]);}
      return {id,status:o.status};});
  }
  #post(s:State,supplier:string,currency:Currency,source:string,delta:number,postings:Posting[]){
    check(Number.isSafeInteger(delta)&&!s.journal.some(e=>e.source===source));
    let debit=0,credit=0;for(const p of postings){check(valid(p.debit)&&valid(p.credit)&&((p.debit>0)!==(p.credit>0)));debit+=p.debit;credit+=p.credit;}
    check(valid(debit)&&debit===credit);s.journal.push({id:randomUUID(),supplier,currency,source,payableDelta:delta,postings});
  }
  statement(p:Principal){authorize(p,['supplier']);return this.#s.journal.filter(e=>e.supplier===p.org).map(e=>({id:e.id,currency:e.currency,amount:e.payableDelta,kind:e.payableDelta>0?'earning':'settlement'}));}
  #balance(s:State,supplier:string,currency:Currency){return s.journal.filter(e=>e.supplier===supplier&&e.currency===currency).reduce((n,e)=>n+e.payableDelta,0);}
  draft(p:Principal,supplier:string,currency:Currency,amount:number,key:string){
    authorize(p,['finance']);check(positive(amount)&&['GBP','EUR','LKR','USD'].includes(currency));
    return this.#tx(p,'draft',key,{supplier,currency,amount},s=>{check(amount<=this.#balance(s,supplier,currency));const b:Batch={id:randomUUID(),supplier,currency,amount,preparer:p.id,status:'draft'};s.batches.push(b);return b;});
  }
  approve(p:Principal,id:string,key:string){authorize(p,['owner']);return this.#tx(p,'approve',key,{id},s=>{const b=s.batches.find(b=>b.id===id);if(!b||b.status!=='draft'||b.preparer===p.id)throw new Denied();b.approver=p.id;b.status='approved';return b;});}
  record(p:Principal,id:string,key:string){authorize(p,['finance']);return this.#tx(p,'record-demo',key,{id},s=>{const b=s.batches.find(b=>b.id===id);if(!b||b.status!=='approved'||b.approver===p.id||b.amount>this.#balance(s,b.supplier,b.currency))throw new Denied();b.status='recorded';this.#post(s,b.supplier,b.currency,'demo-settlement:'+b.id,-b.amount,[{account:'supplier-payable',debit:b.amount,credit:0},{account:'demo-settlement-clearing',debit:0,credit:b.amount}]);return b;});}
  reconciliation(p:Principal){authorize(p,['owner','finance']);return structuredClone(this.#s.journal);}
}
