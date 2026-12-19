const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {Script}=require('node:vm');
const catalog=require('../marketplace/index.json');
const cfg=require('../next.config.js');
const html=s=>fs.readFileSync(`public/exchange/${s}/index.html`,'utf8');
test('public route ownership and approved home preserved',async()=>{
 const routes=(await cfg.rewrites()).beforeFiles;
 assert.equal(routes.find(x=>x.source==='/').destination,'https://prep-your-shift.ggg398.chatgpt.site/');
 assert.ok(!routes.some(x=>x.source.startsWith('/exchange')));
 assert.ok(routes.some(x=>x.source==='/api/account'));
 assert.ok(routes.some(x=>x.source==='/brand/:path*'));
 assert.ok(!routes.some(x=>x.source.startsWith('/api/talent')));
 assert.equal(catalog.length,13);assert.equal(catalog.filter(x=>x.category).length,10);
 const redirects=await cfg.redirects();
 assert.equal(redirects[0].destination,'/');
 for(const c of catalog)assert.ok(redirects[1].source.includes(c.slug));
});
for(const c of catalog)test(c.slug+' branded public release and valid native destinations',async()=>{
 const doc=html(c.slug),spec=require('../marketplace/departments/'+c.slug+'.json');
 const routes=(await cfg.rewrites()).beforeFiles.map(x=>x.source);
 assert.ok(doc.includes('<h1>'+spec.headline+'</h1>'));
 assert.match(doc,/src="\/brand\/takeachefhome-approved-wordmark.png"/);
 assert.equal((doc.match(/src="\/marketplace-analytics.js"/g)||[]).length,1);
 assert.doesNotMatch(doc,/chatgpt\.site|<iframe|localStorage/);
 assert.equal((doc.match(/type="radio"/g)||[]).length,spec.options.length);
 assert.deepEqual(JSON.parse(doc.match(/id="options">(.*?)<\/script>/)[1]),spec.options);
 new Script(doc.match(/<script>([\s\S]*?)<\/script>/)[1]);
 assert.equal(c.soon,spec.mode==='checklist');
 if(c.soon){assert.match(doc,/Coming soon/);assert.doesNotMatch(doc,/href="[^"]*(?:checkout|pay|reserve)/);}
 for(const [,raw] of doc.matchAll(/href="(\/[^\"]*)"/g)){
  const p=raw.split(/[?#]/)[0];
  if(p.startsWith('/exchange/'))assert.ok(fs.existsSync('public'+p),p);
  else assert.ok(['/','/talent','/talent/home','/talent/passport'].includes(p)||routes.includes(p)||p.startsWith('/service/')||p.startsWith('/brand/'),p);
 }
 if(spec.mode==='request')for(const [,target] of spec.options)assert.ok(doc.includes('/start?service='+encodeURIComponent(target)));
});
test('single category release leaves other 12 untouched',()=>{
 const previous=catalog.map(c=>html(c.slug));
 execFileSync(process.execPath,['marketplace/render.mjs','catering']);
 assert.deepEqual(catalog.map(c=>html(c.slug)),previous);
});
