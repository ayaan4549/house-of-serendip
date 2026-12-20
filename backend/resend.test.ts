import test from 'node:test';
import assert from 'node:assert/strict';
import {sendOwnerTestMail} from './resend.ts';
const env={HOS_EMAIL_MODE:'owner-test',RESEND_API_KEY:'synthetic-test-key',HOS_EMAIL_TEST_RECIPIENT:'owner@example.test'};
test('email is disabled by default even with API key',async()=>{
 const blocked:typeof fetch=async()=>{throw Error('unexpected send')};
 assert.deepEqual(await sendOwnerTestMail('order-confirmed','ABC',{},blocked),{status:'disabled'});
 assert.deepEqual(await sendOwnerTestMail('order-confirmed','ABC',{...env,HOS_EMAIL_MODE:'live'},blocked),{status:'disabled'});
});
test('owner test email uses fixed sender and explicit recipient, with repeat-safe key',async()=>{
 const keys:string[]=[];
 const mock:typeof fetch=async(input,init)=>{
  assert.equal(input,'https://api.resend.com/emails');
  const h=new Headers(init?.headers);keys.push(h.get('Idempotency-Key')!);
  assert.equal(h.get('Authorization'),'Bearer synthetic-test-key');
  assert.equal(init?.redirect,'error');
  const b=JSON.parse(String(init?.body));
  assert.deepEqual(b.to,['owner@example.test']);assert.equal(b.from,'House of Serendip <info@houseofserendip.com>');
  assert.match(b.subject,/^\[TEST\]/);assert.doesNotMatch(JSON.stringify(b),/synthetic-test-key/);
  return Response.json({id:'mock-accepted'});
 };
 assert.deepEqual(await sendOwnerTestMail('shipment-received','ABC',env,mock),{status:'accepted',id:'mock-accepted'});
 await sendOwnerTestMail('shipment-received','ABC',env,mock);
 assert.equal(keys[0],keys[1]);
});
test('reject invalid configuration and identifiers without making network calls',async()=>{
 const mock:typeof fetch=async()=>{throw Error('unexpected send')};
 await assert.rejects(sendOwnerTestMail('order-confirmed','ABC',{...env,HOS_EMAIL_TEST_RECIPIENT:'owner@example.test,other@example.test'},mock),/configuration/);
 await assert.rejects(sendOwnerTestMail('order-confirmed','ABC\nX',env,mock),/Invalid/);
 await assert.rejects(sendOwnerTestMail('order-confirmed','ABC',{...env,RESEND_API_KEY:''},mock),/configuration/);
});
test('provider errors do not expose response or secret',async()=>{
 const mock:typeof fetch=async()=>new Response('private provider details and key',{status:401});
 await assert.rejects(sendOwnerTestMail('supplier-approved','ABC',env,mock),{message:'Email provider rejected request'});
});
