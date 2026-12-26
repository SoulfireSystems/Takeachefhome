import {readFileSync,writeFileSync} from 'node:fs';
import React from 'react';import {renderToString}from'react-dom/server';
import {existsSync} from 'node:fs';import {resolve,dirname} from 'node:path';import {createRequire} from 'node:module';import vm from 'node:vm';import ts from 'typescript';
const require=createRequire(import.meta.url),cache=new Map();
function load(path){let file=resolve(path);if(!existsSync(file))file=['.tsx','.ts','.js'].map(e=>file+e).find(existsSync);if(!file)throw Error(path);if(cache.has(file))return cache.get(file).exports;const module={exports:{}};cache.set(file,module);const local=name=>name.startsWith('.')?load(resolve(dirname(file),name)):require(name);vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{exports:module.exports,module,require:local,console,URL,URLSearchParams,setTimeout,clearTimeout,fetch:()=>{throw Error('Network disabled during render');}});return module.exports;}
const {default:Exchange,specialtyGroups,trendSpecialties,serviceGroups}=load('app/exchange.tsx');
const paths=['/','/directory','/classes','/providers','/private-chefs','/catering','/brunch','/weddings','/corporate','/meal-prep','/providers/missing','/request','/list-services','/post-a-need','/prep-your-shift','/prep-your-shift/order','/prep-your-shift/partner','/prep-your-shift/capacity','/prep-your-shift/orders','/prep-your-shift/specs','/prep-your-shift/desk','/talent','/jobs','/find-crew','/customer-dashboard','/provider-dashboard','/account','/admin','/rules','/privacy','/terms','/how-it-works','/city/raleigh','/service/seafood'];
for(const path of paths){const html=renderToString(React.createElement(Exchange,{initialPath:path,preview:true,gateway:()=>{throw Error('No network during render')}}));if(html.length<300)throw Error('Empty route '+path);if(path==='/customer-dashboard'&&html.includes('SHORTLIST'))throw Error('Provider employment controls leaked into customer desk');if(path==='/prep-your-shift'&&html.includes('Find prep workers'))throw Error('Staffing copy in outsourced prep');}
const render=path=>renderToString(React.createElement(Exchange,{initialPath:path,preview:true}));
for(const [path,label] of [['/private-chefs','PRIVATE CHEF'],['/catering','CATERING'],['/city/raleigh-nc','RALEIGH, NC'],['/classes','MAKE SOMETHING.'],['/find-crew','OPPORTUNITY BUILDER'],['/talent?view=passport','WORKER PASSPORT']]){if(!render(path).includes(label))throw Error('Wrong direct-entry destination: '+path);}
const classes=render('/classes');
for(const category of specialtyGroups.at(-1).items){const route='/service/'+category.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(!classes.includes(route))throw Error('Missing class doorway '+category);}
const need=render('/post-a-need');if(!need.includes('I WANT TO TAKE A CLASS')||!need.includes('I WANT TO TEACH A CLASS'))throw Error('Learning routes missing from universal need router');
for(const category of [...specialtyGroups.flatMap(g=>g.items),...trendSpecialties]){const route='/service/'+category.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');const html=render(route);if(!html.includes(category.toUpperCase().replaceAll('&','&amp;')))throw Error('Category did not initialize on direct entry '+category);}
console.log('PASS: 34 core routes, 63 specialty deep links, class directory and six direct-entry destinations. Customer controls stay separate. No browser QA performed.');

const {default:Locations,states,listedPlaces,matchesState}=load('app/locations.tsx');
if(states.length!==51||new Set(states.map(s=>s.code)).size!==51)throw Error('State directory incomplete');
for(const s of states){if(!render('/states').includes('/state/'+s.slug))throw Error('State link missing '+s.name);if(!render('/state/'+s.slug).includes(s.name.toUpperCase()))throw Error('State route missing '+s.name);}
for(const route of ['/states','/cities']){const html=render(route);for(const retired of ['INTERNATIONAL DESTINATIONS','BEACH HOUSE?'])if(html.includes(retired))throw Error('Retired destination promoted on '+route);}
const fixtures=[{city:'Test City',state:'Georgia',status:'PUBLISHED'},{city:'Pending City',state:'GA',status:'PENDING REVIEW'},{city:'Test City',state:'GA',status:'PUBLISHED'},{city:'International City',state:'GA',country:'Aruba',status:'PUBLISHED'}];
const markets=listedPlaces(fixtures);if(markets.length!==1||markets[0].state!=='GA')throw Error('City discovery must use approved domestic records and deduplicate');
if(!matchesState(fixtures[0],'GA')||matchesState(fixtures[3],'GA')||matchesState({state:'NC'},'GA'))throw Error('State filter isolation failed');
const empty=renderToString(React.createElement(Locations,{go:()=>{},compact:true}));if(empty.includes('/city/'))throw Error('Empty marketplace promotes preset cities');
const populated=renderToString(React.createElement(Locations,{go:()=>{},providers:fixtures}));if(!populated.includes('Test City')||populated.includes('Pending City')||populated.includes('International City'))throw Error('Unapproved city leaked');
console.log('PASS: 50 states + DC, state deep links, retired destination removal, state filtering and approved-provider city discovery. Test records stayed in memory.');

const {internationalDestinations,matchesDestination}=load('app/international-data.tsx');
if(internationalDestinations.length!==8)throw Error('Exactly eight international destinations required');
for(const d of internationalDestinations){const route='/destination/'+d.slug;for(const page of ['/','/international'])if(!render(page).includes(route))throw Error('Missing destination doorway '+d.name);if(!render(route).includes(d.name.toUpperCase().replaceAll('&','&amp;')))throw Error('Wrong destination detail '+d.name);}
const international=render('/international');if(!international.includes('Luxury villas • Yacht stays • Celebration trips • Chef residencies')||!international.includes('OTHER INTERNATIONAL DESTINATION')||!international.includes('Going somewhere else? Bring a culinary partner with you.'))throw Error('Requested card copy missing');
if(!matchesDestination({country:'Sint Maarten'},'st-martin-sint-maarten')||!matchesDestination({country:'Saint Martin'},'st-martin-sint-maarten'))throw Error('Island halves must both match');
if(matchesDestination({country:'Mexico',city:'Mexico City'},'los-cabos-mexico')||!matchesDestination({country:'Mexico',city:'Cabo San Lucas'},'los-cabos-mexico'))throw Error('Regional destination overmatched country');
if(matchesDestination({country:'United States',travel:true,areas:'United States'},'aruba'))throw Error('Generic travel cannot imply international service');
console.log('PASS: exactly eight international cards, detail routes, wildcard copy, regional matching and both sides of St. Martin / Sint Maarten.');

const {stateCities}=load('app/state-cities.tsx');
const {placeSlug,resolvePlace}=load('app/locations.tsx');
let cityCount=0;for(const s of states.filter(s=>s.code!=='DC')){if(stateCities[s.code]?.length!==4)throw Error('Four city shortcuts required for '+s.name);const statePage=render('/state/'+s.slug);for(const city of stateCities[s.code]){const citySlug=placeSlug(city)+'-'+s.code.toLowerCase(),route='/city/'+citySlug;if(!render('/states').includes(route)||!statePage.includes(route))throw Error('City shortcut missing '+route);if(resolvePlace(citySlug)?.city!==city)throw Error('City punctuation not retained '+city);if(!render(route).includes(city.toUpperCase().replaceAll('&','&amp;')))throw Error('Wrong city deep link '+route);cityCount++;}}
if(cityCount!==200)throw Error('Expected 200 state city shortcuts');
const allServices=serviceGroups.flatMap(g=>g.items);if(allServices.length!==84||new Set(allServices).size!==84||serviceGroups.some(g=>g.items.length>12))throw Error('Service groups must preserve all services in short menus');
for(const path of ['/','/providers','/request']){const html=render(path);for(const match of html.matchAll(/<select[^>]*>([\s\S]*?)<\/select>/g)){if((match[1].match(/<option/g)||[]).length>13&&allServices.some(s=>match[1].includes(s.replaceAll('&','&amp;'))))throw Error('Oversized service menu on '+path);}}
const homepage=render('/');if(!homepage.includes('Talent Passport')||!homepage.includes('/talent/home')||!homepage.includes('/talent/board'))throw Error('Talent onboarding doorway missing');
console.log('PASS: 200 city shortcuts, city punctuation + state isolation, 84 services across short category menus, and direct Worker Passport navigation.');
