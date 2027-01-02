import SiteBrand from '@/components/site-brand';
import ProviderCard from '@/components/provider-card';
import {getPublicProviders,services,PublicProvider} from '@/lib/public-providers';
export const dynamic='force-dynamic';
const single=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]||'':v||'';
export default async function ProviderDirectory({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams, term=single(q.city).trim().toLowerCase(), category=single(q.service);
 let rows:PublicProvider[]=[];let error=false;
 try{rows=await getPublicProviders();}catch{error=true;}
 const results=rows.filter(p=>(!category||(p.services||[]).includes(category))&&(!term||[p.card_name,p.display_name,p.city,p.state,[p.city,p.state].join(', '),p.cuisine_style,p.professional_title,p.professional_type,p.bio,...(p.service_areas||[]).flatMap(a=>[a.city,a.state,a.city+', '+a.state]),...(p.specialties||[])].join(' ').toLowerCase().includes(term)));
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]">
 <header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 p-4"><SiteBrand/><a href="/talent/join" className="rounded-md bg-[#135dff] px-4 py-3 text-center text-xs font-bold text-white">JOIN TALENT — FREE</a></div></header>
 <div className="mx-auto max-w-7xl px-4 py-8"><p className="text-xs font-bold uppercase tracking-widest text-[#135dff]">The Culinary Exchange</p><h1 className="mt-2 font-serif text-4xl font-black sm:text-5xl">The Roster</h1><p className="mt-3 max-w-2xl">Find independent culinary and hospitality professionals, teams and food businesses.</p>
 <a href="/talent/listing" className="mt-3 inline-block font-bold text-[#135dff] underline">List or manage your services — free</a><form action="/providers" className="my-6 grid gap-3 rounded border border-[#112443] bg-[#fffcf5] p-4 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm font-bold">Service<select name="service" defaultValue={category} className="mt-1 block w-full rounded border border-slate-300 bg-white p-3"><option value="">All services</option>{Object.entries(services).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><label className="text-sm font-bold">Name, role or market<input name="city" defaultValue={single(q.city)} className="mt-1 block w-full rounded border border-slate-300 bg-white p-3"/></label><button className="self-end rounded bg-[#135dff] px-5 py-3 font-bold text-white">Search</button></form>
 {error?<p role="alert">The directory is temporarily unavailable. Please try again shortly.</p>:results.length?<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{results.map(p=><ProviderCard key={p.id} provider={p}/>)}</div>:<p>No matching public professionals. Try another service or market.</p>}
 </div></main>
}
