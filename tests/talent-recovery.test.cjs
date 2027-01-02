const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const exportsObject={};
vm.runInNewContext(ts.transpileModule(read('lib/talent-recovery.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:exportsObject});
const {normalizeRecoveryId,recoverableDraft}=exportsObject;
const id='TCH-ABC12345',email='test@example.invalid',draft={talent_id:id,email,account_id:null,source:'marketplace-studio-join',application_status:'PROFILE INCOMPLETE',verification_status:'SELF-REPORTED',updated_at:'2027-01-01T00:00:00Z',provider_status:null,prep_partner_status:null,marketplace_listing_status:null,headshot_url:null,resume_url:null,portfolio_urls:[],certification_document_urls:[]};
test('recover only matching verified email plus original Talent ID, in eligible short draft',()=>{
 assert.equal(normalizeRecoveryId(' tch-abc12345 '),id);assert.equal(normalizeRecoveryId('bad'),null);
 assert.equal(recoverableDraft(draft,email,id),true);
 assert.equal(recoverableDraft({...draft,source:'marketplace-free-join'},email,id),true);
 assert.equal(recoverableDraft(draft,'other@example.invalid',id),false);
 assert.equal(recoverableDraft(draft,email,'TCH-12345678'),false);
});
test('reject linked, reviewed, older-source, credential or listing records',()=>{
 for(const change of [{account_id:'owner'},{application_status:'REMOVED'},{application_status:'REVIEWING'},{application_status:'ACTIVE'},{source:'talent-site'},{source:'talent-passport'},{verification_status:'VERIFIED'},{headshot_url:'private'},{resume_url:'private'},{portfolio_urls:['x']},{certification_document_urls:['x']},{provider_status:'active'},{marketplace_listing_status:'published'}]){
  assert.equal(recoverableDraft({...draft,...change},email,id),false,JSON.stringify(change));
 }
});
test('recovery has origin, verified account, rate limit, duplicate rejection and conditional link safeguards',()=>{
 const api=read('app/api/talent/recover/route.ts');
 for(const re of [/req.headers.get\('origin'\)/,/verifiedNativeAccount\(\)/,/account_rate_limit/,/p_limit:5/,/candidates.data\?\.length===1/,/recoverableDraft\(profile,owner.email,requestedId\)/,/talentSafetyCodes\(profile\)/,/\.is\('account_id',null\)/,/\.eq\('updated_at'/,/\.eq\('source',String\(profile.source\)\)/])assert.match(api,re);
 assert.match(read('app/talent/activate/page.tsx'),/\/join\?return_to=%2Ftalent%2Factivate/);
 assert.match(read('app/talent/activate/page.tsx'),/<RecoverForm\/>/);
});

