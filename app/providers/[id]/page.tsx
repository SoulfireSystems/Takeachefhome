import {notFound} from 'next/navigation';
import Link from 'next/link';
import {isMarketplaceService} from '@/lib/marketplace-services';
import SiteBrand from '@/components/site-brand';
import ProviderCard from '@/components/provider-card';
import {getPublicProvider,publicProviderName,publicProviderPrice,services} from '@/lib/public-providers';
export const dynamic='force-dynamic';
export default async function ProviderPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params; const provider=await getPublicProvider(id);if(!provider)notFound();
 const p=provider, name=publicProviderName(p);
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]">
 <header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 p-4"><SiteBrand/><Link className="font-bold text-[#135dff]" href="/providers">← The Roster</Link></div></header>
 <div className="mx-auto grid max-w-6xl gap-8 px-4 py-9 lg:grid-cols-[350px_1fr]">
 <aside><ProviderCard provider={p}/></aside>
 <section><p className="text-xs font-bold uppercase tracking-widest text-[#135dff]">{p.card_number===1?'Founding Professional #001':'Culinary Professional'}</p><h1 className="mt-2 font-serif text-5xl font-black">{name}</h1><p className="mt-3 text-lg font-bold">{p.professional_title||p.professional_type} · {[p.city,p.state].filter(Boolean).join(', ')}</p>
 <section className="mt-6 rounded border border-[#173889] bg-[#fffcf5] p-5"><h2 className="font-serif text-2xl font-bold">Services</h2><div className="mt-3 flex flex-wrap gap-2">{(p.services||[]).map(x=><span key={x} className="rounded border border-[#173889] px-3 py-2 text-sm">{services[x]||x}</span>)}</div><p className="mt-5 font-bold">Service minimum: {publicProviderPrice(p)}</p><p className="mt-3 text-sm leading-relaxed">Final pricing and availability are confirmed for each request. Prepare the details of your service request. No professional is contacted and no fee is charged yet.</p><a href={'/marketplace-requests?service='+encodeURIComponent((p.services||[]).find(isMarketplaceService)||'culinary-business')+'&provider='+encodeURIComponent(p.id)+'&city='+encodeURIComponent(p.city||'')+'&state='+encodeURIComponent(p.state||'')} className="mt-4 inline-block rounded bg-[#135dff] px-4 py-3 font-bold text-white">Prepare a service request</a></section>
 {(p.service_areas||[]).length>0&&<section className="mt-6 rounded border border-[#173889] bg-[#fffcf5] p-5"><h2 className="font-serif text-2xl font-bold">Additional service areas</h2><p className="mt-2 text-sm">Select the city where your service is needed. Availability and final pricing are confirmed with the professional.</p><div className="mt-3 flex flex-wrap gap-2">{p.service_areas.map(a=><Link key={a.city+a.state} href={'/marketplace-requests?service='+encodeURIComponent((p.services||[]).find(isMarketplaceService)||'culinary-business')+'&provider='+encodeURIComponent(p.id)+'&city='+encodeURIComponent(a.city)+'&state='+encodeURIComponent(a.state)} className="rounded border border-[#173889] px-3 py-2 text-sm font-bold">{a.city}, {a.state} →</Link>)}</div></section>}
 {p.bio&&<section className="mt-7"><h2 className="font-serif text-2xl font-bold">About {name}</h2><p className="mt-3 whitespace-pre-wrap leading-7">{p.bio}</p></section>}
 {([[p.career_highlights,'Career highlights'],[p.specialties,'Specialties'],[p.credentials,'Training & credentials (self-reported)'],[p.markets_worked,'Markets worked']] as [string[]|null,string][]).map(([items,title])=>items?.length?<section key={title} className="mt-7"><h2 className="font-serif text-2xl font-bold">{title}</h2><ul className="mt-3 list-disc space-y-2 pl-5">{items.map((x,i)=><li key={i}>{x}</li>)}</ul></section>:null)}
 </section></div></main>
}
