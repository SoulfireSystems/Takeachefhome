const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {AVAILABILITY_CHOICES,TALENT_CATEGORIES}=require('../lib/talent-data.ts');
test('all availability selections fit the existing API array limit',()=>{
 assert.ok(AVAILABILITY_CHOICES.length<=15);
 assert.equal(new Set(AVAILABILITY_CHOICES).size,AVAILABILITY_CHOICES.length);
 for(const x of ['Full-time','Part-time','Weekends','Overnight','Flexible'])assert.ok(AVAILABILITY_CHOICES.includes(x));
 const roles=new Set(TALENT_CATEGORIES.flatMap(c=>c.roles));
 assert.ok(roles.size<=120);
});
test('short signup submits every selected role and availability; server stores main and additional roles',()=>{
 const join=fs.readFileSync('app/talent/join/page.tsx','utf8');
 assert.match(join,/talent_categories:categories,roles,city/);
 assert.match(join,/opportunity_types:f.getAll\('opportunity_types'\),availability,/);
 assert.match(join,/<TalentRolePicker categories=\{categories\} roles=\{roles\}/);
 assert.match(fs.readFileSync('components/talent-role-picker.tsx','utf8'),/checked=\{roles.includes\(r\)\}/);
 assert.match(join,/checked=\{availability.includes\(a\)\}/);
 assert.match(join,/All availability options/);
 const api=fs.readFileSync('app/api/talent/route.ts','utf8');
 assert.match(api,/primary_role: roles\[0\]/);
 assert.match(api,/secondary_roles: roles.slice\(1\)/);
 assert.match(api,/\n      availability,/);
});
test('rules are served natively and disclose customer-only four-professional limit, not active payments',async()=>{
 const routes=(await require('../next.config.js').rewrites()).beforeFiles;
 assert.ok(!routes.some(x=>x.source==='/rules'));
 const rules=fs.readFileSync('app/rules/page.tsx','utf8');
 assert.match(rules,/Clients pay \$5 USD to connect with up to four different service professionals/);
 assert.match(rules,/No automatic renewal|no automatic renewal/);
 assert.match(rules,/Professionals register, list and submit quotes free/);
 assert.match(rules,/not yet open/);
});

