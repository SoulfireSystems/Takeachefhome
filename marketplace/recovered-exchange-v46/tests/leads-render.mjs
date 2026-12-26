import {readFileSync,existsSync} from 'node:fs';import {resolve,dirname}from'node:path';import {createRequire}from'node:module';import vm from'node:vm';import ts from'typescript';import React from'react';import {renderToString}from'react-dom/server';import assert from'node:assert/strict';
const require=createRequire(import.meta.url),cache=new Map();function load(path){let file=resolve(path);if(!existsSync(file))file=['.tsx','.ts','.js'].map(e=>file+e).find(existsSync);if(!file)throw Error(path);if(cache.has(file))return cache.get(file).exports;const module={exports:{}};cache.set(file,module);const local=name=>name.startsWith('.')?load(resolve(dirname(file),name)):require(name);vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{exports:module.exports,module,require:local,console,URL,URLSearchParams,setTimeout,clearTimeout},{filename:file});return module.exports;}
const {default:Exchange}=load('app/exchange.tsx');const render=path=>renderToString(React.createElement(Exchange,{initialPath:path,preview:true,gateway:()=>{throw Error('Network unavailable during render');}}));
for(const p of ['/','/exchange','/start','/customer-intake','/my-request','/lead-desk','/directory','/providers','/private-chefs','/catering','/brunch','/classes','/request','/list-services','/prep-your-shift','/prep-your-shift/order','/prep-your-shift/partner','/talent','/customer-dashboard','/provider-dashboard','/admin','/privacy','/terms','/states','/international']){const html=render(p);assert.ok(html.length>400,p);assert.ok(!html.includes('THIS MARKETPLACE PAGE IS NOT AVAILABLE'),p);}
const h=render('/start');for(const group of load('app/exchange.tsx').serviceGroups)assert.ok(h.includes(group.name.replaceAll('&','&amp;')),group.name);for(const copy of ['HOW TO SEND','YOUR REQUEST.','Sign in to TakeaChefHome','Staff + event crew','Classes + workshops','GOOD FOOD.','START MY REQUEST','JOIN THE TALENT POOL','PREP YOUR SHIFT','quote','payment','St. Martin / Sint Maarten'])assert.ok(h.includes(copy),copy);
for(const match of h.matchAll(/<select[^>]*>([\s\S]*?)<\/select>/g))assert.ok((match[1].match(/<option/g)||[]).length<=13,'Oversized service dropdown');
assert.ok(render('/').includes('/start'));assert.ok(render('/exchange').includes('Choose a category.'));assert.ok(render('/lead-desk').includes('MY ACCOUNT'));assert.ok(!render('/lead-desk').includes('guest@test.invalid'));
console.log('PASS: 25 entry routes render, lead capture content, separate product entrances, compact service menus, private desk empty state and preserved exchange. Desktop/mobile visual QA remains unverified.');
const {default:IntakeMarketplace}=load('app/intake-marketplace.tsx');const held=renderToString(React.createElement(IntakeMarketplace,{record:{stage:'Needs Details',accountOwned:true,data:{service:'Private Chef',city:'Raleigh',state:'NC',country:'United States',guests:8,details:'A family dinner'},marketplace:{status:'PENDING REVIEW',responses:[]},activity:[{kind:'Request update',created:'2030-01-01',data:{text:'Please reply with your service dates.'}}]},privateLink:'',onAction:async()=>false,busy:false}));for(const copy of ['YOUR REQUEST IS PAUSED','Please reply with your service dates.','Add the requested details','SAVE MY REPLY'])assert.ok(held.includes(copy));assert.ok(!held.includes('YOUR REQUEST HAS BEEN SENT'));console.log('PASS: held client request shows the actual paused status, requested correction and sender reply form.');

assert.ok(held.includes('Cancel this request'));

const {AccountInquiry}=load('app/account-hub.tsx');
const inquiry={customer:true,requestUrl:'/my-request?id=test-request',inquiry:{city:'Raleigh',state:'NC',date:'2035-12-01',guests:6,description:'Brunch <script>private</script>'},response:{status:'QUOTED',amount:900,note:'Food, setup and cleanup.'}};
let inquiryHTML=renderToString(React.createElement(AccountInquiry,{thread:inquiry}));
for(const text of ['Provider quote','$900.00','Food, setup and cleanup.','View request + provider replies','/my-request?id=test-request','A quote does not reserve the date'])assert.ok(inquiryHTML.includes(text),text);
assert.ok(!inquiryHTML.includes('<script>'));assert.ok(inquiryHTML.includes('&lt;script&gt;'));
inquiryHTML=renderToString(React.createElement(AccountInquiry,{thread:{...inquiry,customer:false,requestUrl:'/provider-dashboard',response:{status:'NEW',amount:null,note:''}}}));
assert.ok(inquiryHTML.includes('New inquiry'));assert.ok(inquiryHTML.includes('Manage inquiry + quote'));assert.ok(!inquiryHTML.includes('$0.00'));
console.log('PASS: customer/provider inbox inquiry and quote summaries render with escaped private text, the actual amount, correct return links and accurate booking/payment copy.');

assert.equal((render('/').match(/href="\/account\?section=messages"/g)||[]).length,1,'One homepage Messages entrance opens the account inbox without a duplicate');

// One category board, with one destination per category; specialties stay in the directory.
const {marketplaceCategories}=load('app/directory-home.tsx');
assert.equal(marketplaceCategories.length,10);
assert.equal(new Set(marketplaceCategories.map(c=>c.href)).size,10);
assert.deepEqual(Array.from(marketplaceCategories,c=>new URL(c.href).pathname),["private-chefs","catering","meal-prep","food-trucks","experiences","classes","jobs","prep-your-shift","kitchens","shop"].map(s=>`/exchange/${s}/index.html`));
assert.ok(marketplaceCategories.every(c=>new URL(c.href).origin==="https://www.takeachefhome.com"));
for(const category of marketplaceCategories){const label=category.name.replaceAll('&','&amp;');assert.equal((render('/').match(new RegExp('<h2>'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</h2>','g'))||[]).length,1,category.name);}
for(const removed of ['START WITH YOUR PLAN','MEET YOUR NEXT CULINARY PARTNER','dh-categories','dh-crew-grid'])assert.ok(!render('/').includes(removed),'Repeated promotional/category section: '+removed);
assert.ok(render('/').includes('/directory'));assert.ok(render('/').includes('COMING SOON'));
console.log('PASS: one ten-category homepage grid, unique category titles/destinations, retained complete directory and honest unavailable-resource labels.');
