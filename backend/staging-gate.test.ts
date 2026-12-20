import test from "node:test";
import assert from "node:assert/strict";
import { stagingConfigIssue, stagingGate, stagingHealth } from "../src/lib/staging-gate.ts";
const host="synthetic-test.hostingersite.com";
const password="test-fixture-only-no-real-password-123";
const env={HOS_STAGING_HOST:host,HOS_STAGING_PASSWORD:password};
const req=(credential?:string,h=host,method="GET")=>new Request("https://"+h+"/__hos-staging/health",{method,headers:credential?{Authorization:"Basic "+Buffer.from(credential).toString("base64")}:{}});
test("staging denies all requests until correct target and a strong configured secret",()=>{
 assert.equal(stagingGate(req(),{})?.status,503);
 assert.equal(stagingGate(req("owner:"+password,"houseofserendip.com"),env)?.status,503);
 assert.equal(stagingGate(req("owner:"+password),{...env,HOS_STAGING_PASSWORD:"short"})?.status,503);
 assert.equal(stagingGate(req(),env)?.status,401);
 assert.equal(stagingGate(req("owner:wrong"),env)?.status,401);
 assert.equal(stagingGate(req("supplier:"+password),env)?.status,401);
 assert.equal(stagingGate(req("owner:"+password),env),null);
});
test("protected health checks only the isolated same-host database, never sends auth",async()=>{
 const mock:typeof fetch=async (url,init)=>{
  assert.equal(url,"https://"+host+"/api/health");
  assert.equal(init?.redirect,"error");assert.equal(init?.headers,undefined);
  return Response.json({status:200,data:{canBackup:false}});
 };
 assert.equal((await stagingHealth(req(),env,mock)).status,401);
 const r=await stagingHealth(req("owner:"+password),env,mock);
 assert.deepEqual(await r.json(),{environment:"private staging",database:"reachable",commerce:"disabled",payments:"disabled",email:"disabled"});
 assert.equal((await stagingHealth(req("owner:"+password,host,"POST"),env,mock)).status,405);
 assert.equal((await stagingHealth(req("owner:"+password),env,async()=>new Response("not a DB"))).status,503);
});

test("managed Hostinger PocketBase health response uses code, not status",async()=>{
 const auth=req("owner:"+password);
 const healthy=await stagingHealth(auth,env,async()=>Response.json({message:"API is healthy.",code:200,data:{}}));
 assert.equal(healthy.status,200);
 assert.equal((await healthy.json()).database,"reachable");
 for(const value of [{code:503},{code:200,status:503},{code:"200"},[],null,{}]){
   assert.equal((await stagingHealth(auth,env,async()=>Response.json(value))).status,503);
 }
 assert.equal((await stagingHealth(auth,env,async()=>Response.json({code:200},{status:503}))).status,503);
});

test("safe diagnostic distinguishes configuration failures without exposing any values",()=>{
 assert.equal(stagingConfigIssue(req(),{}),"host-configuration");
 assert.equal(stagingConfigIssue(req(undefined,"houseofserendip.com"),env),"request-host-mismatch");
 assert.equal(stagingConfigIssue(req(),{...env,HOS_STAGING_PASSWORD:"short"}),"password-configuration");
 assert.equal(stagingConfigIssue(req(),env),null);
});
