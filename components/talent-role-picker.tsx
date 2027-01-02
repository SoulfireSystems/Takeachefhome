'use client';
import {TALENT_CATEGORIES,selectedRoleSections,retainRolesForCategories,chooseMainProfessionalRole,chooseMainTalentCategory,talentCategoryLabel} from '@/lib/talent-data';
type Props={categories:string[];roles:string[];onChange:(categories:string[],roles:string[])=>void;preserveLegacy?:boolean};
export default function TalentRolePicker({categories,roles,onChange,preserveLegacy=false}:Props){
 const sections=selectedRoleSections(categories);
 const visible=new Set(sections.flatMap(s=>s.groups.flatMap(g=>g.roles)));
 const savedRoles=preserveLegacy?roles.filter(r=>!visible.has(r)):[];
 const legacyCategories=preserveLegacy?categories.filter(id=>!TALENT_CATEGORIES.some(c=>c.id===id)):[];
 const main=categories[0]||'';
 const supporting=categories.slice(1);
 const chooseMain=(id:string)=>{if(id)onChange(chooseMainTalentCategory(categories,id),roles);};
 const changeCategory=(id:string)=>{if(id===main)return;const next=categories.includes(id)?categories.filter(c=>c!==id):[...categories,id];onChange(next,retainRolesForCategories(next,roles,preserveLegacy));};
 const changeRole=(r:string)=>onChange(categories,roles.includes(r)?roles.filter(x=>x!==r):[...roles,r]);
 return <div className="space-y-4">
  <fieldset><legend className="font-bold">Work categories</legend>
   <label className="mt-3 block text-sm font-bold">Main work category<select className="mt-2 block w-full rounded-lg border border-slate-400 bg-white px-3 py-3 text-sm" value={main} onChange={e=>chooseMain(e.target.value)}>
    <option value="" disabled>Choose your main category</option>{TALENT_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}{legacyCategories.map(id=><option key={id} value={id}>{talentCategoryLabel(id)}</option>)}
   </select></label>
   <p className="mt-2 text-xs text-slate-600">You can switch your main category anytime. Your other categories and roles stay selected.</p>
   {main&&<details className="mt-3 rounded-lg border border-slate-300 bg-white p-3"><summary className="cursor-pointer text-sm font-bold">Supporting categories (optional){supporting.length>0?' · '+supporting.length+' selected':''}</summary>
    {supporting.length>0&&<p className="mt-2 text-xs text-slate-600">{supporting.map(talentCategoryLabel).join(' · ')}</p>}
    <div className="mt-3 grid grid-cols-2 gap-2">{TALENT_CATEGORIES.filter(c=>c.id!==main).map(c=><label key={c.id} className={'flex min-h-12 items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer '+(categories.includes(c.id)?'border-[#135dff] bg-blue-50':'border-slate-300 bg-white')}><input type="checkbox" checked={categories.includes(c.id)} onChange={()=>changeCategory(c.id)}/><span className="text-sm font-semibold leading-5">{c.title}</span></label>)}</div>
    {legacyCategories.filter(id=>id!==main).length>0&&<div className="mt-3"><p className="text-sm font-semibold">Previously saved categories</p>{legacyCategories.filter(id=>id!==main).map(id=><label className="mt-2 flex items-center gap-2 text-sm" key={id}><input type="checkbox" checked={categories.includes(id)} onChange={()=>changeCategory(id)}/>{id}</label>)}</div>}
   </details>}
  </fieldset>
  <fieldset><legend className="font-bold">Professional roles</legend><p className="mt-1 text-sm text-slate-600">Open a specialty group to select the roles you actually perform. You can select roles in more than one group.</p>
   {!categories.length&&<p className="mt-3 text-sm">Choose a work category first.</p>}
   <div className="mt-3 space-y-4">{sections.map(section=><section key={section.id} className="overflow-hidden rounded-xl border border-[#173889] bg-white"><h3 className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-bold text-[#112443]">{section.title} <span className="block text-xs font-normal text-slate-600">{section.id===main?'Main category':'Supporting category'}</span></h3>{section.groups.length===0?<p className="px-4 py-3 text-sm text-slate-600">These roles are already shown in another selected category.</p>:section.groups.map((g,index)=><details key={g.title} open={index===0||g.roles.some(r=>roles.includes(r))} className="border-b border-slate-200 last:border-b-0"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[#173889]">{g.title} <span className="ml-1 text-xs font-normal text-slate-600">({g.roles.filter(r=>roles.includes(r)).length}/{g.roles.length} selected)</span></summary><div className="grid gap-2 px-4 pb-4 sm:grid-cols-2">{g.roles.map(r=><label key={r} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={roles.includes(r)} onChange={()=>changeRole(r)}/>{r}</label>)}</div></details>)}</section>)}</div>
   {savedRoles.length>0&&<div className="mt-3 rounded-lg border border-slate-300 bg-white p-4"><p className="font-semibold">Previously saved roles</p><p className="mt-1 text-xs text-slate-600">Your older selections are retained. Choose the relevant work category or uncheck roles you no longer offer.</p>{savedRoles.map(r=><label key={r} className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={roles.includes(r)} onChange={()=>changeRole(r)}/>{r}</label>)}</div>}
  </fieldset>
  {roles.length>0&&<section className="rounded-xl border border-[#173889] bg-blue-50 p-4"><label className="block text-sm font-bold">Main professional role<select className="mt-2 block w-full rounded-lg border border-slate-400 bg-white px-3 py-3 text-sm" value={roles[0]} onChange={e=>onChange(categories,chooseMainProfessionalRole(roles,e.target.value))}>{roles.map(r=><option key={r} value={r}>{r}</option>)}</select></label><p className="mt-2 text-xs text-slate-600">Your main role is your Passport title. Additional roles remain saved.</p>{roles.length>1&&<p className="mt-2 text-sm"><strong>Additional roles:</strong> {roles.slice(1).join(' · ')}</p>}</section>}
 </div>
}

