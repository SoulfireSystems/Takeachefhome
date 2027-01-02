'use client';
import {MARKETPLACE_SERVICE_GROUPS,serviceLabel,type MarketplaceService} from '@/lib/chef-request-workspace';

const descriptions:Record<MarketplaceService,string>={
 'private-chef':'Private dining and personal chefs',
 catering:'Food and catering for gatherings',
 'meal-prep':'Recurring or one-time meals',
 'food-truck':'Mobile food service',
 'event-staffing':'Servers, bartenders and event crews',
 experience:'Hosted culinary experiences',
 class:'Hands-on classes and workshops',
 'culinary-business':'Professional projects and consulting'
};
type Props={selected:readonly string[];onChange:(services:MarketplaceService[])=>void;multiple?:boolean;name:string;required?:boolean;legend:string;description?:string};
export default function MarketplaceServicePicker({selected,onChange,multiple=false,name,required=false,legend,description}:Props){
 return <fieldset><legend className="font-bold">{legend}</legend>{description&&<p className="mt-1 text-sm text-slate-600">{description}</p>}
 <div className="mt-3 space-y-4">{MARKETPLACE_SERVICE_GROUPS.map(group=><section key={group.title}>
 <h3 className="mb-2 text-sm font-bold text-[#112443]">{group.title}</h3>
 <div className="grid gap-2 sm:grid-cols-2">{group.services.map(id=><label key={id} className={'flex cursor-pointer items-start gap-3 rounded-lg border p-3 '+(selected.includes(id)?'border-[#135dff] bg-blue-50':'border-slate-300 bg-white')}>
 <input className="mt-1 shrink-0" type={multiple?'checkbox':'radio'} name={name} value={id} checked={selected.includes(id)} required={!multiple&&required} onChange={e=>onChange(multiple?(e.target.checked?[...selected,id]:selected.filter(s=>s!==id)) as MarketplaceService[]:[id])}/>
 <span><span className="block text-sm font-bold">{serviceLabel(id)}</span><span className="block text-xs text-slate-600">{descriptions[id]}</span></span></label>)}</div>
 </section>)}</div></fieldset>
}
