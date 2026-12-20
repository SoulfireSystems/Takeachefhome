const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const cfg=require('../marketplace/dynamic-content.json'),catalog=require('../marketplace/index.json'),{projectFeed}=require('../marketplace/discovery.cjs');
const sample={id:'chef-fixture',status:'PUBLISHED',name:'Fixture Chef',city:'Raleigh',state:'NC',country:'United States',categories:['Private Chef','Fresh Pasta + Ravioli Classes'],bio:'Fixture only',owner:'secret-owner',email:'not-public@invalid.test',phone:'secret',address:'secret',photos:[{id:'fixture-img',url:'javascript:alert(1)'}]};
test('provider projection filters by department and published status; excludes private account fields',()=>{
 const data={providers:[sample,{...sample,id:'draft',status:'DRAFT'},{...sample,id:'truck',categories:['Food Trucks']},{...sample,id:'bad<script>'}],user:null};
 const result=projectFeed('private-chefs',data);assert.equal(result.length,1);assert.equal(result[0].url,'/providers/chef-fixture');assert.deepEqual(result[0].tags,['Private Chef']);assert.equal(result[0].photo,'fixture-img');
 for(const field of ['owner','email','phone','address','photos'])assert.equal(field in result[0],false);
 assert.equal(projectFeed('classes',data).length,1);assert.equal(projectFeed('food-trucks',data).length,1);
 assert.throws(()=>projectFeed('private-chefs',{...data,user:{id:'signed-in'}}));assert.throws(()=>projectFeed('shop',data));assert.throws(()=>projectFeed('private-chefs',{error:'unavailable'}));
});
test('published partner projection does not expose contact and does not advertise a made-up booking link',()=>{
 const d={user:null,partners:[{id:'p1',status:'PUBLISHED',name:'Fixture Prep',city:'Raleigh',state:'NC',capabilities:['Vegetable prep'],methods:['Drop-off + pickup'],email:'private',address:'private',owner:'private'},{id:'p2',status:'PENDING REVIEW',name:'Private'}]};
 const a=projectFeed('prep-your-shift',d);assert.equal(a.length,1);assert.equal(a[0].url,'/prep-your-shift/capacity');assert.equal(a[0].email,undefined);assert.equal(a[0].address,undefined);
});
test('shift feed only shows future open roles with positive pay and actual unfilled capacity',()=>{
 const now=new Date('2026-12-19T12:00:00Z'),s={id:'s1',status:'OPEN',date:'2026-12-20',city:'Raleigh',state:'NC',description:'Fixture',contact:'private',address:'private',roles:[{role:'Prep cook',count:3,filled:1,rate:20},{role:'Server',count:1,filled:1,rate:30},{role:'Unknown',count:2,filled:0,rate:-1}]};
 const d={board:[s,{...s,id:'closed',status:'CLOSED'},{...s,id:'past',date:'2026-12-18'}],user:null};
 const a=projectFeed('jobs',d,now);assert.equal(a.length,1);assert.equal(a[0].spots,2);assert.equal(a[0].rate,20);assert.equal(a[0].url,'/talent?view=detail&shift=s1');assert.equal(a[0].contact,undefined);assert.equal(a[0].address,undefined);
});
test('all 13 dynamic pages have purposeful guide and planner controls; exactly 9 have public search feeds',()=>{
 let count=0;
 for(const e of catalog){const d=cfg[e.slug],p=page=>fs.readFileSync('public/exchange/'+e.slug+'/'+page+'.html','utf8');
  assert.ok(d.variants.length>=3);assert.match(p('planner'),/id="planner-variant"/);assert.match(p('guide'),/id="guided-choice"/);assert.match(p('guide'),/id="guide-search"/);
  assert.equal(p('index').includes('id="live-directory"'),!!d.feed);if(d.feed)count++;
  if(e.soon)assert.doesNotMatch(p('index'),/id="live-directory"/);
  for(const page of ['index','planner','guide'])assert.match(p(page),/src="\.\/department.js"/);
  assert.ok(fs.existsSync('public/exchange/'+e.slug+'/department.js'));
 }
 assert.equal(count,9);
 new vm.Script(fs.readFileSync('marketplace/department.js','utf8'));
});
test('filter uses query and location, exact category and optional shift pay/date',()=>{
 const src=fs.readFileSync('marketplace/department.js','utf8'),norm=src.slice(src.indexOf('const norm='),src.indexOf('const money=')),fn=src.slice(src.indexOf('function matches('),src.indexOf('function getVariant(')),match=vm.runInNewContext(norm+fn+'\nmatches');
 const l={title:'Chef Fixture',specialty:'Southern cuisine',city:'Raleigh',state:'NC',country:'United States',tags:['Private Chef'],rate:25,date:'2026-12-20'};
 assert.equal(match(l,{query:'southern chef',location:'Raleigh, NC',category:'Private Chef',pay:'20',date:'2026-12-20'}),true);
 assert.equal(match(l,{location:'Dallas'}),false);assert.equal(match(l,{pay:'30'}),false);assert.equal(match(l,{category:'Food Trucks'}),false);
});
test('itemized estimates calculate separate role wages, quantities by unit and procurement costs',()=>{
 const src=fs.readFileSync('marketplace/experience.js','utf8'),fn=src.slice(src.indexOf('function itemTotals'),src.indexOf('const add=document.querySelector')),calc=vm.runInNewContext('const fmt=n=>String(n),usd=n=>"$"+n.toFixed(2);'+fn+'\nitemTotals');
 assert.match(calc([['Prep cook','2','8','25'],['Server','3','4','20']],'find-crew'),/\$640.00 across 5/);
 assert.match(calc([['Onions','20','lb'],['Carrots','5','lb'],['Oil','1','gal']],'prep-your-shift'),/25 lb; 1 gal/);
 assert.match(calc([['Pans','3','20'],['Tongs','4','5']],'shop'),/\$80.00/);
});
