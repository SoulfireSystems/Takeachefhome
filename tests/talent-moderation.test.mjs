import test from 'node:test';
import assert from 'node:assert/strict';
import {canModerateTalent,moderationStatus,PROTECTED_TALENT_ID} from '../lib/talent-moderation.ts';
import {membershipStatus} from '../lib/talent-approval.ts';
test('only non-founder non-owner targets are eligible',()=>{
 assert.equal(canModerateTalent({talent_id:PROTECTED_TALENT_ID,account_id:null},'owner'),false);
 assert.equal(canModerateTalent({talent_id:'TCH-OTHER',account_id:'owner'},'owner'),false);
 assert.equal(canModerateTalent({talent_id:'TCH-OTHER',account_id:null},'owner'),true);
});
test('remove and restore are reversible and never re-publish',()=>{
 assert.equal(moderationStatus('remove','PROFILE INCOMPLETE'),'REMOVED');
 assert.equal(moderationStatus('remove','ACTIVE'),'REMOVED');
 assert.equal(moderationStatus('restore','REMOVED'),'REVIEWING');
 assert.equal(moderationStatus('restore','ACTIVE'),null);
 assert.equal(moderationStatus('remove','BOOKED'),null);
 assert.equal(moderationStatus('remove','MATCHED'),null);
});
test('automatic activation cannot reactivate removed profiles',()=>{
 assert.equal(membershipStatus({application_status:'REMOVED'},true,false),'REMOVED');
});
