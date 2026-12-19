import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import accounts from "../api/accounts.mjs";
import booking from "../api/booking.mjs";
import captureSource from "../api/capture-source.mjs";
import page from "../api/page.mjs";
import session from "../api/session.mjs";
import stateHandler from "../api/state.mjs";
import unlock from "../api/unlock.mjs";

process.env.ACCESS_SECRET = "test-secret";
process.env.UPSTREAM_URL = "https://upstream.test";
let upstream = { state:{ tasks:[{ id:1, title:"Owner task" }], paper:{} }, revision:7, updatedAt:"2026-01-01T00:00:00.000Z" };
global.fetch = async (input, options={}) => {
  const url=String(input);
  if(url.endsWith("/api/unlock"))return new Response(JSON.stringify({ok:true}),{status:200,headers:{"set-cookie":"life_command_access=service; Path=/"}});
  if(url.endsWith("/api/state")&&options.method==="PUT"){
    const body=JSON.parse(options.body);if(Number(body.baseRevision)!==upstream.revision)return new Response(JSON.stringify({error:"revision_conflict",...upstream}),{status:409,headers:{"content-type":"application/json"}});
    upstream={state:body.state,revision:upstream.revision+1,updatedAt:new Date().toISOString()};return new Response(JSON.stringify({ok:true,revision:upstream.revision,updatedAt:upstream.updatedAt}),{status:200,headers:{"content-type":"application/json"}});
  }
  if(url.endsWith("/api/state"))return new Response(JSON.stringify(upstream),{status:200,headers:{"content-type":"application/json"}});
  if(url.startsWith("https://93.184.216.34/"))return new Response('<html><head><title>Graph Practice Guide</title><meta name="description" content="A practical tutorial for learning graph algorithms"></head><body><h1>Graph Practice Guide</h1><p>Practice two graph problems and review the solutions.</p><li>Build a reusable BFS template</li></body></html>',{status:200,headers:{"content-type":"text/html"}});
  throw new Error("Unexpected fetch "+url);
};

function response(){return{statusCode:200,headers:{},body:"",setHeader(key,value){this.headers[key.toLowerCase()]=value;},end(value=""){this.body=String(value);}};}
function request(method="GET",headers={},body=undefined){const req=new EventEmitter();req.method=method;req.headers=headers;req.body=body;req[Symbol.asyncIterator]=async function*(){if(typeof body==="string")yield Buffer.from(body);};return req;}
const secureHeaders={host:"example.test",origin:"https://example.test","x-forwarded-proto":"https"};
const post=value=>request("POST",secureHeaders,value);
const json=response=>JSON.parse(response.body);
const postWithCookie=(cookie,value)=>request("POST",{...secureHeaders,cookie},value);

const locked=response();page(request(),locked);assert.match(locked.body,/Open your command center/);
const denied=response();await unlock(post({accessId:"owner",password:"wrong"}),denied);assert.equal(denied.statusCode,401);
const unlocked=response();await unlock(post({accessId:"owner",password:"test-secret",stayLoggedIn:true}),unlocked);assert.equal(unlocked.statusCode,200);
assert.match(unlocked.headers["set-cookie"],/Max-Age=31536000/);assert.match(unlocked.headers["set-cookie"],/SameSite=Lax/);assert.match(unlocked.headers["set-cookie"],/Priority=High/);
const ownerCookie=unlocked.headers["set-cookie"].split(";")[0];
const authorized=response();await session(request("GET",{cookie:ownerCookie}),authorized);assert.equal(authorized.statusCode,200);assert.equal(json(authorized).user.role,"owner");assert.match(authorized.headers["set-cookie"],/Max-Age=31536000/);
const ownerState=response();await stateHandler(request("GET",{cookie:ownerCookie}),ownerState);assert.equal(json(ownerState).state.tasks[0].title,"Owner task");
const sourcePreview=response();await captureSource(postWithCookie(ownerCookie,{url:"https://93.184.216.34/guide"}),sourcePreview);assert.equal(sourcePreview.statusCode,200);assert.equal(json(sourcePreview).source.title,"Graph Practice Guide");assert.match(json(sourcePreview).source.text,/Practice two graph problems/);
const privateSource=response();await captureSource(postWithCookie(ownerCookie,{url:"http://127.0.0.1/private"}),privateSource);assert.equal(privateSource.statusCode,400);
const privateIpv6=response();await captureSource(postWithCookie(ownerCookie,{url:"http://[::1]/private"}),privateIpv6);assert.equal(privateIpv6.statusCode,400);

const invite=response();await accounts(postWithCookie(ownerCookie,{action:"create_invite",displayName:"Test Friend"}),invite);assert.equal(invite.statusCode,200);const inviteToken=json(invite).token;assert.ok(inviteToken);
const activated=response();await unlock(post({inviteToken,displayName:"Test Friend",password:"river-calm-focus-2048",ownerAccess:true,stayLoggedIn:true}),activated);assert.equal(activated.statusCode,200);const activationBody=json(activated),testerAccessId=activationBody.account.accessId,testerCookie=activated.headers["set-cookie"].split(";")[0];assert.notEqual(testerAccessId,"owner");assert.equal(activationBody.recoveryCodes.length,8);
const emptyTester=response();await stateHandler(request("GET",{cookie:testerCookie}),emptyTester);assert.equal(json(emptyTester).state,null);
const testerSession=response();await session(request("GET",{cookie:testerCookie}),testerSession);assert.equal(testerSession.statusCode,200);
const saveTester=response();await stateHandler(request("PUT",{...secureHeaders,cookie:testerCookie,"x-workspace-id":json(testerSession).workspace.id},{state:{tasks:[{id:2,title:"Tester task"}],paper:{}},baseRevision:0,syncVersion:2}),saveTester);assert.equal(saveTester.statusCode,200);
const ownerStill=response();await stateHandler(request("GET",{cookie:ownerCookie}),ownerStill);assert.equal(json(ownerStill).state.tasks[0].title,"Owner task");

const accountList=response();await accounts(request("GET",{cookie:ownerCookie}),accountList);const tester=json(accountList).testers[0];assert.equal(tester.accessId,testerAccessId);
const supportRequests = [
  {action:"export_tester",accountId:tester.id},
  {action:"switch_workspace",workspaceId:tester.workspaceId},
  {action:"reset_link",accountId:tester.id},
];
async function makeSupportReset() {
  const reply=response();
  await accounts(postWithCookie(ownerCookie,{action:"reset_link",accountId:tester.id}),reply);
  assert.equal(reply.statusCode,200);
  assert.ok(json(reply).token);
  return json(reply).token;
}
async function expectResetExpired(token) {
  const before=structuredClone(upstream),reply=response();
  await unlock(post({inviteToken:token,password:"discarded-reset-phrase"}),reply);
  assert.equal(reply.statusCode,400,"A reset link must stay invalid after access is reinstated");
  assert.equal(reply.headers["set-cookie"],undefined);
  assert.deepEqual(upstream,before);
}
async function expectSupportDenied(cookie,status,reason) {
  const before=structuredClone(upstream);
  for(const body of supportRequests) {
    const reply=response();
    await accounts(postWithCookie(cookie,body),reply);
    const message=`${body.action} should be denied for ${reason}`;
    assert.equal(reply.statusCode,status,message);
    assert.deepEqual(Object.keys(json(reply)),["error"],message);
    assert.equal(reply.headers["set-cookie"],undefined,message);
    assert.deepEqual(upstream,before,message);
  }
}
await expectSupportDenied("",401,"a signed-out visitor");
await expectSupportDenied(testerCookie,403,"a non-owner");
const allowedExport=response();
await accounts(postWithCookie(ownerCookie,supportRequests[0]),allowedExport);
assert.equal(allowedExport.statusCode,200);
assert.equal(json(allowedExport).state.tasks[0].title,"Tester task");
const switched=response();await accounts(postWithCookie(ownerCookie,{action:"switch_workspace",workspaceId:tester.workspaceId}),switched);assert.equal(switched.statusCode,200);const switchedCookie=switched.headers["set-cookie"].split(";")[0];
const testerViaOwner=response();await stateHandler(request("GET",{cookie:switchedCookie}),testerViaOwner);assert.equal(json(testerViaOwner).state.tasks[0].title,"Tester task");
const resetBeforeRevocation=await makeSupportReset();
const revokeSupport=response();await accounts(postWithCookie(testerCookie,{action:"owner_access",allowed:false}),revokeSupport);assert.equal(revokeSupport.statusCode,200);
const ownerBlocked=response();await stateHandler(request("GET",{cookie:switchedCookie}),ownerBlocked);assert.equal(ownerBlocked.statusCode,401);
await expectSupportDenied(ownerCookie,403,"revoked support access");
await expectSupportDenied(switchedCookie,401,"a previously opened support session after revocation");
const returned=response();await accounts(postWithCookie(switchedCookie,{action:"return_owner"}),returned);assert.equal(returned.statusCode,200);const returnedCookie=returned.headers["set-cookie"].split(";")[0];
const ownerAfterReturn=response();await stateHandler(request("GET",{cookie:returnedCookie}),ownerAfterReturn);assert.equal(json(ownerAfterReturn).state.tasks[0].title,"Owner task");
const selfRecovery=response();
await unlock(post({recover:true,accessId:testerAccessId,recoveryCode:activationBody.recoveryCodes[0],password:"test-only-self-recovery"}),selfRecovery);
assert.equal(selfRecovery.statusCode,200,"Tester recovery codes still work without support access");
await expectSupportDenied(returnedCookie,403,"support still off after self-recovery");
const reallowSupport=response(),selfCookie=selfRecovery.headers["set-cookie"].split(";")[0];
await accounts(postWithCookie(selfCookie,{action:"owner_access",allowed:true}),reallowSupport);
assert.equal(reallowSupport.statusCode,200);
await expectResetExpired(resetBeforeRevocation);
const resetBeforeDisable=await makeSupportReset();
const disableTester=response();
await accounts(postWithCookie(returnedCookie,{action:"disable",accountId:tester.id}),disableTester);
assert.equal(disableTester.statusCode,200);
await expectSupportDenied(returnedCookie,403,"a disabled tester with support previously enabled");
const enableTester=response();
await accounts(postWithCookie(returnedCookie,{action:"enable",accountId:tester.id}),enableTester);
assert.equal(enableTester.statusCode,200);
await expectResetExpired(resetBeforeDisable);
const validReset=response();
await unlock(post({inviteToken:await makeSupportReset(),password:"new-test-only-phrase"}),validReset);
assert.equal(validReset.statusCode,200,"A fresh reset issued with permission still works");

const ownerHeaders={...secureHeaders,cookie:returnedCookie,"x-workspace-id":"owner"};
const book = async (body,headers=secureHeaders)=>{
  const result=response();
  await booking(request("POST",headers,body),result);
  return { status:result.statusCode, data:json(result) };
};
const date = new Date(Date.now()+86400_000).toISOString().slice(0,10);
const ownerData = json(ownerAfterReturn);
ownerData.state.availability=[{id:635,date,start:'10:00',end:'13:00',max:40,timeZone:'UTC',label:'Test window'}];
ownerData.state.tasks[0]={...ownerData.state.tasks[0],date,start:'10:45',duration:30,timeZone:'UTC',progress:0};
ownerData.state.tasks.push({id:3,title:'private task title',publicTitle:'Shared busy label',publish:true,date,start:'12:00',duration:15,timeZone:'UTC',progress:0});
const prepared=response();
await stateHandler(request("PUT",ownerHeaders,{state:ownerData.state,baseRevision:ownerData.revision,syncVersion:2}),prepared);
assert.equal(prepared.statusCode,200);
const unsafe=response();
await stateHandler(request("PUT",ownerHeaders,{state:ownerData.state,baseRevision:ownerData.revision,force:true}),unsafe);
assert.equal(unsafe.statusCode,428);
const stale=response();
await stateHandler(request("PUT",ownerHeaders,{state:ownerData.state,baseRevision:ownerData.revision,force:true,syncVersion:2}),stale);
assert.equal(stale.statusCode,409);
const created = await book({action:'create',timeZone:'UTC'},ownerHeaders);
assert.equal(created.status,200);
const token=created.data.token;
const guest = await book({action:'view',token});
assert.equal(guest.status,200);
assert.deepEqual(guest.data.busy.map(item=>item.label),['Shared busy label']);
assert.ok(!JSON.stringify(guest.data).includes('private task title'));
assert.ok(!JSON.stringify(guest.data).includes('Owner task'));
const start = guest.data.windows[0].times[0].start;
const requestBody = {action:'submit',token,windowId:635,start,duration:20,name:'Guest',purpose:'Review draft',outcome:'Choose the next step',urgency:'Tomorrow',flexibility:'One hour'};
assert.equal((await book({...requestBody,duration:90})).status,409);
assert.equal((await book({...requestBody,purpose:''})).status,400);
const guests = await Promise.all([book(requestBody),book(requestBody)]);
assert.deepEqual(guests.map(item=>item.status).sort(),[201,410]);
assert.equal((await book({action:'view',token})).status,410);
const pending = upstream.state.workspaces.owner.state.requests;
assert.equal(pending.length,1);
assert.equal(upstream.state.workspaces.owner.state.tasks.length,2,'No task is created until approval');
const decision={action:'resolve',id:pending[0].id,decision:'approve'};
assert.equal((await book(decision)).status,401);
assert.deepEqual((await Promise.all([book(decision,ownerHeaders),book(decision,ownerHeaders)])).map(item=>item.status).sort(),[200,409]);
assert.equal(upstream.state.workspaces.owner.state.tasks.filter(task=>task.bookingRequestId===pending[0].id).length,1);
const replacement = await book({action:'create',timeZone:'UTC'},ownerHeaders);
assert.equal(replacement.status,200);
assert.equal((await book({action:'revoke'},ownerHeaders)).status,200);
assert.equal((await book({action:'view',token:replacement.data.token})).status,410);

const createBackup=response();await accounts(postWithCookie(returnedCookie,{action:"create_backup",label:"Before test restore"}),createBackup);assert.equal(createBackup.statusCode,200);
const securityPanel=response();await accounts(request("GET",{cookie:returnedCookie}),securityPanel);assert.equal(securityPanel.statusCode,200);assert.ok(json(securityPanel).sessions.length);assert.ok(json(securityPanel).backups.length);assert.equal(json(securityPanel).health.status,"healthy");
const makeOwnerCodes=response();await accounts(postWithCookie(returnedCookie,{action:"generate_recovery_codes",currentPassword:"test-secret"}),makeOwnerCodes);assert.equal(makeOwnerCodes.statusCode,200);const ownerCodes=json(makeOwnerCodes).codes;assert.equal(ownerCodes.length,8);
const recovered=response();await unlock(post({recover:true,accessId:"owner",recoveryCode:ownerCodes[0],password:"new-owner-passphrase",stayLoggedIn:true}),recovered);assert.equal(recovered.statusCode,200);const recoveredCookie=recovered.headers["set-cookie"].split(";")[0];
const recoveredSession=response();await session(request("GET",{cookie:recoveredCookie}),recoveredSession);assert.equal(recoveredSession.statusCode,200);
const reusedCode=response();await unlock(post({recover:true,accessId:"owner",recoveryCode:ownerCodes[0],password:"another-passphrase"}),reusedCode);assert.equal(reusedCode.statusCode,400);

const app=response();page(request("GET",{cookie:ownerCookie}),app);assert.match(app.body,/Life Command Center/);assert.match(app.body,/accountPanel/);assert.match(app.body,/workspaceBanner/);
const appSource=await readFile(resolve(import.meta.dirname,"../client/app.js"),"utf8");
for(const pattern of [/data-planner-time/,/exportBackup/,/prepareScanVariants/,/detectPageBounds/,/scanCandidatesFromResults/,/analyzeCaptureLink/,/buildSourceSuggestions/,/saveCaptureSourceToKnowledge/,/paperSafePosition/,/initBulletinBoard/,/openSharedLibraryCapture/,/renderAccountPanel/,/switchWorkspace/,/STORE_BASE/])assert.match(appSource,pattern);
for(const file of ["manifest.webmanifest","sw.js","icon-192.png","icon-512.png"])await access(resolve(import.meta.dirname,"../client",file));
console.log("Account isolation, invitations, owner support access, persistent sessions, cloud migration, app shell, planner, Paper, bulletin board, library, scanner, backups, and PWA validated");
