import Link from 'next/link';
import {PublicProvider,publicProviderName,publicProviderImage,publicProviderPrice} from '@/lib/public-providers';
export default function ProviderCard({provider:p}:{provider:PublicProvider}){
 const name=publicProviderName(p),photo=publicProviderImage(p);
 return <Link href={'/providers/'+p.id} className="group block overflow-hidden rounded-md border-2 border-[#112443] bg-[#fffcf5] text-[#112443] shadow-[4px_4px_0_#112443] hover:shadow-[6px_6px_0_#135dff]">
  <div className="relative aspect-[5/6] overflow-hidden bg-[#112443]">
   {photo?<img src={photo} alt={name} className="h-full w-full object-cover object-top"/>:<div className="flex h-full items-center justify-center text-6xl font-black text-[#f4eedf]">{name.substring(0,2).toUpperCase()}</div>}
   {p.card_number!=null&&<div className="absolute left-3 top-3 rounded-sm border border-[#112443] bg-[#f4eedf] px-3 py-2 text-[#112443]"><p className="text-[9px] font-black uppercase tracking-widest">{p.card_number===1?'Founding Professional':'Professional Card'}</p><strong className="text-xl">#{String(p.card_number).padStart(3,'0')}</strong></div>}
   <div className="absolute inset-x-3 bottom-3 border-2 border-[#112443] bg-[#135dff] px-3 py-3 text-white"><p className="text-xs font-bold uppercase tracking-widest">{p.professional_title||p.professional_type}</p><h2 className="text-2xl font-extrabold">{name}</h2></div>
  </div>
  <div className="p-4"><p className="font-bold">{[p.city,p.state].filter(Boolean).join(', ')}</p>{(p.service_areas||[]).length>0&&<p className="mt-1 text-xs">Also serves {p.service_areas.slice(0,3).map(a=>a.city+', '+a.state).join(' · ')}{p.service_areas.length>3?' + '+(p.service_areas.length-3)+' more':''}</p>}<p className="mt-1 text-sm">{p.cuisine_style}</p><div className="mt-4 grid grid-cols-2 border border-[#112443] text-center"><div className="border-r border-[#112443] p-3"><strong className="block text-lg">{p.years_experience?p.years_experience+'+':'—'}</strong><p className="text-xs">Years</p></div><div className="p-3"><strong className="block text-sm">{publicProviderPrice(p)}</strong><p className="text-xs">Service minimum</p></div></div><div className="mt-4 text-right text-sm font-bold text-[#135dff]">View profile →</div></div>
 </Link>;
}
