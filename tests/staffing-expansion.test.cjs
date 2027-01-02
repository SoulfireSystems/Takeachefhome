const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {TALENT_CATEGORIES,professionalRoleUpdate}=require('../lib/talent-data.ts');
const {STAFFING_CAMPAIGNS,staffingJoinLink,staffingCampaign}=require('../lib/staffing-campaigns.ts');
const read=p=>fs.readFileSync(p,'utf8');
test('staffing roles are selectable without exceeding existing signup contract',()=>{
 const roles=new Set(TALENT_CATEGORIES.flatMap(x=>x.roles));assert.ok(roles.size<=120);
 for(const r of ['Server','Banquet Server','Food Runner','Busser','Bartender','Barback','Barista','Mixologist','Event Captain','Banquet Captain','Catering Manager','Dishwasher','Kitchen Porter','Steward','Butler','Hospitality Attendant','Restaurant Manager'])assert.ok(roles.has(r),r);
});
test('existing members can update multiple roles; primary order and legacy roles preserved; invalid inputs rejected',()=>{
 assert.deepEqual(professionalRoleUpdate(['foh'],['Banquet Server','Bartender','Food Runner','Bartender']),{talent_categories:['foh'],primary_role:'Banquet Server',secondary_roles:['Bartender','Food Runner']});
 assert.equal(professionalRoleUpdate(['foh'],['Executive Chef']),null);
 assert.equal(professionalRoleUpdate(['foh'],['Fake job title']),null);
 assert.equal(professionalRoleUpdate([],['Server']),null);
 assert.equal(professionalRoleUpdate(['foh'],[]),null);
 assert.deepEqual(professionalRoleUpdate(['foh','legacy'],['Legacy steward','Server'],['legacy'],['Legacy steward']),{talent_categories:['foh','legacy'],primary_role:'Legacy steward',secondary_roles:['Server']});
 const route=read('app/api/talent/me/route.ts');assert.match(route,/before.account_id!==owner.id/);assert.match(route,/professionalRoleUpdate\(body.talent_categories,body.roles/);assert.match(route,/roleEdit&&req.headers.get\('origin'\)/);
});
test('campaign links preselect hospitality and use bounded attribution only',()=>{
 for(const c of STAFFING_CAMPAIGNS){const u=new URL(staffingJoinLink(c.id),'https://www.takeachefhome.com');assert.equal(u.pathname,'/talent/join');assert.equal(u.searchParams.get('category'),'foh');assert.equal(staffingCampaign(u.searchParams.get('ref')),c.id);}
 assert.equal(staffingCampaign('arbitrary'),null);
 const join=read('app/talent/join/page.tsx');assert.match(join,/staffingCampaign\(q.get\('ref'\)\)/);assert.match(join,/source:'marketplace-studio-join',referral_source:campaign/);assert.match(read('app/api/talent/route.ts'),/short\?staffingCampaign\(body.referral_source\)/);
});
test('homepage links the actual staffing department, no false coming soon, all action links reuse existing native flows',()=>{
 const home=read('app/page.tsx');assert.match(home,/slug==='event-staffing'\?'\/event-staffing'/);assert.match(home,/slug==='kitchens'\|\|slug==='shop'/);
 const page=read('app/event-staffing/page.tsx');for(const path of ['/marketplace-requests?service=event-staffing','/providers?service=event-staffing','/talent/post','/talent/board','/talent/listing'])assert.ok(page.includes(path),path);
 assert.match(read('lib/chef-request-workspace.ts'),/CONNECTION_FEE_CENTS=500/);assert.match(read('lib/chef-request-workspace.ts'),/CONNECTIONS_PER_PURCHASE=4/);
});
