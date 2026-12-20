const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const catalog=require('../marketplace/index.json'),content=require('../marketplace/experience-content.json');
const read=(slug,page)=>fs.readFileSync('public/exchange/'+slug+'/'+page+'.html','utf8');
for(const e of catalog)test(e.slug+' three pages and useful planner',()=>{
 const c=content[e.slug],index=read(e.slug,'index'),planner=read(e.slug,'planner'),guide=read(e.slug,'guide');
 for(const [page,html] of [['index',index],['planner',planner],['guide',guide]]){
  assert.ok(html.includes('/exchange/'+e.slug+'/'+page+'.html'));
  assert.ok(html.includes('href="./site.css"'));
  assert.ok(html.includes('src="./experience.js"'));
  assert.ok(html.includes('href="planner.html"'));
  assert.ok(html.includes('href="guide.html"'));
  assert.match(html,/src="\/brand\/takeachefhome-approved-wordmark.png"/);
  assert.doesNotMatch(html,/chatgpt\.site|<iframe|localStorage/);
  assert.ok(html.includes('aria-current="page"'));
  const conf=JSON.parse(html.match(/id="department-data">(.*?)<\/script>/)[1]);
  assert.equal(conf.slug,e.slug);
 }
 assert.doesNotMatch(index,/id="inquiry"|name="consent"|name="email" type="email"|Send (?:a )?quick inquiry|Free to inquire/i);
 if(c.foodPlanning)assert.match(index,/New quote requests are not available until checkout is ready/);
 assert.equal((planner.match(/data-number/g)||[]).length,3);
 assert.match(planner,/id="copy-brief"/);assert.match(planner,/id="download-brief"/);
 assert.equal((guide.match(/<details data-guide-item>/g)||[]).length,c.faq.length);
 assert.equal(index.includes('Coming soon'),e.soon);
 assert.ok(fs.existsSync('public/exchange/'+e.slug+'/site.css'));
 new vm.Script(fs.readFileSync('public/exchange/'+e.slug+'/experience.js','utf8'));
});
test('planners perform distinct, correct arithmetic',()=>{
 const code=fs.readFileSync('marketplace/experience.js','utf8'),snippet=code.slice(code.indexOf('const fmt='),code.indexOf('const plan=')).replace(/const dateMin=.*\n/,'').replace(/const storage=.*\n/,'');
 const calc=vm.runInNewContext(snippet+'\ncalculate');
 assert.equal(calc([8,3,2],'multiply')[0],48);
 assert.equal(calc([100,20,2],'trucks')[0],3);
 assert.equal(calc([25,8,2],'wages')[0],400);
 assert.match(calc([20,4,100],'prep')[1],/\$107\.00.*\$95\.00.*\$12\.00/);
 assert.match(calc([20,2,400],'catering')[1],/\$10\.00/);
 assert.match(calc([4,1,25],'shop')[1],/\$100\.00/);
});
