'use strict';
// This public projection is intentionally separate from account and contact data.
const catalog = require('./dynamic-content.json');
const norm = v => String(v ?? '').trim().toLowerCase();
const string = (v,n=180) => typeof v==='string'||typeof v==='number'?String(v).trim().slice(0,n):'';
const list = (v,max=30) => Array.isArray(v)?v.map(x=>string(x)).filter(Boolean).slice(0,max):[];
const id = v => typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v)?v:'';
const place = p => [string(p.city),string(p.state),string(p.country)].filter(Boolean).join(', ');
const photo = p => id(p.photos?.[0]?.id) || '';
const dateOnly = d => typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
function projectFeed(slug,data,now=new Date()){
 const cfg=catalog[slug]; if(!cfg||!cfg.feed) throw Error('Unknown department');
 if(!data||typeof data!=='object'||data.user)throw Error('Expected anonymous public feed');
 const key=cfg.feed==='shifts'?'board':cfg.feed;
 if(!Array.isArray(data[key]))throw Error('Directory unavailable');
 if(cfg.feed==='providers'){
  const allowed=new Set((cfg.services||[]).map(norm));
  return data.providers.filter(p=>p&&p.status==='PUBLISHED'&&id(p.id)&&string(p.business||p.name)&&list(p.categories,100).some(c=>cfg.allProviders||allowed.has(norm(c)))).map(p=>({
    id:id(p.id),kind:'provider',title:string(p.business||p.name),city:string(p.city),state:string(p.state),country:string(p.country)||'United States',location:place(p),areas:string(p.areas,400),tags:list(p.categories,60).filter(c=>cfg.allProviders||allowed.has(norm(c))),description:string(p.bio,240),specialty:string(p.cuisines,180),format:string(p.classFormat),photo:photo(p),url:'/providers/'+id(p.id)
  }));
 }
 if(cfg.feed==='partners')return data.partners.filter(p=>p&&p.status==='PUBLISHED'&&id(p.id)&&string(p.business||p.name)).map(p=>({
  id:id(p.id),kind:'partner',title:string(p.business||p.name),city:string(p.city),state:string(p.state),country:string(p.country)||'United States',location:place(p),areas:string(p.areas,400),tags:list(p.capabilities,60),description:string(p.bio,240),methods:list(p.methods),specialty:string(p.turnaround,160),url:'/prep-your-shift/capacity'
 }));
 const today=now.toISOString().slice(0,10);
 return data.board.filter(s=>s&&s.status==='OPEN'&&id(s.id)&&dateOnly(s.date)&&s.date>=today).flatMap(s=>{
  const roles=Array.isArray(s.roles)?s.roles:[];const valid=roles.filter(r=>r&&string(r.role)&&Number.isFinite(Number(r.rate))&&Number(r.rate)>0&&Number.isFinite(Number(r.count))&&Number(r.count)>Number(r.filled||0));
  return valid.map((r,i)=>({id:id(s.id)+'-'+i,kind:'shift',title:string(r.role),city:string(s.city),state:string(s.state),country:'United States',location:place(s),tags:[string(s.businessType),string(s.urgency)].filter(Boolean),description:string(s.description,200),date:string(s.date),hours:Number.isFinite(Number(s.hours))?Number(s.hours):null,rate:Number(r.rate),spots:Math.max(0,Number(r.count)-Number(r.filled||0)),url:'/talent?view=detail&shift='+encodeURIComponent(id(s.id))}));
 }).sort((a,b)=>a.date.localeCompare(b.date));
}
module.exports={projectFeed};
