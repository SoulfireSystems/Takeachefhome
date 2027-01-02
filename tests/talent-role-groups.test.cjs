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
