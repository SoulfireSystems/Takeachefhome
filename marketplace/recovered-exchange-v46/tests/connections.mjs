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
let visitor=null,calls=[],responder=async()=>{throw Error('Unexpected network call');};
const DB={prepare(q){let args=[];return {bind(...v){args=v;return this;},async first(){return sql.prepare(q).get(...args)||null;},async all(){return {results:sql.prepare(q).all(...args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}};}};
const environment={DB,TACH_CONNECTIONS_KEY:'01'.repeat(32),SITE_OWNER_EMAIL:'owner@test.invalid'};
const cache=new Map();function compile(file){file=resolve(file);if(cache.has(file))return cache.get(file);const module={exports:{}};cache.set(file,module.exports);const imports=n=>{if(n==='cloudflare:workers')return {env:environment};if(n.includes('account-auth'))return {getAccountUser:async()=>visitor};if(n.startsWith('.')){const full=resolve(dirname(file),n);return compile(existsSync(full+'.ts')?full+'.ts':full+'.tsx');}return require(n);};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,require:imports,Request,Response,URL,URLSearchParams,Date,AbortSignal,AbortController,setTimeout,clearTimeout,crypto,TextEncoder,TextDecoder,Uint8Array,atob,console,fetch:async(url,options)=>{calls.push({url,options});return responder(url,options);}});return module.exports;}
const api=compile('app/api/connections/route.ts'),hook=compile('app/api/square/webhook/route.ts'),lib=compile('lib/service-connections.ts');
async function post(body,origin='https://test.invalid'){return api.POST(new Request('https://test.invalid/api/connections',{method:'POST',headers:{origin},body:JSON.stringify(body)}));}
assert.equal((await api.GET()).status,403);assert.equal((await post({})).status,403);
visitor={userId:'member',email:'member@test.invalid'};assert.equal((await api.GET()).status,403);
visitor={userId:'owner',email:'owner@test.invalid'};assert.equal((await post({},'https://evil.invalid')).status,403);assert.equal(calls.length,0);
const square={accessToken:'square-fixture-access-token',locationId:'LOC_TEST',merchantId:'MERCHANT_TEST',signatureKey:'square-fixture-signing-key',mode:'sandbox'};
let r=await post({action:'save',provider:'square',config:square});assert.equal(r.status,200,await r.clone().text());
let row=sql.prepare('SELECT * FROM service_connections WHERE provider=?').get('square');assert.ok(!row.sealed.includes(square.accessToken));assert.equal((await lib.openConfig('square',row.sealed,environment.TACH_CONNECTIONS_KEY)).accessToken,square.accessToken);
await assert.rejects(()=>lib.openConfig('zoho',row.sealed,environment.TACH_CONNECTIONS_KEY));await assert.rejects(()=>lib.openConfig('square',row.sealed.slice(0,-4)+'ffff',environment.TACH_CONNECTIONS_KEY));
const clean=JSON.stringify(await (await api.GET()).json());assert.ok(!clean.includes(square.accessToken));assert.ok(!clean.includes(row.sealed));assert.ok(clean.includes('configured'));assert.equal(calls.length,0);
responder=async(url,options)=>{assert.equal(url,'https://connect.squareupsandbox.com/v2/locations/LOC_TEST');assert.equal(options.headers.Authorization,'Bearer '+square.accessToken);assert.equal(options.redirect,'manual');assert.ok(options.signal instanceof AbortSignal);return Response.json({location:{id:'LOC_TEST',merchant_id:'MERCHANT_TEST',status:'ACTIVE'}});};
r=await post({action:'verify',provider:'square'});assert.equal(r.status,200,await r.clone().text());assert.equal(sql.prepare("SELECT status FROM service_connections WHERE provider='square'").get().status,'verified');
const event={event_id:'event-001',merchant_id:'MERCHANT_TEST',type:'payment.updated',data:{object:{payment:{id:'payment-001',location_id:'LOC_TEST',order_id:'order-001',status:'COMPLETED',amount_money:{amount:200,currency:'USD'}}}}};
assert.equal(lib.squareWebhookURL,'https://www.takeachefhome.com/api/square/webhook');
assert.equal((await hook.GET()).status,200);
const oldSignature=createHmac('sha256',square.signatureKey).update(lib.connectionOrigin+'/api/square/webhook'+JSON.stringify(event)).digest('base64');
assert.equal((await hook.POST(new Request(lib.squareWebhookURL,{method:'POST',headers:{'x-square-hmacsha256-signature':oldSignature},body:JSON.stringify(event)}))).status,401);
async function webhook(value,valid=true){const raw=JSON.stringify(value),signature=valid?createHmac('sha256',square.signatureKey).update(lib.squareWebhookURL+raw).digest('base64'):'invalid';return hook.POST(new Request(lib.squareWebhookURL,{method:'POST',headers:{'x-square-hmacsha256-signature':signature},body:raw}));}
assert.equal((await webhook(event,false)).status,401);assert.equal(sql.prepare('SELECT count(*) n FROM square_connection_events').get().n,0);
r=await webhook(event);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).entitlementChanged,false);await webhook(event);assert.equal(sql.prepare('SELECT count(*) n FROM square_connection_events').get().n,1);
r=await webhook({...event,event_id:'other-event',merchant_id:'WRONG'});assert.equal((await r.json()).accepted,false);assert.equal(sql.prepare('SELECT count(*) n FROM square_connection_events').get().n,1);
assert.equal(sql.prepare('SELECT count(*) n FROM lead_payments').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM captured_leads').get().n,0);
const zoho={clientId:'client-id-fixture',clientSecret:'client-secret-fixture',refreshToken:'refresh-token-fixture',accountId:'1234567',fromEmail:'hello@takeachefhome.test',region:'us'};
r=await post({action:'save',provider:'zoho',config:zoho});assert.equal(r.status,200);calls=[];
responder=async(url)=>url.includes('/oauth/v2/token')?Response.json({access_token:'temporary-fixture-token'}):Response.json({data:[{accountId:1234567,primaryEmailAddress:'hello@takeachefhome.test'}]});
r=await post({action:'verify',provider:'zoho'});assert.equal(r.status,200,await r.clone().text());assert.equal(calls.length,2);assert.ok(calls.every(x=>!x.url.includes('/messages')));
const safe=JSON.stringify(await (await api.GET()).json());assert.ok(!safe.includes(zoho.refreshToken));assert.ok(!safe.includes(zoho.clientSecret));assert.ok(safe.includes('delivery is not enabled'));
responder=async(url)=>url.includes('/oauth/v2/token')?Response.json({access_token:'temporary-fixture-token'}):Response.json({data:[{accountId:1234567,primaryEmailAddress:'other@test.invalid'}]});r=await post({action:'verify',provider:'zoho'});assert.equal(r.status,422);
const over='x'.repeat(70000),overSig=createHmac('sha256',square.signatureKey).update(lib.squareWebhookURL+over).digest('base64');r=await hook.POST(new Request(lib.squareWebhookURL,{method:'POST',headers:{'x-square-hmacsha256-signature':overSig},body:over}));assert.equal(r.status,413);
responder=async()=>Response.json({location:{id:'LOC_TEST',merchant_id:'WRONG',status:'ACTIVE'}});r=await post({action:'verify',provider:'square'});assert.equal(r.status,422);assert.equal((await webhook({...event,event_id:'unverified-event'})).status,503);
responder=async()=>{sql.prepare("UPDATE service_connections SET version='changed-during-check' WHERE provider='square'").run();return Response.json({location:{id:'LOC_TEST',merchant_id:'MERCHANT_TEST',status:'ACTIVE'}});};r=await post({action:'verify',provider:'square'});assert.equal(r.status,409);
// Owner-only diagnostics remain sanitized and distinguish common Square failures.
for(const [status,code,expected] of [[401,'UNAUTHORIZED','rejected the access token'],[403,'INSUFFICIENT_SCOPES','MERCHANT_PROFILE_READ'],[404,'NOT_FOUND','could not find the location'],[429,'RATE_LIMITED','limiting verification'],[503,'INTERNAL_SERVER_ERROR','returned 503']]){
 responder=async()=>Response.json({errors:[{code,detail:'SECRET-FIXTURE-NEVER-RETURN'}]},{status});
 const response=await post({action:'verify',provider:'square'}),message=(await response.json()).message;
 assert.equal(response.status,422);assert.ok(message.includes(expected));assert.ok(!message.includes('SECRET-FIXTURE-NEVER-RETURN'));
}
responder=async()=>{throw Error('SECRET-FIXTURE-NEVER-RETURN')};r=await post({action:'verify',provider:'square'});assert.equal(r.status,422);assert.ok((await r.json()).message.includes('Could not reach Square Sandbox'));
responder=async()=>new Response(null,{status:302,headers:{Location:'https://other.invalid/'}});
r=await post({action:'verify',provider:'square'});assert.equal(r.status,422);assert.ok((await r.json()).message.includes('redirect'));
const oldKey=environment.TACH_CONNECTIONS_KEY;delete environment.TACH_CONNECTIONS_KEY;r=await post({action:'save',provider:'square',config:square});assert.equal(r.status,503);environment.TACH_CONNECTIONS_KEY=oldKey;
r=await post({action:'save',provider:'square',config:{...square,arbitraryURL:'https://evil.invalid'}});assert.equal(r.status,400);
console.log('PASS: owner authorization, origin enforcement, encrypted non-returnable credentials, provider binding, tamper rejection, fixed provider endpoints, read-only account checks, wrong-merchant denial, stale-check rejection, signed and bounded payment-event intake, duplicate suppression, and no booking/payment entitlement changes. Fixture-only network; no emails or money moved.');
