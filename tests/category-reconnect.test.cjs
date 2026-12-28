const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const {execFileSync}=require('node:child_process');const catalog=require('../marketplace/index.json');const cfg=require('../next.config.js');
test('approved front door, Talent and API route ownership stays intact',async()=>{
 const routes=(await cfg.rewrites()).beforeFiles;
 assert.ok(!routes.some(x=>x.source==='/'));
 assert.match(fs.readFileSync('app/page.tsx','utf8'),/href="\/talent\/join"/);
 assert.doesNotMatch(fs.readFileSync('app/page.tsx','utf8'),/chatgpt\.site/);
 assert.ok(!routes.some(x=>x.source.startsWith('/exchange')));
 assert.ok(!routes.some(x=>x.source==='/api/quick-inquiry'));
 assert.ok(routes.some(x=>x.source==='/my-request'));
 for(const source of ['/start','/request','/post-a-lead']){assert.ok(!routes.some(x=>x.source===source));assert.equal((await cfg.redirects()).find(x=>x.source===source).destination,'/paid-request');}
 assert.ok(routes.some(x=>x.source==='/customer-intake'));
 assert.match(fs.readFileSync('app/api/quick-inquiry/route.ts','utf8'),/status: 410/);
 assert.ok(!routes.some(x=>x.source.startsWith('/api/talent')));
 assert.equal(catalog.length,13);assert.equal(catalog.filter(x=>x.category).length,10);
 for(const c of catalog)assert.ok((await cfg.redirects()).some(r=>r.source.includes(c.slug)));
});
test('all 39 pages link to existing category and native routes',async()=>{
 const routes=[...(await cfg.rewrites()).beforeFiles,...(await cfg.redirects())].map(x=>x.source);
 for(const c of catalog)for(const page of ['index','planner','guide']){
  const doc=fs.readFileSync('public/exchange/'+c.slug+'/'+page+'.html','utf8');
  for(const [,raw] of doc.matchAll(/href="(\/[^"]*)"/g)){
   const p=raw.split(/[?#]/)[0];
   if(p.startsWith('/exchange/'))assert.ok(fs.existsSync('public'+p),p);
   else assert.ok(['/','/talent','/talent/home','/talent/passport','/rules','/marketplace-requests'].includes(p)||routes.includes(p)||p.startsWith('/service/')||p.startsWith('/brand/'),p);
  }
 }
});
test('regenerating one department leaves other 12 intact',()=>{
 const snapshot=()=>catalog.flatMap(c=>['index','planner','guide','site.css','experience.js','department.js'].map(p=>fs.readFileSync('public/exchange/'+c.slug+'/'+(p.includes('.')?p:p+'.html'),'utf8')));
 const old=snapshot();execFileSync(process.execPath,['marketplace/render.mjs','catering']);assert.deepEqual(snapshot(),old);
});
