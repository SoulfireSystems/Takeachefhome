const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('both registrations route to password/account setup once existing profile saves',()=>{
 assert.match(read('app/talent/join/page.tsx'),/Set my password and finish registration/);
 assert.match(read('app/talent/join/page.tsx'),/href="\/talent\/activate"/);
 assert.match(read('app/talent/passport/page.tsx'),/:'\/talent\/activate'/);
});
test('activation uses verified account plus existing signed device proof, never email alone',()=>{
 const api=read('app/api/talent/activate/route.ts');
 assert.match(api,/verifiedNativeAccount\(\)/);
 assert.match(api,/readTalentCookieProfileId\(\)/);
 assert.match(api,/String\(profile.email\).trim\(\).toLowerCase\(\)!==owner.email/);
 assert.match(api,/\.is\('account_id',null\)/);
 assert.match(api,/req.headers.get\('origin'\)/);
 assert.match(read('lib/native-account.ts'),/client.auth.getUser\(\)/);
 assert.match(read('lib/native-account.ts'),/email_confirmed_at/);
 assert.match(read('marketplace/migrations/20261226_unique_talent_account.sql'),/UNIQUE INDEX.*account_id.*WHERE account_id IS NOT NULL/);
});
test('linked Passport opens by verified account, old device cookie alone cannot reopen it',()=>{
 const s=read('lib/talent-session.ts');
 assert.match(s,/\.eq\('account_id',account.id\)/);
 assert.match(s,/if\(error\|\|!data\|\|data.account_id\)return null/);
});
