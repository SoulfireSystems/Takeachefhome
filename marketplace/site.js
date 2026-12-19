const options=JSON.parse(document.getElementById('options').textContent);
const panel=document.querySelector('.panel'), action=document.getElementById('continue');
const mode=panel.dataset.mode;
const onMarketplace=location.pathname.startsWith('/exchange/');
const note=document.querySelector('.note'),fields=document.querySelector('.form');
const guests=document.getElementById('guests'), day=document.getElementById('day');
const buttonText=action.textContent;
if(mode==='request' && onMarketplace) {
  fields.hidden=false;
  const date=new Date();
  date.setMinutes(date.getMinutes()-date.getTimezoneOffset());
  day.min=date.toISOString().slice(0,10);
}
function selected(){return options[Number(panel.querySelector('input[type=radio]:checked').value)];}
const lists=new Map();
function update(){
  const [label,target,advice,button]=selected();
  if (mode==='checklist'){
    const items=document.getElementById('items');
    const checked=lists.get(label)||new Set();
    lists.set(label,checked);
    items.replaceChildren();
    for(const item of target){
      const row=document.createElement('label'), input=document.createElement('input');
      input.type='checkbox';input.checked=checked.has(item);row.className='item';
      input.addEventListener('change',()=>{if(input.checked) checked.add(item);else checked.delete(item);count()});
      row.append(input,document.createTextNode(item));items.append(row);
    }
    function count(){note.textContent=checked.size+' of '+target.length+' checked · '+label}
    count();return;
  }
  note.textContent=advice;
  action.textContent=button||buttonText;
  action.href=mode==='request'?'/start?service='+encodeURIComponent(target):target;
}
panel.querySelectorAll('input[type=radio]').forEach(r=>r.addEventListener('change',update));
if(mode==='request')action.addEventListener('click',e=>{
  if(!onMarketplace)return;
  if(!guests.reportValidity()||!day.reportValidity()){e.preventDefault();return}
  const [label,service]=selected();
  const plan={service,occasion:label,details:panel.dataset.title+' — '+label+'.'};
  if(guests.value)plan.guests=Number(guests.value);
  if(day.value)plan.date=day.value;
  try{sessionStorage.setItem('tach.intake.context.v1',JSON.stringify(plan))}
  catch{if(!confirm('This browser cannot carry your date and group size forward. Continue and enter them on the request?'))e.preventDefault()}
});
if(mode==='checklist')action.addEventListener('click',()=>window.print());
window.addEventListener('pageshow',update);
update();

