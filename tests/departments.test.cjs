const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {Script}=require('node:vm');
const catalog=require('../marketplace/index.json');
const {pageRoutes}=require('../marketplace-routing.cjs');
const read=p=>fs.readFileSync(p,'utf8');
const file=s=>'public/exchange/'+s+'/index.html';
test('One public front door, ten distinct categories and three independent tools',()=>{
 assert.equal(catalog.length,13);
 assert.equal(catalog.filter(s=>s.category).length,10);
 assert.deepEqual(catalog.filter(s=>s.soon).map(s=>s.slug),['kitchens','shop']);
 assert.equal(new Set(catalog.map(s=>s.slug)).size,13);
 const home=read('app/page.tsx');
 assert.ok(home.includes('catalog.filter'));
 assert.doesNotMatch(home,/chatgpt\.site|prep-your-shift\.ggg398/);
 assert.ok(home.includes('/talent'));
});
for(const {slug,soon,title} of catalog){
 test(slug+' has working choices and its own static release',()=>{
  const html=read(file(slug));
  const spec=require('../marketplace/departments/'+slug+'.json');
  assert.ok(html.includes('<h1>'+spec.headline+'</h1>'));
  assert.equal(spec.title,title);
  assert.doesNotMatch(html,/chatgpt\.site|<iframe|<script [^>]*src=|localStorage/);
  assert.match(html,/href="\/#marketplace"/);
  assert.match(html,/href="\/talent"/);
  assert.ok(spec.options.length>=3);
  assert.equal((html.match(/type="radio"/g)||[]).length,spec.options.length);
  assert.deepEqual(JSON.parse(html.match(/id="options">(.*?)<\/script>/)[1]),spec.options);
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
  assert.equal(soon,spec.mode==='checklist');
  if(soon){assert.match(html,/Coming soon/);assert.doesNotMatch(html,/href="[^"]*(?:checkout|pay|reserve)/)}
  if(spec.mode==='request'){
   assert.ok(html.includes('tach.intake.context.v1'));
   assert.ok(html.includes('/start?service='));
   assert.ok(html.includes('encodeURIComponent(target)'));
   for(const [,target] of spec.options)assert.ok(html.includes('/start?service='+encodeURIComponent(target)));
  }
  for(const [,raw] of html.matchAll(/href="(\/[^"]*)"/g)){
   const p=raw.split(/[?#]/)[0];
   if(p.startsWith('/exchange/'))assert.ok(fs.existsSync('public'+p),p);
   else assert.ok(['/','/talent','/talent/home','/talent/passport','/messages'].includes(p)||pageRoutes.includes(p)||p.startsWith('/service/')||p.startsWith('/identity/'),p);
  }
 });
}
test('Rendering one category leaves every other release untouched',()=>{
 const previous=catalog.map(c=>read(file(c.slug)));
 execFileSync(process.execPath,['marketplace/render.mjs','catering']);
 assert.deepEqual(catalog.map(c=>read(file(c.slug))),previous);
});
