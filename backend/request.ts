// Testable HTTP boundary, not registered with Nitro or any public path.
import { Denied, LocalAuth } from './auth.ts';
import { SyntheticCommerce } from './commerce.ts';
const json=(body:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const authError=()=>json({error:'Request not permitted'},403);
function sessionCookie(r:Request){
  const matches=(r.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-hos_session='));
  if(matches.length!==1)throw new Denied();return matches[0]!.slice('__Host-hos_session='.length);
}
async function smallJson(r:Request,keys:string[]){
  if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)throw new Denied();
  const reader=r.body.getReader();let length=0;const parts:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>4096){await reader.cancel();throw new Denied();}parts.push(value);}}finally{reader.releaseLock();}
  let v:unknown;try{v=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new Denied();}
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw new Denied();return v as Record<string,unknown>;
}
const str=(x:unknown)=>{if(typeof x!=='string')throw new Denied();return x;};
export function localHandler(auth:LocalAuth,commerce:SyntheticCommerce,origin='https://hos.test'){
  // No HTTP listener or production bootstrap. Explicit synthetic origin only.
  if(origin!=='https://hos.test')throw new Denied();
  return async (request:Request):Promise<Response>=>{
    try{
      const url=new URL(request.url),method=request.method;
      if(url.origin!==origin||!['GET','POST'].includes(method))throw new Denied();
      const write=method==='POST';
      if(write&&request.headers.get('origin')!==origin)throw new Denied();
      if(write&&url.pathname==='/login'){
        const body=await smallJson(request,['email','password','code']);
        const result=await auth.login(str(body.email),str(body.password),body.code===undefined?undefined:str(body.code));
        return json({csrf:result.csrf},200,{'Set-Cookie':result.cookie});
      }
      // Real payment, payout, upload, and account creation routes do not exist.
      const token=sessionCookie(request),csrf=request.headers.get('x-csrf-token')??undefined;
      const p=auth.authenticate(token,write,csrf);
      if(write&&url.pathname==='/logout'){auth.logout(token,str(csrf));return json({ok:true},200,{'Set-Cookie':'__Host-hos_session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'});}
      if(!write&&url.pathname==='/supplier/stock')return json(commerce.supplierView(p));
      if(!write&&url.pathname==='/supplier/statement')return json(commerce.statement(p));
      if(!write&&url.pathname==='/buyer/orders')return json(commerce.buyerOrders(p));
      if(!write&&url.pathname==='/me')return json({role:p.role,locale:p.locale});
      if(write&&url.pathname==='/reserve'){
        const b=await smallJson(request,['lot','quantity','key']);
        if(typeof b.quantity!=='number')throw new Denied();
        // Refresh auth after async parsing, then scoped transaction.
        return json(await commerce.reserve(auth.authenticate(token,true,csrf),str(b.lot),b.quantity,str(b.key)),201);
      }
      if(write&&url.pathname==='/cancel'){
        const b=await smallJson(request,['order','key']);return json(await commerce.cancel(auth.authenticate(token,true,csrf),str(b.order),str(b.key)));
      }
      return authError();
    }catch{return authError();}
  };
}
