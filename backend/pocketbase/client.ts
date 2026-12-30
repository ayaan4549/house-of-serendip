/**
 * Read-only pilot adapter; normal per-user token, no superuser credentials.
 * No auth login or mutation endpoint, no use in SSR/browser bundle.
 */
type FetchLike = typeof fetch;
const ID=/^[a-z0-9]{15}$/;
const COLLECTIONS=['hos_public_products','hos_suppliers','hos_product_submissions','hos_inventory_supplier','hos_supplier_earnings'] as const;
type Collection=(typeof COLLECTIONS)[number];
type RecordData=Record<string,unknown>;
const record=(v:unknown):RecordData=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid database response');
 return v as RecordData;
};
const str=(row:RecordData,k:string,max=3000)=>{
 const v=row[k];if(typeof v!=='string'||v.length>max)throw Error('Invalid database field');return v;
};
const amount=(row:RecordData,k:string)=>{
 const v=row[k];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>1000000000)throw Error('Invalid database amount');return v;
};
const enumValue=(row:RecordData,k:string,values:readonly string[])=>{
 const v=str(row,k,100);if(!values.includes(v))throw Error('Invalid database value');return v;
};
export class PocketBasePilotRead {
 private readonly base:URL;
 private readonly transport:FetchLike;
 constructor(origin:string,transport:FetchLike=fetch) {
  this.transport=transport;
  const url=new URL(origin);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Invalid database origin');
  // Dedicated Stage 9E pilot only. Never query the official storefront database.
  if(url.origin!=='https://moral-lemonchiffon-crow-01.hostingersite.com')throw Error('Unapproved database origin');
  this.base=url;
 }
 async #list(collection:Collection,fields:string,token?:string,filter?:string){
  if(!COLLECTIONS.includes(collection))throw Error('Unknown collection');
  if(collection!=='hos_public_products'&&(!token||token.length>8192||/[\s\r\n]/.test(token)))throw Error('Authentication required');
  const u=new URL('/api/collections/'+collection+'/records',this.base);
  u.searchParams.set('fields',fields);u.searchParams.set('perPage','50');
  if(filter)u.searchParams.set('filter',filter);
  const headers:Record<string,string>={Accept:'application/json'};
  if(token)headers.Authorization=token;
  const res=await this.transport(u,{method:'GET',headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!res.ok)throw Error('Database read denied');
  const body=record(await res.json());
  if(!Array.isArray(body.items)||body.items.length>50)throw Error('Invalid database response');
  return body.items.map(record);
 }
 async publicProducts(){
  const rows=await this.#list('hos_public_products','id,slug,name,description,brand,region,category,price_minor,currency,available_quantity,status,image',undefined,'status = "published"');
  return rows.map(r=>({
   id:str(r,'id',15),slug:str(r,'slug',100),name:str(r,'name',120),description:str(r,'description'),brand:str(r,'brand',120),region:str(r,'region',100),
   category:enumValue(r,'category',['batik','handloom','jewellery','woodcraft','pottery-clay','woven-home','hand-painted-art']),priceMinor:amount(r,'price_minor'),currency:enumValue(r,'currency',['GBP']),available:amount(r,'available_quantity'),status:enumValue(r,'status',['published']),image:str(r,'image',255)
  }));
 }
 async supplierProducts(token:string,accountId:string){
  if(!ID.test(accountId))throw Error('Invalid account id');
  // PB must independently enforce collection rule. This filter is defence in depth,
  // not proof of authentication. Token principal must come from validated server session.
  const rows=await this.#list('hos_product_submissions','id,name,category,quantity,proposed_minor,currency,status',token,'supplier.account = "'+accountId+'"');
  return rows.map(r=>({
   id:str(r,'id',15),name:str(r,'name',120),category:str(r,'category',100),quantity:amount(r,'quantity'),proposedMinor:amount(r,'proposed_minor'),
   currency:enumValue(r,'currency',['GBP','LKR','USD']),status:enumValue(r,'status',['draft','submitted','approved','rejected','withdrawn'])
  }));
 }
}
