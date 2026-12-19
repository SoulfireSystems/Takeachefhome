import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const get=name=>read(resolve(root,'marketplace',name),'utf8');
const css=get('site.css'),js=get('site.js'),marks=JSON.parse(get('marks.json'));
const sites=JSON.parse(get('index.json'));
const [slug,external]=process.argv.slice(2);
if(slug && !sites.some(s=>s.slug===slug))throw Error('Unknown category');
if(external && !slug)throw Error('Choose a single category for a standalone release');
const esc=str=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const a=(href,title,cls='')=>'<a class="'+cls+'" href="'+esc(href)+'">'+esc(title)+'</a>';
function guideMarkup(guide){
 if(!guide)return '';
 const cards=guide.cards.map(([name,description])=>'<article><h3>'+esc(name)+'</h3><p>'+esc(description)+'</p></article>').join('');
 const c=guide.calc;
 const tool=c?'<details class="planning-tool jsOnly"><summary>'+esc(c[0])+'</summary><div class="calc-fields"><label>'+esc(c[1])+'<input data-factor="a" type="number" min="1" max="'+c[6]+'" step="1" value="'+c[4]+'"></label><label>'+esc(c[2])+'<input data-factor="b" type="number" min="1" max="'+c[7]+'" step="1" value="'+c[5]+'"></label></div><p class="calc-result"><span>'+esc(c[3])+'</span><output aria-live="polite"></output></p><small>Planning estimate only. No booking, quote or order is created. Copy the result into your request if useful.</small></details>':'';
 return '<div class="category-guide"><p class="guide-kicker">Explore &amp; plan</p><h2>'+esc(guide.heading)+'</h2><div class="guide-cards">'+cards+'</div>'+tool+'</div>';
}
const guideCSS=".category-guide{margin-top:1.6rem;border-top:1px solid #d7e2f4;padding-top:1.2rem}.guide-kicker{font-weight:800;text-transform:uppercase;letter-spacing:.1em;font-size:.72rem;color:#124fc4;margin-bottom:.6rem}.guide-cards{display:grid;gap:.65rem}.guide-cards article{border-left:3px solid #e19e23;padding:.4rem 0 .4rem .85rem}.guide-cards h3{font-size:1rem;margin:0 0 .25rem;color:#0b213f}.guide-cards p{font-size:.94rem;line-height:1.5;color:#415675}.planning-tool{margin-top:1.1rem;padding:1rem;border:1px solid #c8d8f6;border-radius:.75rem;background:white}.planning-tool summary{font-weight:750;color:#124fc4;cursor:pointer}.calc-fields{display:grid;grid-template-columns:1fr 1fr;gap:.7rem;margin:1rem 0}.calc-fields label{min-width:0;font-size:.85rem;font-weight:650}.calc-fields input{display:block;width:100%;min-height:2.7rem;margin-top:.4rem;border:1px solid #b7c8df;padding:.45rem;border-radius:.4rem;color:#092950}.calc-result{display:flex;gap:.65rem;justify-content:space-between;align-items:center;font-size:.9rem}.calc-result output{font-size:1.35rem;font-weight:800;color:#124fc4;overflow-wrap:anywhere}.layout{align-items:start}@media(max-width:760px){.layout>section:first-child{display:contents}.layout{display:flex;flex-direction:column;align-items:stretch;gap:.85rem}.layout .flag,.layout h1,.layout .intro,.layout .related{order:0}.layout .panel{order:1;width:100%}.layout .category-guide{order:2;width:100%;margin-top:0}.layout .symbol{display:none}.layout h1{margin-block:0}.layout .related{margin:0}}@media(max-width:395px){.calc-fields{grid-template-columns:1fr}}";
const guideJS="\n// Optional category calculator: never writes to storage or sends a request.\nconst tool=document.querySelector('.planning-tool');\nif(tool){const factors=[...tool.querySelectorAll('[data-factor]')], result=tool.querySelector('output');const estimate=()=>{const values=factors.map(field=>field.valueAsNumber);result.textContent=factors.every(field=>field.value!==''&&field.validity.valid)&&values.every(Number.isFinite)?new Intl.NumberFormat('en-US').format(values[0]*values[1]):'Enter valid values';};factors.forEach(field=>field.addEventListener('input',estimate));estimate();}\n";
for(const s of sites.filter(s=>!slug||slug===s.slug)){
  const {slug:id,title,headline,description,mode,question,options,related,guide}=JSON.parse(get('departments/'+s.slug+'.json'));
  if(id!==s.slug||title!==s.title||!marks[id])throw Error('Catalog mismatch for '+s.slug);
  const planning=mode==='request',list=mode==='checklist';
  const dest=external?resolve(external):resolve(root,'public/exchange',id);
  mkdirSync(dest,{recursive:true});
  if(external){
    mkdirSync(resolve(dest,'identity'),{recursive:true});
    for(const asset of ['takeachefhome-approved-wordmark.png','house-192.png'])copyFileSync(resolve(process.env.TACH_BRAND_DIR||resolve(root,'public/brand'),asset),resolve(dest,'identity',asset));
  }
  const wordmark=external?'./identity/':'/brand/';
  const choices=options.map(([name],i)=>'<label class="choice"><input type="radio" name="plan" value="'+i+'" '+(!i?'checked':'')+'>'+esc(name)+'</label>').join('\n');
  const first=planning?'/start?service='+encodeURIComponent(options[0][1]):list?'':options[0][1];
  const button=list?'<button type="button" class="btn" id="continue">Print my checklist</button>':'<a class="btn" id="continue" href="'+esc(first)+'">'+esc(options[0][3]||'Continue to my request')+'</a>';
  const fields=planning?'<div class="form" hidden><label>'+(id==='meal-prep'?'People':'Guests')+'<input id="guests" type="number" min="1" max="10000" step="1" placeholder="Optional"></label><label>Preferred date<input id="day" type="date"></label></div>':'';
  const tip=planning?'Free to request. Sign in on TakeAChefHome to send. Confirm the date and price directly with the provider.':list?'This checklist stays in this tab. Print it or save it as a PDF before leaving.':'';
  const fallback=options.map(([name,target])=>list?'<p>'+esc(name)+' · '+target.map(esc).join(' · ')+'</p>':a(planning?'/start?service='+encodeURIComponent(target):target,name,'choice')).join('');
  const html=[
'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
'<title>'+esc(title)+' | TakeAChefHome</title><meta name="description" content="'+esc(description)+'">',
'<link rel="icon" href="'+wordmark+'house-192.png"><link rel="canonical" href="https://www.takeachefhome.com/exchange/'+id+'/index.html">',
external?'':'<script defer src="/marketplace-analytics.js"></script>',
'<style>',css+(guide?'\n'+guideCSS:''),'</style><noscript><style>.jsOnly{display:none}</style></noscript></head><body>',
'<div class="top"><header><a href="/" aria-label="TakeAChefHome home"><img width="2012" src="'+wordmark+'takeachefhome-approved-wordmark.png" alt="TakeAChefHome"></a>',
'<nav aria-label="Main">'+a('/','Marketplace')+a('/talent','Talent')+a('/account','Account')+'</nav></header></div>',
'<main class="layout"><section><svg viewBox="0 0 112 104" class="symbol" aria-hidden="true"><circle cx="55" cy="50" r="47" fill="#e3edff"/><circle cx="86" cy="25" r="16" fill="#ffd16b"/><path d="'+marks[id]+'" stroke="#124fcc" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"/></svg>',
'<p class="flag">'+esc(title)+(list?' · Coming soon':'')+'</p><h1>'+esc(headline)+'</h1><p class="intro">'+esc(description)+'</p>'+a(related[1],related[0],'related')+guideMarkup(guide)+'</section>',
'<section class="panel" data-mode="'+mode+'" data-title="'+esc(title)+'" aria-labelledby="question"><h2 id="question">'+esc(question)+'</h2>',
'<div class="jsOnly"><div role="radiogroup" aria-labelledby="question">'+choices+'</div><p class="note" aria-live="polite">'+esc(options[0][2]||'')+'</p>',
fields+(list?'<div id="items"></div><br>':'')+button+(tip?'<small>'+tip+'</small>':'')+'</div><noscript>'+fallback+'</noscript></section></main>',
'<footer><div class="base">'+a('/','All categories')+a('/directory','Directory')+a('/states','Browse by location')+'</div><div class="base">'+a('/my-request','My request')+a('/messages','Messages')+a('/rules','Rules')+'</div></footer>',
'<script type="application/json" id="options">'+JSON.stringify(options).replaceAll('<','\\u003c')+'</script>',
'<script>',js+(guide&&guide.calc?guideJS:''),'</script></body></html>',''].join('\n');
  const standAlone=html.replaceAll('href="/','href="https://www.takeachefhome.com/').replace('action.href=mode===', "action.href='https://www.takeachefhome.com'+(mode===").replace('encodeURIComponent(target):target;', 'encodeURIComponent(target):target);');
  write(resolve(dest,'index.html'),external?standAlone:html);
  console.log('Built '+id);
}

