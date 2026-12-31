import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyTalentTurnstile } from '../lib/talent-turnstile.ts';
const hosts=['www.takeachefhome.com','takeachefhome.com'];
const valid={success:true,hostname:hosts[0],action:'talent_register'};
const stub=(data,status=200)=>async()=>new Response(JSON.stringify(data),{status});
test('valid token and matching hostname/action are accepted',async()=>{
  assert.equal(await verifyTalentTurnstile('token','test-secret',hosts,async(url,opts)=>{
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(opts.method,'POST');
    assert.equal(opts.body.get('response'),'token');
    return new Response(JSON.stringify(valid));
  }),'verified');
});
test('missing and oversized token are blocked without outbound requests',async()=>{
  const unexpected=async()=>{assert.fail('Should not call verification');};
  for(const token of [undefined,'','a'.repeat(2049),123])assert.equal(await verifyTalentTurnstile(token,'secret',hosts,unexpected),'invalid');
});
test('incorrect action, hostname, replay and failed challenge are blocked',async()=>{
  for(const result of [{...valid,action:'other'},{...valid,hostname:'evil.example'},{success:false,'error-codes':['timeout-or-duplicate']},{success:false}])assert.equal(await verifyTalentTurnstile('token','secret',hosts,stub(result)),'invalid');
});
test('missing secret, provider failure or network failure closes registration safely',async()=>{
  assert.equal(await verifyTalentTurnstile('token',undefined,hosts,stub(valid)),'unavailable');
  assert.equal(await verifyTalentTurnstile('token','secret',hosts,stub(valid,503)),'unavailable');
  assert.equal(await verifyTalentTurnstile('token','secret',hosts,stub({success:false,'error-codes':['invalid-input-secret']})),'unavailable');
  assert.equal(await verifyTalentTurnstile('token','secret',hosts,async()=>{throw new Error('timeout');}),'unavailable');
});

test('signup, recovery and Talent tokens cannot substitute for one another',async()=>{
 for(const action of ['account_signup','account_recovery','talent_register']){
  for(const actual of ['account_signup','account_recovery','talent_register']){
   assert.equal(await verifyTalentTurnstile('token','secret',hosts,stub({...valid,action:actual}),action),actual===action?'verified':'invalid');
  }
 }
});
