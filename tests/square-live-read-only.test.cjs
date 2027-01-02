const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const source=fs.readFileSync('app/api/square/production-check/route.ts','utf8').replace(/^import .*\n/gm,'').replace(/export /g,'');
function handler({enabled=true,owner=true,mismatch=false,signature=true}={}){
 const calls=[],env={VERCEL_ENV:'production',TACH_SQUARE_ACCESS_TOKEN:'fixture',TACH_SQUARE_MERCHANT_ID:'merchant',TACH_SQUARE_LOCATION_ID:'location',TACH_SQUARE_WEBHOOK_SIGNATURE_KEY:'fixture',TACH_CONNECTION_CHECKOUT_ENABLED:String(enabled)};
 const subscription={id:'sub',notification_url:'https://www.takeachefhome.com/api/square/connection-webhook',enabled:true,event_types:['payment.created','payment.updated','refund.created','refund.updated'],api_version:'2026-12-16',...(signature?{signature_key:mismatch?'wrong':'fixture'}:{})};
 const context={URL,JSON,console,process:{env},fetch:async()=>{throw Error('Live fetch forbidden')},NextResponse:{json:(body,{status})=>({status,body})},verifiedNativeAccount:async()=>({isMasterAdmin:owner}),processorId:v=>typeof v==='string'&&v.length>0,verifyMerchant:async()=>{calls.push('GET location')},squareRequest:async(_,path,options)=>{calls.push((options.method||'GET')+' '+path);if(path.endsWith('/test'))return {subscription_test_result:{status_code:200}};if(path.endsWith('/subscriptions'))return {subscriptions:[subscription]};return {subscription};},getSupabaseAdmin:()=>({from:()=>({select:()=>({eq:()=>({count:0,error:null,not:()=>({count:0,error:null})}),in:()=>({count:0,error:null})})})})};
 const fn=vm.runInNewContext(stripTypeScriptTypes(source,{mode:'strip'})+'\nPOST',context);
 const send=(body={},origin='https://www.takeachefhome.com')=>fn({url:'https://www.takeachefhome.com/api/square/production-check',headers:{get:()=>origin},text:async()=>JSON.stringify(body)});
 return {send,calls};
}
test('default read-only check runs with live checkout enabled; no POST or live charge',async()=>{const h=handler();const r=await h.send();assert.equal(r.status,200);assert.equal(r.body.state,'configuration_verified');assert.equal(r.body.liveCharges,0);assert.equal(r.body.evidence.paid,0);assert.equal(h.calls.length,3);assert.ok(h.calls.every(x=>x.startsWith('GET')));});
test('synthetic check explicitly requested but blocked on live checkout',async()=>{const h=handler();assert.equal((await h.send({mode:'synthetic'})).status,409);assert.equal(h.calls.length,0);});
test('synthetic check remains available while checkout paused',async()=>{const h=handler({enabled:false});assert.equal((await h.send({mode:'synthetic'})).body.state,'passed');assert.equal(h.calls.filter(x=>x.startsWith('POST')).length,1);});
test('non-owner, cross-origin, invalid mode and key mismatch rejected',async()=>{let h=handler({owner:false});assert.equal((await h.send()).status,403);assert.equal(h.calls.length,0);h=handler();assert.equal((await h.send({},'https://wrong.invalid')).status,403);assert.equal((await h.send({mode:'charge'})).status,400);assert.equal(h.calls.length,0);h=handler({mismatch:true});assert.equal((await h.send()).status,409);assert.ok(h.calls.every(x=>x.startsWith('GET')));});
test('unavailable signature key comparison is not represented as verified delivery',async()=>{const h=handler({signature:false});const r=await h.send();assert.equal(r.body.signatureKeyCompared,false);assert.equal(r.body.deliveryStatus,undefined);});
