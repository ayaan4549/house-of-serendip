// Staging branch only; never merge this gate into the public site.
import { createHash, timingSafeEqual } from "node:crypto";
type StagingEnv = Record<string, string | undefined>;
const hostPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+hostingersite\.com$/;
const locked = () => new Response("House of Serendip private staging is not configured.", {status:503});
const denied = () => new Response("Private staging — owner authentication required.", {
  status:401, headers:{"WWW-Authenticate":'Basic realm="House of Serendip private staging", charset="UTF-8"'},
});
const digest=(v:string)=>createHash("sha256").update(v).digest();
export function stagingGate(request:Request,env:StagingEnv=process.env):Response|null {
  const host=env["HOS_STAGING_HOST"]??"";
  const password=env["HOS_STAGING_PASSWORD"]??"";
  // Temporary Hostinger domain only; fail closed if staged code ever reaches the public domain.
  if(!hostPattern.test(host)||new URL(request.url).hostname!==host||!/^\S{32,128}$/.test(password))return locked();
  const auth=request.headers.get("authorization")??"";
  if(!/^Basic [A-Za-z0-9+/=]{1,512}$/.test(auth))return denied();
  const supplied=Buffer.from(auth.slice(6),"base64").toString("utf8");
  return timingSafeEqual(digest(supplied),digest("owner:"+password))?null:denied();
}
export async function stagingHealth(request:Request,env:StagingEnv=process.env,transport:typeof fetch=fetch){
  const gate=stagingGate(request,env);
  if(gate)return gate;
  if(request.method!=="GET")return new Response("Method not allowed",{status:405});
  const origin="https://"+env["HOS_STAGING_HOST"];
  let database="unavailable";
  try {
    const r=await transport(origin+"/api/health",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(r.ok && (r.headers.get("content-type")??"").includes("application/json")) {
      const payload: unknown = await r.json();
      if(payload && typeof payload === "object" && !Array.isArray(payload)) {
        // Managed Hostinger PocketBase v0.40.4-h6 returns { code: 200, message, data }.
        // Retain compatibility with upstream's documented status field, but reject conflicting codes.
        const value=payload as {code?:unknown;status?:unknown};
        const code=value.code ?? value.status;
        if(code===200 && (value.code===undefined || value.code===200) && (value.status===undefined || value.status===200))database="reachable";
      }
    }
  } catch { /* No provider output, credentials or internal error exposed. */ }
  return Response.json({environment:"private staging",database,commerce:"disabled",payments:"disabled",email:"disabled"},{status:database==="reachable"?200:503});
}
