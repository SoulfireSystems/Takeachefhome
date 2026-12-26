// Run with the original-domain checkout path for the complete two-application test.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),siteRoot=resolve('.'),mainRoot=resolve(process.argv[2]||'../takeachefhome-domain'),sql=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
let user=null,mainCookie='',lastCookie=null,bridgeCalls=0;
const secret='42'.repeat(32),profiles=new Map(),mainEnv={TACH_PASSPORT_BRIDGE_SECRET:secret,TALENT_SESSION_SECRET:'isolated-fixture-session-secret-1234567890',NODE_ENV:'production'};
const DB={prepare(q){let args=[];return {bind(...v){args=v;return this;},async first(){return sql.prepare(q).get(...args)||null;},async all(){return {results:sql.prepare(q).all(...args)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}};},async batch(items){sql.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const env={DB,TACH_PASSPORT_BRIDGE_SECRET:secret};
class NextResponse extends Response{
 constructor(body,init){super(body,init);this.cookies={set:(name,value,options)=>{lastCookie={name,value,options};this.headers.append('set-cookie',name+'='+value+'; HttpOnly; Secure; SameSite=Lax');}};}
 static json(data,init){return new NextResponse(JSON.stringify(data),init);}
 static redirect(url,init={}){return new NextResponse(null,{...init,status:init.status||307,headers:{...init.headers,Location:String(url)}});}
}
const fakeSupabase={from(name){assert.equal(name,'talent_profiles');return {select(){return this;},eq(key,value){assert.equal(key,'id');this.id=value;return this;},async single(){return {data:profiles.get(this.id)||null,error:profiles.has(this.id)?null:{message:'Not found'}};}};}};
const cache=new Map();function compile(file,root=siteRoot){
 file=resolve(file);if(cache.has(file))return cache.get(file);const module={exports:{}};cache.set(file,module.exports);
 const imports=name=>{
  if(name==='cloudflare:workers')return {env};if(name==='next/server')return {NextResponse};
  if(name==='next/headers')return {cookies:async()=>({get:()=>mainCookie?{value:mainCookie}:undefined})};
  if(name==='next/navigation')return {redirect:url=>{throw {redirect:url};}};
  if(name.includes('supabase-server'))return {getSupabaseAdmin:()=>fakeSupabase};
  if(name.includes('account-auth'))return {getAccountUser:async()=>user};
  if(name.startsWith('@/'))return compile(resolve(mainRoot,name.slice(2))+'.ts',mainRoot);
  if(name.startsWith('.'))return compile(resolve(dirname(file),name)+'.ts',root);
  return require(name);
 };
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:imports,process:{env:mainEnv},Buffer,Date,URL,URLSearchParams,Request,Response,TextEncoder,TextDecoder,crypto,Uint8Array,AbortSignal,console,fetch:async(url,options)=>{bridgeCalls++;assert.ok(url===siteLib.passportSiteOrigin+siteLib.passportSitePath||url===siteLib.passportMainOrigin+siteLib.passportMainPath);const request=new Request(url,options);return url.includes('/api/passports/bridge')?siteBridge.POST(request):mainAPI.POST(request);}});
 return module.exports;
}
const siteLib=compile('lib/passport-bridge.ts'),siteBridge=compile('app/api/passports/bridge/route.ts'),account=compile('app/api/passport-link/route.ts');
const mainLib=compile(resolve(mainRoot,'lib/passport-bridge.ts'),mainRoot),mainAPI=compile(resolve(mainRoot,'app/api/talent/marketplace/profile/route.ts'),mainRoot),candidateAPI=compile(resolve(mainRoot,'app/api/talent/marketplace/connect/route.ts'),mainRoot),signInAPI=compile(resolve(mainRoot,'app/api/talent/marketplace/sign-in/route.ts'),mainRoot),signOutAPI=compile(resolve(mainRoot,'app/api/talent/marketplace/sign-out/route.ts'),mainRoot),session=compile(resolve(mainRoot,'lib/talent-session.ts'),mainRoot);
const siteOrigin=siteLib.passportSiteOrigin,mainOrigin=siteLib.passportMainOrigin;
const own=id=>user=id?{userId:id,email:id+'@test.invalid',displayName:'Fixture '+id,fullName:'Fixture '+id}:null;
const post=async(body,origin=siteOrigin)=>account.POST(new Request(siteOrigin+'/api/passport-link',{method:'POST',headers:{origin},body:JSON.stringify(body)}));
const candidate=async(challenge,origin=mainOrigin)=>candidateAPI.POST(new Request(mainOrigin+'/api/talent/marketplace/connect',{method:'POST',headers:{origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({challenge,consent:'connect'})}));
const signIn=async(ticket,origin=mainOrigin)=>signInAPI.POST(new Request(mainOrigin+'/api/talent/marketplace/sign-in',{method:'POST',headers:{origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket})}));
assert.equal((await account.GET()).status,401);assert.equal((await post({action:'start'})).status,401);
assert.equal((await siteBridge.POST(new Request(siteOrigin+siteLib.passportSitePath,{method:'POST',body:'{}'}))).status,401);
own('a');assert.equal((await post({action:'start'},'https://evil.invalid')).status,403);
let r=await post({action:'start'});assert.equal(r.status,200,await r.clone().text());let start=await r.json(),challenge=new URL(start.url).searchParams.get('challenge');
assert.ok(siteLib.validPassportNonce(challenge));assert.equal(sql.prepare('SELECT count(*) n FROM linked_talent_passports').get().n,0);
assert.equal((await candidate(challenge)).status,401);
const id='10000000-0000-4000-8000-000000000001',record={id,talent_id:'TALENT-TEST',first_name:'Fixture',last_name:'Professional',professional_name:null,primary_role:'Chef',city:'Raleigh',state:'NC',profile_completion:90};
profiles.set(id,record);mainCookie=session.newTalentSession(id);
const inspected=await mainLib.callPassportBridge('site',{action:'inspect',challenge},secret,async(url,options)=>siteBridge.POST(new Request(url,options)));
assert.equal(inspected.account.email,'a@test.invalid');
assert.equal((await candidate(challenge,'https://evil.invalid')).status,403);r=await candidate(challenge);assert.equal(r.status,303,await r.clone().text());assert.equal(r.headers.get('location'),mainOrigin+'/account?section=profiles');
assert.equal(sql.prepare('SELECT count(*) n FROM linked_talent_passports').get().n,0);
assert.equal((await (await account.GET()).json()).pending.summary.name,'Fixture Professional');
own('b');assert.equal((await (await account.GET()).json()).pending,null);assert.equal((await post({action:'confirm',challenge})).status,409);
own('a');r=await post({action:'confirm',challenge});assert.equal(r.status,200,await r.clone().text());assert.equal(sql.prepare('SELECT user_id FROM linked_talent_passports').get().user_id,'a');assert.deepEqual(profiles.get(id),record);
own('b');r=await post({action:'start'});const second=new URL((await r.json()).url).searchParams.get('challenge');assert.equal((await candidate(second)).status,303);assert.equal((await post({action:'confirm',challenge:second})).status,409);
own('a');mainCookie='';r=await post({action:'open',profileId:'20000000-0000-4000-8000-000000000002'});assert.equal(r.status,200);let ticket=(await r.json()).ticket;
const stored=sql.prepare('SELECT * FROM passport_login_tickets').get();assert.notEqual(stored.digest,ticket);assert.equal(stored.profile_id,id);
assert.equal((await signIn(ticket,'https://evil.invalid')).status,403);assert.equal(sql.prepare('SELECT count(*) n FROM passport_login_tickets').get().n,1);
r=await signIn(ticket);assert.equal(r.status,303,await r.clone().text());assert.equal(r.headers.get('location'),mainOrigin+'/talent/home');assert.equal(lastCookie.options.httpOnly,true);assert.equal(lastCookie.options.secure,true);assert.equal(lastCookie.options.maxAge,900);
mainCookie=lastCookie.value;assert.equal(await session.getTalentProfileId(),id);assert.equal((await signIn(ticket)).status,409);assert.equal(sql.prepare('SELECT count(*) n FROM passport_login_tickets').get().n,0);
r=await post({action:'open'});ticket=(await r.json()).ticket;sql.prepare("UPDATE passport_login_tickets SET expires='2000-01-01T00:00:00.000Z'").run();assert.equal((await signIn(ticket)).status,409);
own('c');r=await post({action:'start'});const expired=new URL((await r.json()).url).searchParams.get('challenge');sql.prepare("UPDATE passport_link_attempts SET expires='2000-01-01T00:00:00.000Z' WHERE id=?").run(expired);mainCookie=session.newTalentSession(id);assert.equal((await candidate(expired)).status,409);
const raw=JSON.stringify({action:'status'}),headers=await siteLib.passportHeaders(siteLib.passportMainPath,raw,secret);
assert.equal((await mainAPI.POST(new Request(mainOrigin+siteLib.passportMainPath,{method:'POST',headers,body:JSON.stringify({action:'profile',profileId:id})}))).status,401);
headers['x-tach-time']='1000000000000';assert.equal((await mainAPI.POST(new Request(mainOrigin+siteLib.passportMainPath,{method:'POST',headers,body:raw}))).status,401);
r=await signOutAPI.GET();assert.equal(r.status,303);assert.equal(lastCookie.value,'');assert.equal(lastCookie.options.maxAge,0);assert.equal(r.headers.get('location'),mainOrigin+'/auth/sign-out');
const routing=require(resolve(mainRoot,'marketplace-routing.cjs'));assert.equal(routing.marketplaceRewrites().find(r=>r.source==='/').destination,siteOrigin+'/');assert.ok(!readFileSync(resolve(mainRoot,'app/page.tsx'),'utf8').includes('redirect('),'Root must stay on the main domain');
assert.ok(bridgeCalls>0);assert.equal(sql.prepare('SELECT count(*) n FROM lead_payments').get().n,0);
console.log('PASS: complete two-application link and return flow, distinct authenticated actors, original-session proof, explicit confirmation, unique ownership, wrong-user and origin denial, signed-body/expiry checks, hashed one-use POST tickets, short private cookies, replay rejection, sign-out continuity and root privacy. SQLite/Supabase fixtures only; original production records and participant messages unchanged.');
