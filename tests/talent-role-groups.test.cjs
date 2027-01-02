const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {TALENT_CATEGORIES,TALENT_ROLE_GROUPS,selectedRoleSections,retainRolesForCategories,chooseMainProfessionalRole,professionalRoleUpdate}=require('../lib/talent-data.ts');
test('all persisted categories and roles are covered exactly once within each professional lane',()=>{
 assert.deepEqual(Object.keys(TALENT_ROLE_GROUPS).sort(),TALENT_CATEGORIES.map(c=>c.id).sort());
 for(const c of TALENT_CATEGORIES){const grouped=TALENT_ROLE_GROUPS[c.id].flatMap(g=>g.roles);assert.equal(new Set(grouped).size,grouped.length,c.id);assert.deepEqual([...grouped].sort(),[...c.roles].sort(),c.id);}
});
test('selected categories show separate specialty groups; shared roles are displayed only once',()=>{
 const sections=selectedRoleSections(['foh','catering-events','kitchen']);assert.deepEqual(sections.map(s=>s.id),['foh','catering-events','kitchen']);
 const foh=sections[0];assert.ok(foh.groups.find(g=>g.title==='Servers & dining room').roles.includes('Server'));assert.ok(foh.groups.find(g=>g.title==='Bar, beverage & coffee').roles.includes('Bartender'));
 const roles=sections.flatMap(s=>s.groups.flatMap(g=>g.roles));assert.equal(new Set(roles).size,roles.length);
 assert.ok(!selectedRoleSections(['foh']).flatMap(s=>s.groups.flatMap(g=>g.roles)).includes('Executive Chef'));
 assert.deepEqual(new Set(roles),new Set(TALENT_CATEGORIES.filter(c=>['foh','catering-events','kitchen'].includes(c.id)).flatMap(c=>c.roles)));
});
test('main role preference and additional roles preserve original database contract',()=>{
 const roles=chooseMainProfessionalRole(['Server','Bartender','Executive Chef'],'Bartender');assert.deepEqual(roles,['Bartender','Server','Executive Chef']);
 assert.deepEqual(professionalRoleUpdate(['foh','kitchen'],roles),{talent_categories:['foh','kitchen'],primary_role:'Bartender',secondary_roles:['Server','Executive Chef']});
 assert.deepEqual(chooseMainProfessionalRole(roles,'Unknown'),roles);
});
test('deselecting a category retains shared roles and existing legacy roles; never forces one lane',()=>{
 assert.deepEqual(retainRolesForCategories(['catering-events'],['Server','Bartender','Executive Chef']),['Server','Bartender']);
 assert.deepEqual(retainRolesForCategories(['foh'],['Server','Legacy Steward'],true),['Server','Legacy Steward']);
 assert.deepEqual(retainRolesForCategories(['foh'],['Server','Legacy Steward']),['Server']);
});
test('all three forms use the same grouped picker and preserve API payload keys',()=>{
 const read=p=>fs.readFileSync(p,'utf8');for(const p of ['app/talent/join/page.tsx','app/talent/home/page.tsx','app/talent/passport/page.tsx'])assert.match(read(p),/<TalentRolePicker /,p);
 assert.match(read('app/talent/join/page.tsx'),/talent_categories:categories,roles,city/);
 assert.match(read('app/talent/home/page.tsx'),/talent_categories:roleCategories,roles:selectedRoles/);
 assert.match(read('components/talent-role-picker.tsx'),/Main professional role/);
 assert.match(read('components/talent-role-picker.tsx'),/<details/);
});


test('choosing and switching a main category preserves supporting categories and all selected roles',()=>{
 const {chooseMainTalentCategory,talentCategoryLabel}=require('../lib/talent-data.ts');
 assert.deepEqual(chooseMainTalentCategory([], 'foh'),['foh']);
 const moved=chooseMainTalentCategory(['foh','kitchen','specialty'],'kitchen');
 assert.deepEqual(moved,['kitchen','foh','specialty']);
 const roles=['Banquet Server','Executive Chef','Pitmaster'];
 assert.deepEqual(professionalRoleUpdate(moved,roles),{talent_categories:moved,primary_role:'Banquet Server',secondary_roles:['Executive Chef','Pitmaster']});
 assert.deepEqual(chooseMainTalentCategory(moved,'catering-events'),['catering-events','kitchen','foh','specialty']);
 assert.deepEqual(chooseMainTalentCategory(moved,'bad-category'),moved);
 assert.deepEqual(chooseMainTalentCategory(['foh','legacy'],'legacy'),['legacy','foh']);
 assert.equal(talentCategoryLabel('foh'),'Front of House + Hospitality');
});
test('main category selector is shared across signup, Passport and profile editing, with optional supporting groups',()=>{
 const picker=fs.readFileSync('components/talent-role-picker.tsx','utf8');
 assert.match(picker,/Main work category<select/);assert.match(picker,/Supporting categories \(optional\)/);
 assert.match(picker,/onChange\(chooseMainTalentCategory\(categories,id\),roles\)/);
 const home=fs.readFileSync('app/talent/home/page.tsx','utf8');assert.match(home,/talentCategoryLabel\(profile.talent_categories\[0\]\)/);
});

test('education is a standalone lane with grouped roles and backwards-compatible instructors',()=>{
 const category=TALENT_CATEGORIES.find(c=>c.id==='education');assert.equal(category.title,'Culinary Education & Training');
 for(const role of ['Culinary Instructor','Cooking Instructor','Culinary Educator','Baking & Pastry Instructor','Culinary Workshop Facilitator','Professional Kitchen Trainer','Food Safety Instructor','Online Cooking Instructor'])assert.ok(category.roles.includes(role));
 assert.deepEqual(professionalRoleUpdate(['education'],['Cooking Instructor','Food Safety Instructor']),{talent_categories:['education'],primary_role:'Cooking Instructor',secondary_roles:['Food Safety Instructor']});
 assert.ok(professionalRoleUpdate(['support'],['Culinary Instructor']));
 const roles=selectedRoleSections(['education','support']).flatMap(s=>s.groups.flatMap(g=>g.roles));assert.equal(roles.filter(r=>r==='Culinary Instructor').length,1);
 assert.deepEqual(retainRolesForCategories(['education'],['Culinary Instructor']),['Culinary Instructor']);
});
test('direct join links preselect any valid category including education',()=>{
 const join=fs.readFileSync('app/talent/join/page.tsx','utf8');
 assert.match(join,/TALENT_CATEGORIES.find\(c=>c.id===requested\)/);
});
