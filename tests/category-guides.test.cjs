const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const catalog=require('../marketplace/index.json');
for(const {slug} of catalog)test(slug+' renders an independent category guide',()=>{
 const spec=require('../marketplace/departments/'+slug+'.json');
 const file='public/exchange/'+slug+'/index.html',html=fs.readFileSync(file,'utf8');
 assert.equal(spec.guide.cards.length,3);assert.ok(html.includes(spec.guide.heading));
 assert.equal((html.match(/class="planning-tool jsOnly"/g)||[]).length,spec.guide.calc?1:0);
 if(!spec.guide.calc)return;
 const c=spec.guide.calc;const factors=[{value:String(c[4]),valueAsNumber:c[4],validity:{valid:true},addEventListener:(e,fn)=>{factors[0].fn=fn}},{value:String(c[5]),valueAsNumber:c[5],validity:{valid:true},addEventListener:()=>{}}];
 const result={textContent:''};const tool={querySelectorAll:()=>factors,querySelector:()=>result};
 const js=html.split('// Optional category calculator:')[1].split('</script>')[0];
 vm.runInNewContext('// Optional category calculator:'+js,{document:{querySelector:()=>tool}});
 assert.equal(result.textContent,new Intl.NumberFormat('en-US').format(c[4]*c[5]));
 factors[0].validity.valid=false;factors[0].fn();assert.equal(result.textContent,'Enter valid values');
 factors[0].value='';factors[0].valueAsNumber=NaN;factors[0].fn();assert.equal(result.textContent,'Enter valid values');
});

