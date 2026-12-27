import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToString} from 'react-dom/server';
const require=createRequire(import.meta.url),sql=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
const DB={prepare(q){let args=[];return {bind(...v){args=v;return this;},async first(){return sql.prepare(q).get(...args)||null;},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}};}};}};
const env={DB,SUPABASE_URL:'https://fixture.supabase.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture-public-key'},jar=new Map();
let verified=null,session=null,lastClientOptions,calls=[],fail=false,authFailure=null;
const apiResult=()=>({data:{user:verified,session},error:authFailure||(fail?{message:'Never leak service errors or secrets'}:null)});
const auth={
 async getUser(){calls.push(['getUser']);return apiResult();},
 async getSession(){calls.push(['getSession']);return apiResult();},
 async refreshSession(){calls.push(['refresh']);return apiResult();},
 async signInWithPassword(b){calls.push(['login',b]);return apiResult();},
 async signUp(b){calls.push(['signup',b]);return apiResult();},
 async resetPasswordForEmail(email,b){calls.push(['forgot',email,b]);return apiResult();},
 async exchangeCodeForSession(code){calls.push(['exchange',code]);return apiResult();},
 async updateUser(b){calls.push(['update',b]);return apiResult();},
 async signOut(b){calls.push(['logout',b]);return apiResult();}
};
const cookies={get:name=>jar.get(name),getAll:()=>[...jar].map(([name,v])=>({name,value:v.value})),set:(name,value,options)=>jar.set(name,{value,options})};
const cache=new Map();function load(path){let file=resolve(path);if(!existsSync(file))file=['.ts','.tsx'].map(e=>file+e).find(existsSync);if(cache.has(file))return cache.get(file);const module={exports:{}};cache.set(file,module.exports);
 const imports=name=>{
  if(name==='cloudflare:workers')return {env};if(name==='next/headers')return {cookies:async()=>cookies};
  if(name==='@supabase/ssr')return {createServerClient:(url,key,options)=>{assert.equal(url,env.SUPABASE_URL);assert.equal(key,env.SUPABASE_PUBLISHABLE_KEY);lastClientOptions=options;return {auth};}};
  if(name==='next/server')return {NextResponse:{redirect:(url,init)=>new Response(null,{...init,headers:{...init.headers,location:String(url)}})}};
  if(name==='next/navigation')return {redirect:target=>{throw {redirect:target};}};
  return name.startsWith('.')?load(resolve(dirname(file),name)):require(name);
 };
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:imports,URL,URLSearchParams,Date,Request,Response,TextEncoder,Uint8Array,crypto,console,setTimeout,clearTimeout});return module.exports;
}
const native=load('lib/native-account.ts'),route=load('app/api/auth/route.ts'),callback=load('app/auth/callback/route.ts'),guard=load('app/account-auth.ts');
const origin='https://marketplace.test.invalid',password='isolated-password-fixture-2345';
let sequence=0;async function post(body,opts={}){const r=await route.POST(new Request(origin+'/api/auth',{method:'POST',headers:{origin:opts.origin||origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.'+(++sequence)},body:JSON.stringify(body)}));assert.equal(r.headers.get('cache-control'),'private, no-store');return r;}
for(const value of ['https://evil.invalid','//evil.invalid','/\\evil.invalid','/signin-with-chatgpt','/signout-with-chatgpt','/callback','/x\n'])assert.equal(native.accountReturnPath(value),'/account');
assert.equal(native.accountReturnPath('/account?section=profiles'),'/account?section=profiles');
session={access_token:'secret-access-fixture',refresh_token:'secret-refresh-fixture',expires_at:Date.now()/1000+300};
assert.equal(await native.verifiedAccountUser(),null,'A session object alone cannot authorize an account');
await assert.rejects(()=>guard.requireAccountUser('/account?section=messages'),e=>e.redirect==='/sign-in?return_to=%2Faccount%3Fsection%3Dmessages');
verified={id:'native-fixture',email:'confirmed@test.invalid',email_confirmed_at:'2030',user_metadata:{full_name:'Test Person',isAdmin:true,userId:'someone-else'}};
const user=await native.verifiedAccountUser();assert.equal(user.userId,'account:native-fixture');assert.equal(user.email,verified.email);assert.equal(user.isAdmin,undefined);
assert.equal(user.isTalentOwner,false);
verified.user_metadata.role='owner';verified.user_metadata.isTalentOwner=true;
assert.equal((await native.verifiedAccountUser()).isTalentOwner,false,'Editable profile data must not grant Talent access');
verified.app_metadata={role:'owner'};
const owner=await native.verifiedAccountUser();assert.equal(owner.isTalentOwner,true);
assert.equal((await load('lib/site-account.ts').accountProfile(DB,owner)).isTalentOwner,true);
verified.app_metadata={role:'member'};
assert.equal((await native.verifiedAccountUser()).isTalentOwner,false);
assert.equal((await load('lib/site-account.ts').accountProfile(DB,await native.verifiedAccountUser())).isTalentOwner,false);
const hubCode=readFileSync('app/account-hub.tsx','utf8'),panelCode=readFileSync('app/talent-admin-panel.tsx','utf8');
assert.ok(hubCode.includes("user.isTalentOwner===true?<TalentAdminPanel/>"));
assert.ok(hubCode.includes("user?.isTalentOwner?[['talent-admin','Talent Admin',User]]"));
assert.ok(panelCode.includes("accountFetch('/api/talent/admin'"));
assert.ok(!panelCode.includes('Authorization'));

verified.email_confirmed_at=null;assert.equal(await native.verifiedAccountUser(),null);verified.email_confirmed_at='2030';
lastClientOptions.cookies.setAll([{name:'sb-fixture',value:'opaque',options:{httpOnly:false,secure:false,sameSite:'none'}}]);assert.equal(jar.get('sb-fixture').options.httpOnly,true);assert.equal(jar.get('sb-fixture').options.secure,true);assert.equal(jar.get('sb-fixture').options.sameSite,'lax');
calls=[];assert.equal((await post({action:'login',email:verified.email,password},{origin:'https://evil.invalid'})).status,403);assert.equal(calls.length,0);
assert.equal((await post({action:'signup',email:verified.email,name:'Test',password:'short'})).status,400);
assert.equal((await post({action:'login',email:'invalid',password})).status,400);
let r=await post({action:'login',email:' CONFIRMED@test.invalid ',password,returnTo:'//evil.invalid'}),body=await r.json();assert.equal(r.status,200);assert.equal(body.next,'/account');assert.ok(!JSON.stringify(body).includes('secret-'));assert.equal(calls.at(-1)[1].email,verified.email);
verified.email_confirmed_at=null;r=await post({action:'login',email:verified.email,password});assert.equal(r.status,401);verified.email_confirmed_at='2030';
session=null;r=await post({action:'signup',email:verified.email,password,name:'Test Person',returnTo:'/account?section=profiles'});body=await r.json();assert.equal(r.status,200);assert.ok(body.message.includes('Confirm your email'));assert.equal(calls.at(-1)[1].options.emailRedirectTo,origin+'/auth/callback');assert.equal(calls.at(-1)[1].options.data.isAdmin,undefined);assert.equal(jar.get('tach_account_return').value,'/account?section=profiles');
r=await callback.GET(new Request(origin+'/auth/callback?code=opaque-fixture-code'));assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/account?section=profiles');assert.ok(!r.headers.get('location').includes('code='));assert.equal(jar.get('tach_account_return').options.maxAge,0);
r=await post({action:'forgot',email:verified.email});assert.equal(r.status,200);assert.equal(jar.get('tach_account_return').value,'/reset-password');assert.equal(calls.at(-1)[2].redirectTo,origin+'/auth/callback');
verified=null;r=await post({action:'reset',password});assert.equal(r.status,401);
verified={id:'native-fixture',email:'confirmed@test.invalid',email_confirmed_at:'2030'};r=await post({action:'reset',password});assert.equal(r.status,200);assert.equal(calls.at(-1)[0],'update');
session={expires_at:Date.now()/1000+300};calls=[];r=await post({action:'refresh'});assert.equal((await r.json()).refreshed,false);assert.ok(!calls.some(x=>x[0]==='refresh'));r=await post({action:'refresh',force:true});assert.equal((await r.json()).refreshed,true);
fail=true;r=await post({action:'login',email:verified.email,password});assert.equal(r.status,401);assert.ok(!(await r.text()).includes('Never leak'));r=await callback.GET(new Request(origin+'/auth/callback?code=failed-fixture'));assert.equal(r.headers.get('location'),'/sign-in?notice=link_expired');fail=false;
r=await post({action:'logout'});assert.equal(r.status,200);assert.equal(calls.at(-1)[1].scope,'local');
assert.ok(!JSON.stringify(sql.prepare('SELECT * FROM submission_safety_events').all()).includes(password));
const Form=load('app/account-form.tsx').default;
for(const mode of ['login','signup','forgot','reset']){const html=renderToString(React.createElement(Form,{mode}));assert.ok(!html.toLowerCase().includes('chatgpt'));assert.ok(html.includes('TAKEACHEFHOME ACCOUNT'));assert.ok(!html.includes('localStorage'));}
assert.ok(renderToString(React.createElement(Form,{mode:'login'})).includes('current-password'));
assert.ok(renderToString(React.createElement(Form,{mode:'signup'})).includes('new-password'));
console.log('PASS: verified native accounts only, no platform-header fallback, protected metadata/redirects, secure HttpOnly cookies, same-origin and bounded auth actions, confirmation/PKCE return, recovery, refresh, safe errors and branded public forms. Isolated SDK/SQLite fixtures; live email delivery remains a separate verification.');
// The original-domain proxy keeps the user's browser origin for PKCE mail links.
verified={id:'native-fixture',email:'confirmed@test.invalid',email_confirmed_at:'2030'};session=null;calls=[];
const runtime='https://prep-your-shift.ggg398.chatgpt.site',main='https://www.takeachefhome.com';
r=await route.POST(new Request(runtime+'/api/auth',{method:'POST',headers:{origin:main,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.240'},body:JSON.stringify({action:'signup',email:verified.email,password,name:'Proxy fixture'})}));
assert.equal(r.status,200);assert.equal(calls.at(-1)[1].options.emailRedirectTo,main+'/auth/callback');
for(const bad of ['https://evil.invalid','https://www.takeachefhome.com.evil.invalid','null']){
 calls=[];r=await route.POST(new Request(runtime+'/api/auth',{method:'POST',headers:{origin:bad,'x-forwarded-host':'www.takeachefhome.com'},body:JSON.stringify({action:'login',email:verified.email,password})}));assert.equal(r.status,403);assert.equal(calls.length,0);
}
const originPolicy=load('lib/marketplace-origin.ts');
assert.equal(originPolicy.isMarketplaceSubmission(new Request(runtime+'/api/files'),true),true);
assert.equal(originPolicy.isMarketplaceSubmission(new Request(runtime+'/api/account')),false);
assert.equal(originPolicy.isMarketplaceSubmission(new Request('https://evil.invalid/api/auth',{headers:{origin:main,'x-forwarded-host':'www.takeachefhome.com'}})),false);
console.log('PASS: original-domain proxy preserves the real confirmation callback and relative PKCE return, rejects lookalike/null/forwarded-host origin attacks, and retains mandatory-origin checks.');

// Email-provider limits must be communicated accurately and safely for both account operations.
for(const action of ['signup','forgot']){
 authFailure={code:'over_email_send_rate_limit',status:429,message:'fixture internal email secret'};
 r=await post({action,email:verified.email,password,name:'Test Person'});assert.equal(r.status,429);const limited=await r.json();assert.equal(limited.code,'email_rate_limited');assert.ok(limited.error.includes('temporarily rate limited'));assert.ok(!JSON.stringify(limited).includes('fixture internal email secret'));
 authFailure={code:'email_address_not_authorized',status:400,message:'fixture private address'};r=await post({action,email:verified.email,password,name:'Test Person'});assert.equal(r.status,503);assert.equal((await r.json()).code,'email_unavailable');
}
authFailure=null;
console.log('PASS: signup and password recovery report email rate limits and unavailable email delivery without leaking provider details.');
