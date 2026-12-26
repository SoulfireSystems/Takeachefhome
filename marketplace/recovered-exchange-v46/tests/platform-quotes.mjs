import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {createHmac} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),sql=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
let visitor=null,beforeBatch=null,calls=[],next=0,orders=new Map(),payments=new Map(),linkKeys=new Map(),paymentKeys=new Map(),orderKeys=new Map();
const DB={prepare(q){let args=[];return {bind(...a){args=a;return this;},async first(){return sql.prepare(q).get(...args)||null;},async all(){return {results:sql.prepare(q).all(...args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}};},async batch(statements){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f();}sql.exec('BEGIN');try{const out=[];for(const stmt of statements)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const environment={DB,TACH_CONNECTIONS_KEY:'01'.repeat(32),SITE_OWNER_EMAIL:'owner@test.invalid'};
const cache=new Map();
const fixtureSquare={accessToken:'fixture-access-token',locationId:'LOC_TEST',merchantId:'MERCHANT_TEST',signatureKey:'fixture-signature-key',mode:'sandbox'};
function capture(order,amount=order.total_money.amount,status='COMPLETED'){
 const id='pay-'+ ++next,p={id,order_id:order.id,location_id:order.location_id,status,amount_money:{amount,currency:'USD'},total_money:{amount,currency:'USD'}};
 payments.set(id,p);order.tenders=[{payment_id:id}];return p;
}
async function request(url,options={}){
 const u=new URL(url),body=options.body?JSON.parse(options.body):null;calls.push({url,body,method:options.method||'GET'});
 assert.ok(['connect.squareup.com','connect.squareupsandbox.com'].includes(u.hostname));assert.equal(options.redirect,'manual');
 assert.equal(options.headers.Authorization,'Bearer '+fixtureSquare.accessToken);
 if(u.pathname==='/v2/online-checkout/payment-links'){
  assert.equal(options.method,'POST');assert.equal(body.checkout_options.allow_tipping,false);
  if(linkKeys.has(body.idempotency_key))return Response.json(linkKeys.get(body.idempotency_key));
  const id='order-'+ ++next,order={id,...body.order,state:"DRAFT",total_money:body.order.line_items[0].base_price_money,tenders:[]};orders.set(id,order);
  const data={payment_link:{id:'link-'+next,order_id:id,url:u.hostname.includes('sandbox')?'https://sandbox.square.link/u/test-'+next:'https://square.link/u/test-'+next}};linkKeys.set(body.idempotency_key,data);return Response.json(data);
 }
 if(u.pathname==='/v2/orders'){
  assert.equal(u.hostname,'connect.squareupsandbox.com');assert.equal(body.order.state,'OPEN');
  if(orderKeys.has(body.idempotency_key))return Response.json(orderKeys.get(body.idempotency_key));
  const id='open-order-'+ ++next,order={id,...body.order,total_money:body.order.line_items[0].base_price_money,tenders:[]};orders.set(id,order);
  const data={order};orderKeys.set(body.idempotency_key,data);return Response.json(data);
 }
 if(u.pathname==='/v2/payments'){
  assert.equal(u.hostname,'connect.squareupsandbox.com');assert.equal(body.source_id,'cnon:card-nonce-ok');assert.equal(body.autocomplete,true);
  if(paymentKeys.has(body.idempotency_key))return Response.json(paymentKeys.get(body.idempotency_key));
  const order=orders.get(body.order_id);assert.ok(order);assert.equal(order.state,"OPEN","Square cannot directly pay the DRAFT hosted checkout order");assert.equal(body.amount_money.amount,order.total_money.amount);
  const data={payment:capture(order)};paymentKeys.set(body.idempotency_key,data);return Response.json(data);
 }
 if(u.pathname.startsWith('/v2/orders/'))return Response.json({order:orders.get(u.pathname.split('/').at(-1))});
 if(u.pathname.startsWith('/v2/payments/'))return Response.json({payment:payments.get(u.pathname.split('/').at(-1))});
 throw Error('Unexpected network path '+u.pathname);
}
function compile(file){file=resolve(file);if(cache.has(file))return cache.get(file);const module={exports:{}};cache.set(file,module.exports);const imports=n=>{
 if(n==='cloudflare:workers')return {env:environment};if(n.includes('account-auth'))return {getAccountUser:async()=>visitor};
 if(n.startsWith('.')){const full=resolve(dirname(file),n);return compile(existsSync(full+'.ts')?full+'.ts':full+'.tsx');}return require(n);};
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{module,exports:module.exports,require:imports,Request,Response,URL,URLSearchParams,Date,AbortSignal,AbortController,setTimeout,clearTimeout,crypto,TextEncoder,TextDecoder,Uint8Array,atob,console,fetch:request});return module.exports;
}
const lib=compile('lib/platform-quotes.ts'),connections=compile('lib/service-connections.ts'),api=compile('app/api/paid-quotes/route.ts'),admin=compile('app/api/connections/route.ts'),hook=compile('app/api/square/webhook/route.ts'),exchange=compile('app/api/exchange/route.ts'),leads=compile('app/api/leads/route.ts');
const owner={userId:'owner',email:'owner@test.invalid',displayName:'Test owner'},buyer={userId:'buyer',email:'buyer@test.invalid',displayName:'Test buyer'},outsider={userId:'outsider',email:'outsider@test.invalid',displayName:'Outsider'},provider={userId:'provider',email:'provider@test.invalid',displayName:'Provider'};
const req=new Request('https://test.invalid/api/paid-quotes',{method:'POST',headers:{origin:'https://test.invalid'},body:'{}'}),guard=async()=>{};
const data={name:'Never accepted from body',email:'spoof@test.invalid',lane:'food',service:'Private Chef',country:'United States',state:'NC',city:'Raleigh',flexible:true,guests:8,details:'A private test dinner for eight people.',consent:true,routingConsent:true};
const count=table=>sql.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
async function setMerchant(mode,version){
 const sealed=await connections.sealConfig('square',{...fixtureSquare,mode},environment.TACH_CONNECTIONS_KEY);
 const stamp=new Date().toISOString();sql.prepare("INSERT INTO service_connections VALUES ('square',?,?,'verified',?,'Fixture verified',?) ON CONFLICT(provider) DO UPDATE SET sealed=excluded.sealed,version=excluded.version,status='verified'").run(sealed,version,stamp,stamp);
}
async function post(route,body,path='/api/paid-quotes'){return route.POST(new Request('https://test.invalid'+path,{method:'POST',headers:{origin:'https://test.invalid','Content-Type':'application/json'},body:JSON.stringify(body)}));}
async function signedEvent(p,eventId,status=p.status){
 const raw=JSON.stringify({event_id:eventId,merchant_id:fixtureSquare.merchantId,type:'payment.updated',data:{object:{payment:{...p,status}}}}),sig=createHmac('sha256',fixtureSquare.signatureKey).update(connections.squareWebhookURL+raw).digest('base64');
 return hook.POST(new Request(connections.squareWebhookURL,{method:'POST',headers:{'x-square-hmacsha256-signature':sig},body:raw}));
}
await setMerchant('sandbox','sandbox-v1');
assert.equal(await lib.checkoutAvailable(DB),false);assert.equal(await lib.sandboxAvailable(DB),true);
visitor=buyer;assert.equal((await post(admin,{provider:'square',action:'sandbox-test',tier:'quote',id:crypto.randomUUID()},'/api/connections')).status,403);
visitor=owner;
// Reproduce the real canceled legacy test. Its old order must stay recorded,
// and retry must use a separate OPEN order and a new payment idempotency key.
const oldId=crypto.randomUUID(),oldOrder={id:'old-draft',state:'DRAFT',location_id:fixtureSquare.locationId,reference_id:oldId,total_money:{amount:200,currency:'USD'},tenders:[]};
orders.set(oldOrder.id,oldOrder);
const oldPayment=capture(oldOrder,200,'CANCELED'),oldStamp=new Date().toISOString();
sql.prepare("INSERT INTO platform_quote_checkouts (id,owner,tier,cents,mode,data,candidate_ids,connection_version,state,order_id,link_id,checkout_url,created,updated) VALUES (?,?,'quote',200,'sandbox','{}','[]','sandbox-v1','OPEN',?,?,?, ?,?)").run(oldId,owner.userId,oldOrder.id,'old-link','https://sandbox.square.link/u/old',oldStamp,oldStamp);
await assert.rejects(()=>lib.runSandboxTest(DB,owner,{id:oldId,tier:'quote'}),/confirmed cancellation/);
assert.equal((await signedEvent(oldPayment,'old-canceled')).status,200);
const recovered=await lib.runSandboxTest(DB,owner,{id:oldId,tier:'quote'});
assert.equal(recovered.state,'TEST_PASSED');
assert.notEqual(recovered.orderId,oldOrder.id);
assert.notEqual(recovered.paymentId,oldPayment.id);
const recovery=JSON.parse((await lib.checkoutRow(DB,oldId)).data);
assert.equal(recovery.hostedOrderId,oldOrder.id);assert.equal(recovery.legacyCanceledPaymentId,oldPayment.id);
await signedEvent(payments.get(recovered.paymentId),'old-recovered');
for(const tier of ['quote','conversation']){
 const id=crypto.randomUUID(),r=await post(admin,{provider:'square',action:'sandbox-test',tier,id},'/api/connections');assert.equal(r.status,200,await r.clone().text());
 const result=(await r.json()).test;assert.equal(result.state,'TEST_PASSED');assert.equal(result.cents,tier==='quote'?200:500);
 const before=calls.length,again=await lib.runSandboxTest(DB,owner,{id,tier});assert.equal(again.paymentId,result.paymentId);assert.equal(calls.length,before);
 const p=payments.get(result.paymentId);assert.equal((await signedEvent(p,'sandbox-event-'+tier)).status,200);
}
assert.equal(count('captured_leads'),0);assert.equal(count('customer_requests'),0);assert.equal(count('request_recipients'),0);
const box=await (await admin.GET()).json();assert.equal(box.sandboxTests.length,3);assert.ok(box.sandboxTests.every(x=>x.signedEvents===1));assert.equal(box.paymentsEnabled,false);assert.ok(!JSON.stringify(box).includes(fixtureSquare.accessToken));
environment.TACH_QUOTE_CHECKOUT_ENABLED='true';assert.equal(await lib.checkoutAvailable(DB),false);await assert.rejects(()=>lib.beginCheckout(DB,buyer,{id:crypto.randomUUID(),tier:'quote',data},req,guard));
await setMerchant('production','prod-v1');assert.equal(await lib.sandboxAvailable(DB),false);
await assert.rejects(()=>lib.runSandboxTest(DB,owner,{id:crypto.randomUUID(),tier:'quote'}));
const z=calls.length;await assert.rejects(()=>lib.beginCheckout(DB,buyer,{id:crypto.randomUUID(),tier:'quote',data},req,guard),/No matching/);assert.equal(calls.length,z);
// Restore a previously approved founding profile under its real owner. Never
// publish or charge on restoration, and never let a different account claim it.
const founderId='3b2b2694-d66b-4416-aad6-12096a078e4b';
const exchangePost=b=>post(exchange,b,'/api/exchange');
visitor=owner;
const preset=(await (await exchange.GET(req)).json()).foundingProviderRecovery;
assert.equal(preset.business,'Chef Gregg');assert.equal(preset.minimum,'1895');
const founderData={...preset,adult:true};
visitor=buyer;
assert.equal((await (await exchange.GET(req)).json()).foundingProviderRecovery,undefined);
assert.equal((await exchangePost({action:'provider',data:founderData,restoreFoundingProvider:true})).status,403);
visitor=owner;
assert.equal((await exchangePost({action:'provider',data:{...preset,adult:false},restoreFoundingProvider:true})).status,400);
let restored=await exchangePost({action:'provider',data:founderData,restoreFoundingProvider:true});
assert.equal(restored.status,200,await restored.clone().text());
assert.equal((await restored.json()).id,founderId);
assert.equal(sql.prepare('SELECT status FROM provider_profiles WHERE id=?').get(founderId).status,'DRAFT');
assert.ok(!(await (await exchange.GET(req)).json()).foundingProviderRecovery);
assert.equal((await exchangePost({action:'provider',data:founderData,restoreFoundingProvider:true})).status,403);
visitor=null;
assert.ok(!(await (await exchange.GET(req)).json()).providers.some(p=>p.id===founderId));
visitor=buyer;
assert.equal((await exchangePost({action:'moderate',kind:'provider',id:founderId,status:'PUBLISHED'})).status,400);
visitor=owner;
assert.equal((await exchangePost({action:'moderate',kind:'provider',id:founderId,status:'PUBLISHED'})).status,200);
visitor=null;
const found=(await (await exchange.GET(req)).json()).providers.find(p=>p.id===founderId);
assert.equal(found.number,'001');assert.equal(found.business,'Chef Gregg');assert.equal(found.verified,undefined);
const routing=compile('lib/request-routing.ts');
const matchingRequest={owner:buyer.userId,service:'Private Chef',city:'Atlanta',state:'GA',country:'United States'};
assert.deepEqual((await routing.requestRecipients(DB,matchingRequest)).map(p=>p.id),[founderId]);
assert.equal((await routing.requestRecipients(DB,{...matchingRequest,owner:owner.userId})).length,0);
assert.equal((await routing.requestRecipients(DB,{...matchingRequest,service:'Food Trucks'})).length,0);
sql.prepare('DELETE FROM provider_profiles WHERE id=?').run(founderId);
visitor=owner;
const stamp=new Date().toISOString();const profile={name:'Fixture Provider',city:'Raleigh',state:'NC',country:'United States',categories:['Private Chef']};
sql.prepare("INSERT INTO provider_profiles VALUES ('p1',?,'PUBLISHED',?,?,?)").run(provider.userId,JSON.stringify(profile),stamp,stamp);
sql.prepare("INSERT INTO provider_profiles VALUES ('p2','different-owner','PUBLISHED',?,?,?)").run(JSON.stringify({...profile,city:'Atlanta',state:'GA'}),stamp,stamp);
await assert.rejects(()=>lib.beginCheckout(DB,buyer,{id:crypto.randomUUID(),tier:'quote',data:{...data,providerId:'p2'}},req,guard),/No matching/);
async function start(tier){
 const id=crypto.randomUUID(),v=await lib.beginCheckout(DB,buyer,{id,tier,cents:1,data},req,guard),row=await lib.checkoutRow(DB,id);
 assert.equal(v.state,'OPEN');assert.equal(v.cents,tier==='quote'?200:500);assert.equal(JSON.parse(row.data).email,buyer.email);assert.deepEqual(JSON.parse(row.candidate_ids),['p1']);
 return {id,v,row,order:orders.get(row.order_id)};
}
const low=await start('quote');
assert.equal(count('captured_leads'),0);assert.equal(await lib.conversationAllowed(DB,'intake-'+low.id),false);
const priorCalls=calls.length;const same=await lib.beginCheckout(DB,buyer,{id:low.id,tier:'quote',data},req,guard);assert.equal(same.checkoutURL,low.v.checkoutURL);assert.equal(calls.length,priorCalls);
await assert.rejects(()=>lib.beginCheckout(DB,outsider,{id:low.id,tier:'quote',data},req,guard));
await assert.rejects(()=>lib.beginCheckout(DB,buyer,{id:low.id,tier:'conversation',data},req,guard),/cannot be changed/);
visitor=outsider;assert.equal((await api.GET(new Request('https://test.invalid/api/paid-quotes?id='+low.id))).status,404);
visitor=buyer;assert.equal((await post(api,{action:'check',id:low.id})).status,200);assert.equal(count('captured_leads'),0);
const lowP=capture(low.order);
let r=await signedEvent(lowP,'low-completed');assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).quoteReconciled,true);
r=await signedEvent(lowP,'low-approved','APPROVED');assert.equal(r.status,200);
assert.equal((await lib.checkoutRow(DB,low.id)).state,'ROUTED');assert.equal(count('customer_requests'),1);assert.equal(count('captured_leads'),1);assert.equal(count('request_recipients'),1);
await signedEvent(lowP,'low-completed');assert.equal(count('request_recipients'),1);assert.equal(await lib.conversationAllowed(DB,'intake-'+low.id),false);
visitor=provider;r=await post(exchange,{action:'providerReply',request:'intake-'+low.id,status:'QUOTED',data:{amount:400,note:'Fixture provider price'}},'/api/exchange');assert.equal(r.status,200,await r.clone().text());
r=await post(exchange,{action:'message',thread:'intake-'+low.id,recipient:buyer.userId,data:{text:'This should be blocked'}},'/api/exchange');assert.equal(r.ok,false);
visitor=buyer;r=await post(leads,{action:'providerMessage',id:low.id,provider:'p1',text:'Blocked by tier'},'/api/leads');assert.equal(r.status,403);
r=await post(leads,{action:'create',data},'/api/leads');assert.equal(r.status,402);
r=await post(exchange,{action:'request',data},'/api/exchange');assert.equal(r.status,402);
const high=await start('conversation'),highP=capture(high.order);
visitor=buyer;r=await post(api,{action:'check',id:high.id});assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).state,'ROUTED');
assert.equal(await lib.conversationAllowed(DB,'intake-'+high.id),true);
r=await post(leads,{action:'providerMessage',id:high.id,provider:'p1',text:'Please discuss our menu.'},'/api/leads');assert.equal(r.status,200,await r.clone().text());
visitor=provider;r=await post(exchange,{action:'message',thread:'intake-'+high.id,recipient:buyer.userId,data:{text:'Thank you. Happy to discuss.'}},'/api/exchange');assert.equal(r.status,200,await r.clone().text());
const wrong=await start('quote'),wrongP=capture(wrong.order,199);
await lib.reconcileCheckout(DB,wrong.row.order_id,wrongP.id,'prod-v1');assert.equal((await lib.checkoutRow(DB,wrong.id)).state,'REVIEW');assert.equal(count('captured_leads'),2);
const race=await start('conversation'),raceP=capture(race.order);
beforeBatch=()=>sql.prepare("UPDATE provider_profiles SET status='PAUSED' WHERE id='p1'").run();
await lib.reconcileCheckout(DB,race.row.order_id,raceP.id,'prod-v1');assert.equal((await lib.checkoutRow(DB,race.id)).state,'REVIEW');assert.equal(count('captured_leads'),2);assert.equal(count('request_recipients'),2);
visitor=null;assert.equal((await post(api,{action:'begin',id:crypto.randomUUID(),tier:'quote',data})).status,401);
environment.TACH_QUOTE_CHECKOUT_ENABLED='false';assert.equal(await lib.checkoutAvailable(DB),false);
console.log('PASS: Sandbox $2 and $5 link/order/payment tests, signed receipt evidence, no sandbox entitlements, production flag and matching guard, server pricing and account identity, private ownership, duplicate and out-of-order callbacks, $2 quote-only/$5 messaging, direct-route denial, wrong amount and provider-withdrawal atomic review. NETWORK FIXTURES ONLY; no live money or real provider records.');
