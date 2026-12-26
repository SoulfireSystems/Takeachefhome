const {test}=require('node:test'),assert=require('node:assert/strict');
const {membershipStatus}=require('../lib/talent-approval.ts');
const p={application_status:'READY FOR REVIEW',first_name:'Test',last_name:'Chef',phone:'5550100',city:'Raleigh',state:'NC',zip:'27601',primary_role:'Chef',talent_categories:['Chef'],opportunity_types:['Private Clients'],availability:['Weekends'],communications_consent:true};
test('verified complete basic membership activates even without optional credentials',()=>assert.equal(membershipStatus(p,true,false),'ACTIVE'));
test('unverified registration cannot become active',()=>assert.equal(membershipStatus({...p,application_status:'AVAILABLE NOW'},false,false),'READY FOR REVIEW'));
test('missing required details stays incomplete',()=>assert.equal(membershipStatus({...p,availability:[]},true,false),'PROFILE INCOMPLETE'));
test('duplicate and suspicious names are held',()=>{assert.equal(membershipStatus(p,true,true),'REVIEWING');assert.equal(membershipStatus({...p,first_name:'https://example.invalid'},true,false),'REVIEWING')});
test('operator holds are never overridden',()=>{for(const status of ['REVIEWING','PAUSED','REJECTED','INACTIVE','MATCHED','BOOKED'])assert.equal(membershipStatus({...p,application_status:status},true,false),status)});
