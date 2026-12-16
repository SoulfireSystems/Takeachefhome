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
for(const s of sites.filter(s=>!slug||slug===s.slug)){
  const {slug:id,title,headline,description,mode,question,options,related}=JSON.parse(get('departments/'+s.slug+'.json'));
  if(id!==s.slug||title!==s.title||!marks[id])throw Error('Catalog mismatch for '+s.slug);
  const planning=mode==='request',list=mode==='checklist';
  const dest=external?resolve(external):resolve(root,'public/exchange',id);
  mkdirSync(dest,{recursive:true});
  if(external){
    mkdirSync(resolve(dest,'identity'),{recursive:true});
    for(const asset of ['takeachefhome-logo.png','house-192.png'])copyFileSync(resolve(root,'public/identity',asset),resolve(dest,'identity',asset));
  }
  const wordmark=external?'./identity/':'/identity/';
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
'<style>',css,'</style><noscript><style>.jsOnly{display:none}</style></noscript></head><body>',
'<div class="top"><header><a href="/" aria-label="TakeAChefHome home"><img width="1200" height="466" src="'+wordmark+'takeachefhome-logo.png" alt="TakeAChefHome"></a>',
'<nav aria-label="Main">'+a('/#marketplace','Marketplace')+a('/talent','Talent')+a('/account','Account')+'</nav></header></div>',
'<main class="layout"><section><svg viewBox="0 0 112 104" class="symbol" aria-hidden="true"><circle cx="55" cy="50" r="47" fill="#e3edff"/><circle cx="86" cy="25" r="16" fill="#ffd16b"/><path d="'+marks[id]+'" stroke="#124fcc" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"/></svg>',
'<p class="flag">'+esc(title)+(list?' · Coming soon':'')+'</p><h1>'+esc(headline)+'</h1><p class="intro">'+esc(description)+'</p>'+a(related[1],related[0],'related')+'</section>',
'<section class="panel" data-mode="'+mode+'" data-title="'+esc(title)+'" aria-labelledby="question"><h2 id="question">'+esc(question)+'</h2>',
'<div class="jsOnly"><div role="radiogroup" aria-labelledby="question">'+choices+'</div><p class="note" aria-live="polite">'+esc(options[0][2]||'')+'</p>',
fields+(list?'<div id="items"></div><br>':'')+button+(tip?'<small>'+tip+'</small>':'')+'</div><noscript>'+fallback+'</noscript></section></main>',
'<footer><div class="base">'+a('/#marketplace','All categories')+a('/directory','Directory')+a('/states','Browse by location')+'</div><div class="base">'+a('/my-request','My request')+a('/messages','Messages')+a('/rules','Rules')+'</div></footer>',
'<script type="application/json" id="options">'+JSON.stringify(options).replaceAll('<','\\u003c')+'</script>',
'<script>',js,'</script></body></html>',''].join('\n');
  const standAlone=html.replaceAll('href="/','href="https://www.takeachefhome.com/').replace('action.href=mode===', "action.href='https://www.takeachefhome.com'+(mode===").replace('encodeURIComponent(target):target;', 'encodeURIComponent(target):target);');
  write(resolve(dest,'index.html'),external?standAlone:html);
  console.log('Built '+id);
}
