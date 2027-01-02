import test from 'node:test';
import assert from 'node:assert/strict';
import {requestFields,marketplaceRequestFields,MARKETPLACE_SERVICES,quoteBody,idOk,CONNECTION_FEE_CENTS,CONNECTIONS_PER_PURCHASE} from '../lib/chef-request-workspace.ts';
test('approved economics are fixed',()=>{assert.equal(CONNECTION_FEE_CENTS,500);assert.equal(CONNECTIONS_PER_PURCHASE,4)});
test('request title and details must have valid bounds',()=>{assert.deepEqual(requestFields({subject:' Dinner ',details:'  Dinner for 10, Raleigh.  '}),{subject:'Dinner',details:'Dinner for 10, Raleigh.'});assert.equal(requestFields({subject:'x',details:'short'}),null);assert.equal(requestFields({subject:'Dinner',details:'a'.repeat(5001)}),null)});
test('quotes require price and terms, with cents-safe conversion',()=>{assert.equal(quoteBody('850.5','Four-course dinner'),'QUOTE — USD 850.50\nFour-course dinner');for(const amount of ['0','-5','1e3','2.345','Infinity',''])assert.equal(quoteBody(amount,'Professional service'),null)});
test('malformed conversation identifiers are rejected',()=>{assert.equal(idOk('12345678-1234-1234-1234-123456789abc'),true);assert.equal(idOk('abc'),false);assert.equal(idOk(null),false)});

test('all marketplace service categories persist and unknown categories are rejected',()=>{const draft={subject:'Request',details:'A detailed service request'};for(const [category] of MARKETPLACE_SERVICES)assert.deepEqual(marketplaceRequestFields({...draft,category}),{...draft,category});assert.equal(marketplaceRequestFields({...draft,category:'invalid'}),null);assert.equal(marketplaceRequestFields({...draft,category:null}),null);assert.equal(marketplaceRequestFields(draft).category,'private-chef');});


test('every marketplace service belongs to exactly one clearly labeled group',async()=>{
 const {MARKETPLACE_SERVICE_GROUPS}=await import('../lib/chef-request-workspace.ts');
 const ids=MARKETPLACE_SERVICE_GROUPS.flatMap(g=>g.services);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual([...ids].sort(),MARKETPLACE_SERVICES.map(s=>s[0]).sort());
 assert.deepEqual(MARKETPLACE_SERVICE_GROUPS.find(g=>g.title==='Hospitality & event staffing').services,['event-staffing']);
});
test('department URLs retain the existing canonical category and unknown links do not default to chef',async()=>{
 const {normalizeMarketplaceService}=await import('../lib/chef-request-workspace.ts');
 for(const [id] of MARKETPLACE_SERVICES)assert.equal(normalizeMarketplaceService(id),id);
 assert.equal(normalizeMarketplaceService('Hospitality Event Services'),'event-staffing');
 assert.equal(normalizeMarketplaceService('Cooking Classes'),'class');
 assert.equal(normalizeMarketplaceService('unknown'),'');
 assert.equal(normalizeMarketplaceService('constructor'),'');
});
test('staffing briefs preserve valid role selections and reject arbitrary or mismatched roles',async()=>{
 const {STAFFING_ROLE_OPTIONS}=await import('../lib/chef-request-workspace.ts');
 assert.equal(new Set(STAFFING_ROLE_OPTIONS).size,STAFFING_ROLE_OPTIONS.length);
 const draft={subject:'Wedding crew',details:'Five-hour reception',category:'event-staffing'};
 assert.deepEqual(marketplaceRequestFields({...draft,staff_roles:['Banquet Server','Bartender','Bartender']}),{...draft,details:draft.details+'\nRequested staff roles: Banquet Server, Bartender'});
 assert.deepEqual(marketplaceRequestFields({...draft,staff_roles:[]}),draft);
 assert.equal(marketplaceRequestFields({...draft,staff_roles:['Not a role']}),null);
 assert.equal(marketplaceRequestFields({...draft,category:'private-chef',staff_roles:['Bartender']}),null);
 assert.equal(marketplaceRequestFields({...draft,details:'a'.repeat(5000),staff_roles:['Bartender']}),null);
});

test('classes are suggested for teachers including legacy culinary instructors, never silently published',async()=>{
 const {suggestedMarketplaceServices}=await import('../lib/chef-request-workspace.ts');
 assert.deepEqual(suggestedMarketplaceServices(['education'],['Cooking Instructor']),['class']);
 assert.deepEqual(suggestedMarketplaceServices(['support'],['Culinary Instructor']),['class']);
 assert.deepEqual(suggestedMarketplaceServices(['education','foh'],['Culinary Instructor','Banquet Server']),['class','event-staffing']);
 assert.deepEqual(suggestedMarketplaceServices(['kitchen'],['Line Cook']),[]);
 assert.deepEqual(suggestedMarketplaceServices(['food-businesses'],['Food Truck','Meal Prep Company']),['meal-prep','food-truck']);
 const fs=await import('node:fs');const listing=fs.readFileSync('app/talent/listing/page.tsx','utf8');
 assert.match(listing,/Use suggested services/);
 assert.match(listing,/confirm_public:consent/);
 assert.match(listing,/services:v.listing.services\|\|\[\]/);
 assert.match(listing,/!desk.listing&&!!desk.suggestedServices/);
});
test('class department connects teachers, customers and directory to native marketplace paths',async()=>{
 const fs=await import('node:fs');const html=fs.readFileSync('public/exchange/classes/index.html','utf8');
 assert.match(html,/href="\/talent\/join\?category=education"/);
 assert.match(html,/href="\/providers\?service=class">Browse instructors/);
 assert.match(html,/href="\/marketplace-requests\?service=class"/);
 assert.doesNotMatch(html,/href="\/my-request"|href="\/classes">Browse instructors/);
});
