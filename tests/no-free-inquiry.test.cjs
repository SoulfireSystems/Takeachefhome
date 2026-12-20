const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const catalog=require('../marketplace/index.json');
test('all public pages remove free inquiry offers and can no longer submit to retired endpoint',()=>{
 for(const {slug} of catalog){
  for(const file of ['index.html','planner.html','guide.html','experience.js','department.js']){
   const s=fs.readFileSync('public/exchange/'+slug+'/'+file,'utf8');
   assert.doesNotMatch(s,/free (?:to inquire|inquiry|request)|(?:no card|no account or payment) is? ?required|send (?:a )?quick inquiry|use in my inquiry|\/api\/quick-inquiry|id="inquiry"|#inquiry-status/i,slug+'/'+file);
  }
 }
});
