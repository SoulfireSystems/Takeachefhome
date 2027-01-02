const {test}=require('node:test'), assert=require('node:assert/strict');
const {visiblePublicRows}=require('../lib/provider-visibility.ts');
test('removed accounts and linked Passports cannot appear in public listings',()=>{
 const rows=[{id:'removed-account',account_id:'a',talent_profile_id:null},{id:'removed-passport',account_id:null,talent_profile_id:'t'},{id:'good',account_id:'b',talent_profile_id:'s'},{id:'legacy',account_id:null,talent_profile_id:null}];
 assert.deepEqual(visiblePublicRows(rows,[{id:'t',account_id:'a'},{id:'other',account_id:null}]),[{id:'good'},{id:'legacy'}]);
});
test('single direct-profile result is empty for a removed linked member',()=>{
 assert.deepEqual(visiblePublicRows([{id:'direct',account_id:'a',talent_profile_id:'t'}],[{id:'t',account_id:'a'}]),[]);
});
