(() => {
"use strict";
const c=JSON.parse(document.querySelector('#department-data').textContent),cfg=c.dynamic;
const canonical='https://www.takeachefhome.com', base=c.standalone?canonical:'';
const cut=(v,n=200)=>String(v??'').slice(0,n);
const norm=v=>String(v??'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(v);
const make=(tag,text='',cls='')=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el};
const route=v=>v.startsWith('/')?base+v:v;
const safeNative=l=>typeof l==='string'&&(/^\/providers\/[A-Za-z0-9_-]{1,100}$/.test(l)||l==='/prep-your-shift/capacity'||l==='/talent/board'||/^\/talent\?view=detail&shift=[A-Za-z0-9_-]{1,100}$/.test(l));
function matches(listing,filters){
 const terms=(val,haystack)=>norm(val).split(' ').filter(Boolean).every(w=>norm(haystack).includes(w));
 if(!terms(filters.query,[listing.title,listing.specialty,listing.description,...(listing.tags||[])].join(' ')))return false;
 if(!terms(filters.location,[listing.city,listing.state,listing.country,listing.location,listing.areas].join(' ')))return false;
 if(filters.category&&!(listing.tags||[]).includes(filters.category))return false;
 if(filters.pay&&!(listing.payType==='hourly'&&listing.rate>=Number(filters.pay)))return false;
 if(filters.date&&(!listing.date||listing.date!==filters.date))return false;
 return true;
}
function getVariant(i){return cfg.variants[Math.max(0,Math.min(cfg.variants.length-1,Number(i)||0))]}
function planVariant(i){const v=getVariant(i);return {label:v[0],target:v[1],advice:v[2],needs:v[3]};}
function makeLink(url,label,cls='button light'){const a=make('a',label,cls);a.href=route(url);return a}
const guide=document.querySelector('#guided-choice');
if(guide){
 const select=guide.querySelector('[data-variant]'),output=guide.querySelector('[data-advice]'),check=guide.querySelector('[data-needs]'),action=guide.querySelector('[data-action]');
 const update=()=>{
  const v=planVariant(select.value);output.textContent=v.advice;
  check.replaceChildren(...v.needs.map(x=>make('li',x)));
  action.textContent=c.foodPlanning&&c.slug!=='start'?'Plan '+v.label:v.target==='planner.html'?'Open the planner':'Continue to '+v.label;
  action.href=c.foodPlanning&&c.slug!=='start'?'planner.html?format='+encodeURIComponent(select.value):route(v.target);
 };
 select.addEventListener('change',update);update();

}
const guideSearch=document.querySelector('#guide-search');
if(guideSearch){const blocks=[...document.querySelectorAll('[data-guide-item]')],counter=document.querySelector('#guide-results');
 const update=()=>{let n=0;const q=norm(guideSearch.value);for(const b of blocks){const found=!q||norm(b.textContent).includes(q);b.hidden=!found;if(found)n++}counter.textContent=n===0?'No matching questions. Try another word.':n+' matching answers.'};
 guideSearch.addEventListener('input',update);update();
}
const selection=document.querySelector('#planner-variant');
if(selection){const format=new URLSearchParams(location.search).get('format');if(format!==null&&[...selection.options].some(o=>o.value===format)){selection.value=format;selection.dispatchEvent(new Event('change'));}const advice=document.querySelector('#planner-advice');const update=()=>{const v=planVariant(selection.value);advice.textContent=v.advice;};selection.addEventListener('change',update);update()}
const feed=document.querySelector('#live-directory');
if(!feed)return;
const form=feed.querySelector('form'),status=feed.querySelector('[role=status]'),results=feed.querySelector('#directory-results'),refresh=feed.querySelector('#refresh-feed'),category=form.elements.category,loadMore=feed.querySelector('#load-more');
let listings=[],state='loading',limit=9,request=0;
function visible(){
 const filters=Object.fromEntries(new FormData(form));return listings.filter(l=>matches(l,filters));
}
function card(l){
 const el=make('article','','listing-card');
 const top=make('div','','listing-top');
 if(l.imageUrl&&/^\/brand\/[A-Za-z0-9_.-]+$/.test(l.imageUrl)){const pic=document.createElement('img');pic.src=base+l.imageUrl;pic.alt=cut(l.title,100);pic.loading='lazy';pic.onerror=()=>pic.remove();top.append(pic);}
 else if(l.photo&&/^[A-Za-z0-9_-]{1,100}$/.test(l.photo)){
  const pic=document.createElement('img');pic.src=base+'/api/files?id='+encodeURIComponent(l.photo);pic.alt=cut(l.title,100);pic.loading='lazy';pic.onerror=()=>pic.remove();top.append(pic);
 }
 const title=make('div');title.append(make('p',l.kind==='shift'?'Open shift':l.kind==='partner'?'Published prep partner':'Published service profile','listing-kind'),make('h3',cut(l.title,180)),make('p',l.location||'Service area not specified','fine'));top.append(title);el.append(top);
 if(l.kind==='shift')el.append(make('p',(l.rate!=null?money(l.rate)+(l.rateMax!=null&&l.rateMax!==l.rate?' – '+money(l.rateMax):'')+' / '+(l.payType||'posted rate'):'Pay details in listing')+' · '+l.spots+' '+(l.spots===1?'position':'positions'),'listing-rate'),make('p',l.date+(l.hours?' · '+l.hours+' paid hours (posted)':''),'fine'));
 if(l.description&&l.kind!=='shift')el.append(make('p',cut(l.description,240),'listing-desc'));
 if(l.specialty)el.append(make('p',cut(l.specialty,180),'fine'));
 const tags=make('div','','tags');[...(l.tags||[]),...(l.methods||[])].slice(0,5).forEach(t=>tags.append(make('span',cut(t,70))));el.append(tags);
 if(safeNative(l.url))el.append(makeLink(l.url,l.kind==='shift'?'View opening & apply':l.kind==='partner'?'Open partner directory':'View profile','button light'));
 return el;
}
function render(){
 if(state!=='ready')return;
 const filtered=visible();results.replaceChildren();
 status.textContent=filtered.length+' '+(cfg.feed==='shifts'?'open role'+(filtered.length===1?'':'s'):'published listing'+(filtered.length===1?'':'s'))+(filtered.length!==listings.length?' matching your filters':'');
 if(!filtered.length){const empty=make('div','','directory-empty');empty.append(make('h3',listings.length?'No matches for this search':'No published listings yet'),make('p',cfg.empty));const next=makeLink(c.foodPlanning?'planner.html':c.slug==='jobs'?'/talent/passport':c.slug==='prep-your-shift'?'planner.html':'/list-services',c.foodPlanning?'Build a service plan':c.slug==='jobs'?'Create Talent Passport':c.slug==='prep-your-shift'?'Build prep specifications':'Create a provider profile','button');empty.append(next);if(listings.length){const reset=make('button','Clear filters','secondary');reset.type='button';reset.onclick=()=>{form.reset();limit=9;render()};empty.append(reset)}results.append(empty)}
 else filtered.slice(0,limit).forEach(l=>results.append(card(l)));
 loadMore.hidden=filtered.length<=limit;
}
async function load(){
 const current=++request;state='loading';status.textContent='Loading the latest published marketplace listings…';results.replaceChildren();refresh.disabled=true;loadMore.hidden=true;
 try{
  const r=await fetch(base+'/api/department-discovery?department='+encodeURIComponent(c.slug),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});const d=await r.json();
  if(!r.ok||!Array.isArray(d.listings))throw Error();
  if(current!==request)return;listings=d.listings.filter(l=>l&&safeNative(l.url)&&['provider','partner','shift'].includes(l.kind));limit=9;
  const old=category.value,defaults=cfg.services|| (cfg.feed==='shifts'?['Prep Cook','Line Cook','Server','Dishwasher','Event Staff']:cfg.feed==='partners'?['Vegetable prep','Knife work','Protein portioning','Butchery','Sauces + stocks','Batch cooking','Cold prep','Pastry + baking','Packing + labeling','SOP production']:[]),options=[...new Set([...defaults,...listings.flatMap(l=>l.tags||[])])].sort((a,b)=>a.localeCompare(b));
  category.replaceChildren(new Option('All specialties',''),...options.map(x=>new Option(x,x)));if(options.includes(old))category.value=old;
  state='ready';render();
 }catch{
  if(current!==request)return;state='error';status.textContent='The live directory is temporarily unavailable. Your search has not been lost.';const e=make('div','','directory-empty');e.append(make('h3','Please try again'),make('p','You can still plan or open the original marketplace directory.'),makeLink(c.browse[1],c.browse[0]));results.replaceChildren(e);
 }finally{if(current===request)refresh.disabled=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();limit=9;render()});form.addEventListener('input',()=>{limit=9;render()});form.addEventListener('reset',()=>{limit=9;setTimeout(render,0)});refresh.addEventListener('click',load);loadMore.addEventListener('click',()=>{limit+=9;render()});load();
})();
