import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pilotSchema,validateSchema} from './schema.ts';
import {PocketBasePilotRead} from './client.ts';
const fakeFetch=(items:unknown[],inspect?:(url:URL,init?:RequestInit)=>void):typeof fetch=>async (input,init)=>{
 inspect?.(new URL(String(input)),init);
 return Response.json({items});
};
test('schema is isolated, read-only and all files protected',()=>{
 validateSchema();assert.equal(pilotSchema.length,11);
 assert(pilotSchema.every(c=>c.createRule===null&&c.updateRule===null&&c.deleteRule===null));
 assert(pilotSchema.flatMap(c=>c.fields).filter(f=>f.type==='file').every(f=>f.protected));
});
test('public projection includes no internal supplier, import, margin or buyer fields',()=>{
 const p=pilotSchema.find(c=>c.name==='hos_public_products')!;
 assert.equal(p.viewRule,'status = "published"');
 assert(!p.fields.some(f=>/supplier|landed|cost|customer|profit|agreement/i.test(f.name)||f.type==='relation'));
});
test('role assignment, activation, and approval cannot be client-written',()=>{
 const auth=pilotSchema.find(c=>c.name==='hos_accounts')!;
 assert.equal(auth.authRule,'hos_active = true && verified = true');assert.equal(auth.manageRule,null);assert.equal(auth.updateRule,null);
 for(const c of pilotSchema.filter(c=>c.name!=='hos_public_products'))assert(c.viewRule?.includes('@request.auth.id'));
});
test('supplier projection filters scoped account and strips any sensitive returned fields',async()=>{
 const client=new PocketBasePilotRead('https://moral-lemonchiffon-crow-01.hostingersite.com',fakeFetch([{id:'testrecord00001',name:'Test item',category:'batik',quantity:3,proposed_minor:900,currency:'GBP',status:'submitted',landed_minor:2000,customer:'private',price_minor:3000}],(url,init)=>{
  assert.equal(url.origin,'https://moral-lemonchiffon-crow-01.hostingersite.com');
  assert.equal(url.searchParams.get('filter'),'supplier.account = "supplier0000001"');
  assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store');
  assert.equal(new Headers(init?.headers).get('Authorization'),'synthetic-token');
  assert(!url.searchParams.get('fields')?.match(/landed|customer|retail|price_minor/));
 }));
 const result=await client.supplierProducts('synthetic-token','supplier0000001');
 assert.deepEqual(Object.keys(result[0]!),['id','name','category','quantity','proposedMinor','currency','status']);
 await assert.rejects(client.supplierProducts('','supplier0000001'));
 await assert.rejects(client.supplierProducts('synthetic-token','" || true'));
});
test('origin restriction, no redirects and malformed database response fail closed',async()=>{
 assert.throws(()=>new PocketBasePilotRead('https://houseofserendip.com'));
 assert.throws(()=>new PocketBasePilotRead('https://moral-lemonchiffon-crow-01.hostingersite.com.evil.invalid'));
 assert.throws(()=>new PocketBasePilotRead('https://other.hostingersite.com'));
 assert.throws(()=>new PocketBasePilotRead('http://houseofserendip.com'));
 const client=new PocketBasePilotRead('https://moral-lemonchiffon-crow-01.hostingersite.com',fakeFetch([{name:'unapproved'}]));
 await assert.rejects(client.publicProducts());
 const deny=new PocketBasePilotRead('https://moral-lemonchiffon-crow-01.hostingersite.com',async()=>new Response(null,{status:403}));
 await assert.rejects(deny.publicProducts());
});
