const {test}=require('node:test'),assert=require('node:assert/strict');
const {membershipStatus,talentSafetyCodes,validTalentEmail}=require('../lib/talent-approval.ts');
const p={application_status:'READY FOR REVIEW',first_name:'Test',last_name:'Chef',phone:'5550100',city:'Raleigh',state:'NC',zip:'27601',primary_role:'Chef',talent_categories:['Chef'],opportunity_types:['Private Clients'],availability:['Weekends'],communications_consent:true};
test('verified complete basic membership activates even without optional credentials',()=>assert.equal(membershipStatus(p,true,false),'ACTIVE'));
test('unverified registration cannot become active',()=>assert.equal(membershipStatus({...p,application_status:'AVAILABLE NOW'},false,false),'READY FOR REVIEW'));
test('missing required details stays incomplete',()=>assert.equal(membershipStatus({...p,availability:[]},true,false),'PROFILE INCOMPLETE'));
test('duplicate and suspicious names are held',()=>{assert.equal(membershipStatus(p,true,true),'REVIEWING');assert.equal(membershipStatus({...p,first_name:'https://example.invalid'},true,false),'REVIEWING')});
test('operator holds are never overridden',()=>{for(const status of ['REVIEWING','PAUSED','REJECTED','INACTIVE','MATCHED','BOOKED'])assert.equal(membershipStatus({...p,application_status:status},true,false),status)});

test('automatic safety rules reject objective phishing and unsafe content, not ordinary names or jobs',()=>{
 assert.deepEqual(talentSafetyCodes({...p,first_name:'Nguyễn',last_name:'O’Connor',bio:'I prepare family dinners and have a portfolio at https://example.com'}),[]);
 assert.deepEqual(talentSafetyCodes({...p,bio:'I teach culinary safety and password management.'}),[]);
 assert(talentSafetyCodes({...p,bio:'Send your verification details and password'}).includes('CREDENTIAL_REQUEST'));
 assert(talentSafetyCodes({...p,bio:'Pay with gift cards'}).includes('UNUSUAL_PAYMENT'));
 assert(talentSafetyCodes({...p,bio:'Overpayment, please refund'}).includes('OVERPAYMENT'));
 assert(talentSafetyCodes({...p,bio:'<script>hello</script>'}).includes('UNSAFE_CONTENT'));
 assert(talentSafetyCodes({...p,bio:'http://example.com'}).includes('UNSAFE_LINK'));
 assert(talentSafetyCodes({...p,professional_name:'www.example.com'}).includes('NAME_CONTAINS_LINK_OR_MARKUP'));
 assert(talentSafetyCodes({...p,bio:'Ｓｅｎｄ your one-time code'}).includes('CREDENTIAL_REQUEST'));
});
test('phishing and duplicates never auto activate, ordinary incomplete profile is not suspicious',()=>{
 assert.equal(membershipStatus({...p,bio:'Send your password'},true,false),'REVIEWING');
 assert.equal(membershipStatus({...p,availability:[],bio:''},true,false),'PROFILE INCOMPLETE');
 assert.equal(membershipStatus({...p,application_status:'REVIEWING',bio:''},true,false),'REVIEWING');
 assert.equal(membershipStatus({...p,application_status:'REMOVED'},true,false),'REMOVED');
 assert.equal(validTalentEmail('not-an-email'),false);
 assert.equal(validTalentEmail('a@example.com'),true);
});

test('ordinary multi-category requests, conversations and quotes remain allowed',()=>{
 for(const bio of ['Wedding reception catering for 100 guests in Raleigh. Budget $5,000.','Need two bartenders and a banquet captain on Saturday.','Quote: $1200 plus travel. 35% deposit, balance on service day.','Please confirm dietary requirements and menu. Portfolio: https://example.com'])assert.deepEqual(talentSafetyCodes({bio}),[]);
});
