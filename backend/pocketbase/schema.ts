/**
 * Protected pilot schema proposal. Intentionally outside pb_migrations:
 * never imported/applied by the running app. No fixture or account bootstrap.
 * All writes remain superuser-locked until trusted server actions are tested.
 */
type Field = {name:string;type:string;required?:boolean;max?:number;min?:number;onlyInt?:boolean;values?:string[];maxSelect?:number;collection?:string;protected?:boolean;maxSize?:number;mimeTypes?:string[]};
type Collection = {name:string;type:"auth"|"base";fields:Field[];listRule:string|null;viewRule:string|null;createRule:null;updateRule:null;deleteRule:null;authRule?:string;manageRule?:null;indexes?:string[]};
const owner = '(@request.auth.id != "" && @request.auth.hos_role = "owner" && @request.auth.hos_active = true && @request.auth.verified = true)';
const supplier = '(@request.auth.id != "" && @request.auth.hos_role = "supplier" && @request.auth.hos_active = true && @request.auth.verified = true)';
const own = (path:string) => owner + ' || (' + supplier + ' && ' + path + ' = @request.auth.id)';
const text = (name:string,max:number,required=true):Field => ({name,type:'text',required,max});
const select=(name:string,values:string[]):Field=>({name,type:'select',required:true,maxSelect:1,values});
const int=(name:string,min=0):Field=>({name,type:'number',required:true,min,max:1000000000,onlyInt:true});
const rel=(name:string,collection:string):Field=>({name,type:'relation',collection,required:true,maxSelect:1});
const file=(name:string,privateFile:boolean,mimeTypes:string[],maxSize:number):Field=>({name,type:'file',required:true,maxSelect:1,protected:privateFile,mimeTypes,maxSize});
const base=(name:string,fields:Field[],read:string|null,indexes?:string[]):Collection=>({name,type:'base',fields,listRule:read,viewRule:read,createRule:null,updateRule:null,deleteRule:null,...(indexes?{indexes}:{})});
export const categories=['batik','handloom','jewellery','woodcraft','pottery-clay','woven-home','hand-painted-art'];
export const pilotSchema:Collection[]=[
 {name:'hos_accounts',type:'auth',fields:[select('hos_role',['owner','supplier']),{name:'hos_active',type:'bool'},select('locale',['en','si','ta'])],
 listRule:'id = @request.auth.id && @request.auth.id != ""',viewRule:'id = @request.auth.id && @request.auth.id != ""',createRule:null,updateRule:null,deleteRule:null,manageRule:null,authRule:'hos_active = true && verified = true'},
 base('hos_suppliers',[rel('account','hos_accounts'),text('brand',120),text('district',80),text('craft',100),select('status',['pending','approved','suspended']),text('agreement_reference',100,false)],own('account'),['CREATE UNIQUE INDEX hos_supplier_account_unique ON hos_suppliers (account)']),
 base('hos_product_submissions',[rel('supplier','hos_suppliers'),text('name',120),text('description',3000),select('category',categories),int('quantity'),int('proposed_minor'),select('currency',['LKR','GBP','USD']),select('status',['draft','submitted','approved','rejected','withdrawn'])],own('supplier.account')),
 base('hos_supplier_private_media',[rel('submission','hos_product_submissions'),select('status',['pending','rejected','approved','withdrawn']),file('original',true,['image/jpeg','image/png','image/webp','video/mp4','application/pdf'],10000000)],own('submission.supplier.account')),
 base('hos_supplier_rates',[rel('submission','hos_product_submissions'),int('agreed_minor'),select('currency',['LKR','GBP','USD']),text('agreement_reference',100),int('revision',1)],own('submission.supplier.account'),['CREATE UNIQUE INDEX hos_rate_revision_unique ON hos_supplier_rates (submission, revision)']),
 // Anonymous catalogue gets only an approved, sanitized public projection; no relation to private records, no private data.
 base('hos_public_products',[text('slug',100),text('name',120),text('description',3000),text('brand',120),text('region',100),select('category',categories),int('price_minor'),select('currency',['GBP']),int('available_quantity'),select('status',['draft','published','withdrawn']),file('image',true,['image/jpeg','image/png','image/webp'],2000000)],'status = "published"',['CREATE UNIQUE INDEX hos_public_slug_unique ON hos_public_products (slug)']),
 base('hos_inventory_supplier',[rel('submission','hos_product_submissions'),int('received'),int('available'),int('reserved'),int('sold'),int('returned')],own('submission.supplier.account')),
 base('hos_import_private',[rel('submission','hos_product_submissions'),text('shipment_reference',120),int('freight_minor'),int('duty_minor'),int('nonrecoverable_tax_minor'),int('other_minor'),select('currency',['GBP'])],owner),
 base('hos_supplier_earnings',[rel('rate','hos_supplier_rates'),int('units'),int('amount_minor'),select('currency',['LKR','GBP','USD']),select('status',['pending','confirmed','reversed','settled'])],own('rate.submission.supplier.account')),
 base('hos_private_order_lines',[rel('submission','hos_product_submissions'),text('order_reference',100),int('quantity',1),int('gross_minor'),int('landed_minor'),select('currency',['GBP'])],owner),
 base('hos_private_audit',[rel('actor','hos_accounts'),text('action',120),text('subject',120),text('reference',100)],owner)
];
/** A human-reviewed materialization step resolves relation collection names to actual PB collection IDs.
 * We deliberately do not supply an auto-executing migration or a destructive down script.
 */
export function validateSchema():void{
 const names=new Set<string>();
 for(const c of pilotSchema){
  if(names.has(c.name))throw Error('duplicate collection');
  if(!c.name.startsWith('hos_'))throw Error('non-isolated namespace');
  if([c.createRule,c.updateRule,c.deleteRule].some(x=>x!==null))throw Error('direct writes exposed');
  if(c.listRule===''||c.viewRule==='')throw Error('unfiltered collection');
  if(c.name!=='hos_public_products' && !c.listRule?.includes('@request.auth.id'))throw Error('missing authenticated rule');
  const fields=new Set<string>();
  for(const f of c.fields){
   if(fields.has(f.name))throw Error('duplicate field');
   if(f.collection&&!names.has(f.collection))throw Error('relation references missing collection');
   if(f.type==='file'&&!f.protected)throw Error('unprotected file');
   fields.add(f.name);
  }
  names.add(c.name);
 }
}
