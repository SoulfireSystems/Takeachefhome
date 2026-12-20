(() => {
"use strict";
const config=JSON.parse(document.querySelector('#department-data').textContent);
const origin='https://www.takeachefhome.com';
const firstParty=location.origin==='https://www.takeachefhome.com'||location.origin==='https://takeachefhome.com'||location.origin==='https://prep-your-shift.ggg398.chatgpt.site';
const canonical=firstParty?location.origin:origin;
const fmt=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n);
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
const dateMin=new Date();dateMin.setMinutes(dateMin.getMinutes()-dateMin.getTimezoneOffset());document.querySelectorAll('input[type=date]').forEach(e=>e.min=dateMin.toISOString().slice(0,10));
const storage='tach.department.plan.v2.'+config.slug;
function calculate(values,formula){
 const [a,b,c]=values;
 if(formula==='trucks')return [Math.ceil(a/(b*c)), 'Estimated serving capacity per operator: '+fmt(b*c)+'. Assumes one serving per guest.'];
 if(formula==='catering')return [a*b,c>0?'Budget per guest-meal: '+usd(c/(a*b))+' (planning only).':'Enter an optional budget for cost per guest-meal.'];
 if(formula==='prep')return [a*b,c>0?'Estimated buyer total: '+usd(c*1.07)+' • Partner net: '+usd(c*.95)+' • Gross platform fee: '+usd(c*.12)+' before other costs. No collection.':'Enter the agreed base price for the scoped 7% buyer / 5% partner fee estimate.'];
 if(formula==='shop')return [a*b,c>0?'Estimated kit cost: '+usd(a*b*c)+'. Not a product price.':'Enter an optional cost per kit.'];
 if(formula==='provider')return [a*b,'Prepare '+fmt(c)+' portfolio photographs, with permission.'];
 if(formula==='wages')return [a*b*c,'Gross estimate only, before taxes, unpaid breaks or other costs.'];
 return [a*b*c,'Planning estimate only. Confirm details with the provider.'];
}
const form=document.querySelector('#inquiry');
if(form){
 const status=document.querySelector('#inquiry-status'),button=form.querySelector('button[type=submit]');
 const details=form.elements.details,guests=form.elements.guests,service=form.elements.service;
 try{const saved=JSON.parse(sessionStorage.getItem(storage)||'null');if(saved&&Date.now()-saved.at<86400000){details.value=String(saved.brief||'').slice(0,1500);if(saved.guests&&guests)guests.value=saved.guests;if(saved.service&&[...service.options].some(o=>o.value===saved.service))service.value=saved.service;sessionStorage.removeItem(storage);}}catch{}
 let key=null,submitted=false;
 function makeTicket(){return {id:crypto.randomUUID(),key:Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')}}
 if(location.hostname.endsWith('.vercel.app')&&location.hostname!=='takeachefhome.vercel.app'){button.disabled=true;status.textContent='Preview only. Send real inquiries from TakeaChefHome.com.';}
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(submitted||button.disabled||!form.reportValidity())return;
  const fields=Object.fromEntries(new FormData(form));if(!fields.consent)return;
  const opt=service.options[service.selectedIndex], payload={section:config.slug,name:fields.name,email:fields.email,city:fields.city,details:fields.details,service:fields.service,occasion:opt.dataset.occasion||'',date:fields.date||'',consent:true,website:fields.website||'',...(fields.guests?{guests:Number(fields.guests)}:{})};
  // Retries use the same secret and id, even after an uncertain network response.
  let signature=JSON.stringify(payload);if(key&&key.signature!==signature){status.className='status error';status.textContent='The previous send could not be confirmed. Retry the original answers before changing this inquiry.';return;}
  key??={...makeTicket(),signature};
  button.disabled=true;status.className='status';status.textContent='Saving your inquiry…';
  try{
   const res=await fetch((firstParty?'':origin)+'/api/quick-inquiry',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,id:key.id,key:key.key})});const out=await res.json();
   if(!res.ok||out.id!==key.id){if([400,413,422,429].includes(res.status))key=null;throw Error(out.error||'We could not confirm receipt. Please retry.');}
   submitted=true;form.hidden=true;status.className='status success';status.textContent='Inquiry received. Keep this private link; it lets you check the request and save it to your TakeaChefHome account. No booking has been made. ';
   const link=document.createElement('a');link.href=canonical+'/my-request#id='+key.id+'&key='+key.key;link.textContent='Open my private inquiry';link.rel='noreferrer';status.append(link);
   try{sessionStorage.setItem('tach.request.v1',JSON.stringify({id:key.id,key:key.key}));}catch{}
  }catch(err){status.className='status error';status.textContent=err.message==='Failed to fetch'?'We could not confirm receipt. Your answers are still here; retry the same inquiry.':err.message;
   // An explicit validation error guarantees no row was created; allow correction.
   if(err.message&&/Check your name|Choose a service|Choose today|permission to follow up|Unable to submit|unsafe/i.test(err.message))key=null;
  }finally{button.disabled=submitted;}
 });
}
const plan=document.querySelector('#planner');
if(!plan)return;
const inputs=[...plan.querySelectorAll('[data-number]')],result=document.querySelector('#metric'),note=document.querySelector('#metric-note'),briefBox=document.querySelector('#brief'),status=document.querySelector('#planner-status'),list=document.querySelector('#checklist');
const safeInputs=()=>inputs.every(e=>e.value!==''&&e.validity.valid&&Number.isFinite(e.valueAsNumber));
function compute(){
 if(!safeInputs()){result.textContent='—';note.textContent='Enter valid values to calculate your estimate.';briefBox.value='';return null;}
 const values=inputs.map(e=>e.valueAsNumber),[v,n]=calculate(values,config.result[1]);
 result.textContent=config.result[1]==='wages'?usd(v):fmt(v);note.textContent=n;
 const variant=config.dynamic.variants[Number(plan.querySelector('#planner-variant')?.value)||0];
 const lines=[config.title+' — planning brief',...(variant?['Format: '+variant[0],variant[2]]:[]),...inputs.map((e,i)=>config.fields[i][1]+': '+fmt(values[i])),config.result[0]+': '+result.textContent,n];
 const picked=[...plan.querySelectorAll('[data-check]:checked')].map(e=>e.value);if(picked.length)lines.push('Selected needs: '+picked.join('; '));
 const rows=[...plan.querySelectorAll('.row-builder')].map(row=>[...row.querySelectorAll('input')].map(e=>e.value.trim()).filter(Boolean).join(' / ')).filter(Boolean);
 if(rows.length)lines.push('Line items:\n'+rows.join('\n'));
 const summary=document.querySelector('#line-summary');if(summary){const totals=itemTotals([...plan.querySelectorAll('.row-builder')].map(r=>[...r.querySelectorAll('input')].map(i=>i.value)),config.slug);summary.textContent=totals;if(totals)lines.push(totals);}
 const extra=plan.elements.notes.value.trim();if(extra)lines.push('Notes: '+extra);
 briefBox.value=lines.join('\n');return {brief:briefBox.value,service:config.quick&&config.slug!=='start'?variant?.[1]:undefined,guests:config.fields[0][0]==='people'?Math.trunc(values[0]):undefined};
}
plan.addEventListener('input',compute);plan.addEventListener('submit',e=>e.preventDefault());compute();
document.querySelector('#copy-brief').addEventListener('click',async()=>{if(!compute())return;try{await navigator.clipboard.writeText(briefBox.value);status.textContent='Plan copied.';}catch{briefBox.focus();briefBox.select();status.textContent='Select and copy your plan above.'}});
document.querySelector('#download-brief').addEventListener('click',()=>{if(!compute())return;const url=URL.createObjectURL(new Blob([briefBox.value],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='takeachefhome-'+config.slug+'-plan.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Plan downloaded.'});
const use=document.querySelector('#use-plan');if(use)use.addEventListener('click',()=>{const data=compute();if(!data)return;try{if(config.slug==='start'){const target=config.dynamic.variants[Number(plan.querySelector('#planner-variant').value)||0][1];const slug=target.match(/^\/exchange\/([a-z-]+)\/index\.html$/)?.[1];if(slug&&['private-chefs','catering','meal-prep','food-trucks','experiences','classes'].includes(slug))sessionStorage.setItem('tach.department.plan.v2.'+slug,JSON.stringify({...data,at:Date.now()}));else if(slug){status.textContent='Copy or download this brief before opening a staffing or prep workflow.';const a=document.createElement('a');a.href=(config.standalone?origin:'')+target;a.textContent=' Continue to selected workflow';status.append(a);return;}location.href=(config.standalone?origin:'')+target;return;}sessionStorage.setItem(storage,JSON.stringify({...data,at:Date.now()}));location.href='index.html#inquire'}catch{status.textContent='Copy your plan, then open the inquiry and paste it in. This device could not carry it.'}});
function itemTotals(rows,slug){
 const valid=rows.filter(r=>r[0]&&r.slice(1).some(x=>x!==''));
 const positive=v=>v!==''&&Number.isFinite(Number(v))&&Number(v)>0;
 if(slug==='find-crew'){const complete=valid.filter(r=>positive(r[1])&&positive(r[2])&&positive(r[3]));return complete.length?'Itemized direct wages: '+usd(complete.reduce((sum,r)=>sum+Number(r[1])*Number(r[2])*Number(r[3]),0))+' across '+complete.reduce((sum,r)=>sum+Number(r[1]),0)+' planned role slots.':'';}
 if(slug==='shop'){const complete=valid.filter(r=>positive(r[1])&&r[2]!==''&&Number.isFinite(Number(r[2]))&&Number(r[2])>=0);return complete.length?'Estimated item cost: '+usd(complete.reduce((sum,r)=>sum+Number(r[1])*Number(r[2]),0))+' (your estimates only).':'';}
 if(slug==='prep-your-shift'||slug==='kitchens'){const grouped=new Map();for(const r of valid)if(positive(r[1])&&r[2]){const unit=r[2].trim().toLowerCase();grouped.set(unit,(grouped.get(unit)||0)+Number(r[1]));}return grouped.size?'Itemized quantities: '+[...grouped].map(([unit,n])=>fmt(n)+' '+unit).join('; ')+'.':'';}
 return '';
}
const add=document.querySelector('#add-line'),rows=document.querySelector('#line-items');if(add&&rows){function row(){const n=document.createElement('div');n.className='row-builder';const defs=({
 'prep-your-shift':[['Ingredient','Onions'],['Amount','20','number'],['Unit','lb'],['Cut / specification','¼-inch dice'],['Packing / deadline','5 lb bags']],
 'find-crew':[['Role','Prep cook'],['People','2','number'],['Paid hours','8','number'],['Hourly rate ($)','25','number']],
 'kitchens':[['Resource','Walk-in shelf'],['Quantity','4','number'],['Unit','shelves'],['Equipment / timing','Chilled storage']],
 'shop':[['Item','Food carrier'],['Quantity','2','number'],['Estimated unit cost ($)','25','number'],['Requirement','Lid and dimensions']]
 })[config.slug]||[];defs.forEach(([label,placeholder,type])=>{const l=document.createElement('label'),i=document.createElement('input');l.className='field';l.textContent=label;i.placeholder=placeholder;i.maxLength=120;if(type==='number'){i.type='number';i.min='0';i.max='1000000';i.step='any';}l.append(i);n.append(l)});const rm=document.createElement('button');rm.type='button';rm.className='secondary';rm.textContent='Remove line';rm.onclick=()=>{n.remove();compute()};n.append(rm);rows.append(n);compute()}add.onclick=()=>{if(rows.children.length<20)row()};row()}
})();
