/** Server-only, owner-test-mode email transport. No automatic sending on import.
 * Never expose this module, its configuration, or the raw provider response to clients.
 */
type Env = Record<string,string|undefined>;
const ADDRESS=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const REF=/^[A-Za-z0-9_-]{1,80}$/;
export type TestEvent='supplier-application'|'supplier-approved'|'product-approved'|'shipment-received'|'order-confirmed'|'order-dispatched'|'settlement-statement';
const messages:Record<TestEvent,string>={
 'supplier-application':'A supplier application has been received.',
 'supplier-approved':'A supplier application has been approved.',
 'product-approved':'A product submission has been approved.',
 'shipment-received':'A shipment receipt has been recorded.',
 'order-confirmed':'A test order has been confirmed.',
 'order-dispatched':'A test shipment has been dispatched.',
 'settlement-statement':'A test settlement statement is ready.'
};
export type TestEmailResult={status:'disabled'}|{status:'accepted';id:string};
export async function sendOwnerTestMail(event:TestEvent,reference:string,env:Env=process.env,transport:typeof fetch=fetch):Promise<TestEmailResult>{
 if(env.HOS_EMAIL_MODE!=='owner-test') return {status:'disabled'};
 if(!Object.hasOwn(messages,event)||!REF.test(reference))throw Error('Invalid test email event');
 const key=env.RESEND_API_KEY;
 const recipient=env.HOS_EMAIL_TEST_RECIPIENT;
 if(!key||key.length>512||/\s/.test(key)||!recipient||recipient.length>254||!ADDRESS.test(recipient))throw Error('Email test configuration incomplete');
 // No user-supplied recipient, subject, HTML or private financial data.
 const response=await transport('https://api.resend.com/emails',{
  method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'hos-owner-test/'+event+'/'+reference},
  body:JSON.stringify({from:'House of Serendip <info@houseofserendip.com>',to:[recipient],subject:'[TEST] House of Serendip — '+event.replace(/-/g,' '),text:messages[event]+'\nReference: '+reference+'\nThis is an owner-only test. No payment or commercial transaction has been initiated.'})
 }).catch(()=>{throw Error('Email request failed')});
 if(!response.ok)throw Error('Email provider rejected request');
 const body:unknown=await response.json().catch(()=>{throw Error('Invalid email provider response')});
 if(!body||typeof body!=='object'||!('id' in body)||typeof body.id!=='string'||!REF.test(body.id))throw Error('Invalid email provider response');
 return {status:'accepted',id:body.id};
}
