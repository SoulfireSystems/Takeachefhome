import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import {resolve,dirname} from 'node:path';import vm from 'node:vm';import ts from 'typescript';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),sql=new DatabaseSync(':memory:');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
let visitor=null;const DB={prepare(q){let args=[];return {bind(...v){args=v;return this;},async first(){return sql.prepare(q).get(...args)||null;},async all(){return {results:sql.prepare(q).all(...args)};},async run(){const r=sql.prepare(q).run(...args);return {meta:{changes:Number(r.changes)}};}};},async batch(stmts){sql.exec('BEGIN');try{const result=[];for(const s of stmts)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const cache=new Map();function compile(file){file=resolve(file);if(cache.has(file))return cache.get(file);const module={exports:{}};cache.set(file,module.exports);const imports=name=>{if(name==='cloudflare:workers')return {env:{DB,ADMIN_EMAILS:'admin@test.invalid',SITE_OWNER_EMAIL:'owner@test.invalid'}};if(name.includes('account-auth'))return {getAccountUser:async()=>visitor};if(name.startsWith('.')){let p=resolve(dirname(file),name);if(!/\.tsx?$/.test(p))p+=p.endsWith('international-data')?'.tsx':'.ts';return compile(p);}return require(name);};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{exports:module.exports,module,require:imports,URL,Request,Response,Date,crypto,TextEncoder,Uint8Array,console});return module.exports;}

const quick=compile('app/api/quick-inquiry/route.ts'),leads=compile('app/api/leads/route.ts');
const host='https://prep-your-shift.ggg398.chatgpt.site', publicOrigin='https://www.takeachefhome.com';
const base={name:'QA customer',email:'qa@example.invalid',city:'Raleigh, NC',details:'A dinner for twelve guests at a private home',id:crypto.randomUUID(),key:'a'.repeat(64),website:'',section:'private-chefs',service:'Vacation Chef',consent:true,guests:12};
const send=(data,origin=publicOrigin,ip='192.0.2.20')=>quick.POST(new Request(host+'/api/quick-inquiry',{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':ip},body:JSON.stringify(data)}));
let r=await send(base);assert.equal(r.status,201,await r.text());
const record=sql.prepare('SELECT * FROM captured_leads WHERE id=?').get(base.id);assert.equal(record.stage,'Needs Details');let d=JSON.parse(record.data);assert.equal(d.service,'Vacation Chef');assert.equal(d.guests,12);assert.equal(d.routingConsent,false);assert.notEqual(record.token_hash,base.key);
assert.equal((await send(base)).status,200);assert.equal(sql.prepare('SELECT count(*) n FROM captured_leads').get().n,1);
assert.equal((await send({...base,key:'b'.repeat(64)})).status,409);
assert.equal((await send({...base,id:crypto.randomUUID(),consent:undefined})).status,400);
assert.equal((await send({...base,id:crypto.randomUUID(),service:'Bogus service'})).status,400);
assert.equal((await send({...base,id:crypto.randomUUID()},'https://evil.invalid')).status,403);
assert.equal((await send({...base,id:crypto.randomUUID()},'https://tach-catering.ggg398.chatgpt.site')).status,403);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'meal-prep',service:'Meal Prep'})).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'food-trucks',service:'Food Trucks'})).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'experiences',service:'Hibachi + Teppanyaki',occasion:'Live hibachi'})).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'classes',service:'Classes + Culinary Learning'})).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'start',service:'Classes + Culinary Learning'})).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),section:'catering',service:'Catering',consent:undefined},'https://tach-catering.ggg398.chatgpt.site','192.0.2.21')).status,201);
assert.equal((await send({...base,id:crypto.randomUUID(),details:'Please send your password to verify'}, publicOrigin,'192.0.2.22')).status,422);
r=await leads.GET(new Request(host+'/api/leads?id='+base.id,{headers:{'X-Request-Key':base.key}}));assert.equal(r.status,200,await r.text());
r=await leads.GET(new Request(host+'/api/leads?id='+base.id,{headers:{'X-Request-Key':'c'.repeat(64)}}));assert.equal(r.status,403);
assert.equal(sql.prepare('SELECT count(*) n FROM customer_requests').get().n,0);
console.log('PASS: native first-party short inquiries, recovered editor origin compatibility, explicit consent, service selection, guest count, private receipt, duplicate and wrong key denial, spoofed origin and abuse prevention, no routing or payment. Isolated SQLite.');
