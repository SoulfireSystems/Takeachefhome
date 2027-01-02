'use client';
import {useEffect,useState,FormEvent} from 'react';
import ServiceAreaEditor from '@/components/service-area-editor';
import SiteBrand from '@/components/site-brand';
import MarketplaceServicePicker from '@/components/marketplace-service-picker';
import {serviceLabel,isMarketplaceService,type MarketplaceService} from '@/lib/chef-request-workspace';
import {STATE_NAMES} from '@/lib/talent-data';
type Listing={id:string;card_number:number;display_name:string;professional_title:string;city:string;state:string;bio:string;services:string[];status:string;owner_paused:boolean};
type Desk={listing:Listing|null;legacy:{id:string;card_number:number;status:string;owner_paused:boolean}[];eligible:boolean;status:string;suggestedServices?:MarketplaceService[];passport:{name:string;title:string;city:string;state:string;bio?:string}};
const empty={name:'',title:'',city:'',state:'',bio:'',services:[] as string[]};
const input='mt-2 block w-full rounded-xl border border-slate-400 bg-white px-3 py-3 text-sm';
const btn='rounded-xl bg-[#135DFF] px-5 py-3 font-bold text-white disabled:opacity-50';
export default function TalentListing(){
 const [desk,setDesk]=useState<Desk|null>(null),[draft,setDraft]=useState(empty),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){setLoading(true);try{
  const r=await fetch('/api/talent/listing',{cache:'no-store'}),v=await r.json();if(!r.ok)throw Error(v.error||'Unable to open your listing.');
  setDesk(v);setDraft(v.listing?{name:v.listing.display_name,title:v.listing.professional_title||'',city:v.listing.city,state:v.listing.state||'',bio:v.listing.bio,services:v.listing.services||[]}:{...empty,...v.passport});setConsent(false);
 }catch(e){setError(e instanceof Error?e.message:'Unable to open listing');setDesk(null)}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 async function save(action:'save'|'publish'|'pause'){
  if(busy)return;setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/talent/listing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...draft,action,confirm_public:consent})}),v=await r.json();if(!r.ok)throw Error(v.error||'Unable to save.');
   await load();setNotice(action==='publish'?'Your service listing was published.':action==='pause'?'Your listing was paused.':'Your listing was saved privately.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to save.')}finally{setBusy(false)}
 }
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();void save('publish')}
 const editable=!!desk?.eligible&&!desk.listing?.owner_paused&&desk.listing?.status!=='rejected'&&!desk.legacy.length;
 return <main className="min-h-screen bg-[#F4EEDF] text-[#101D31]"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between p-5"><SiteBrand talent/><a className="font-bold text-[#135DFF]" href="/talent/home">Talent Home</a></div></header>
 <section className="mx-auto max-w-3xl px-4 py-9"><h1 className="text-4xl font-black">My marketplace listing</h1><p className="mt-3 leading-7">Show customers the services you offer as an independent culinary or hospitality professional or business. Creating a listing and responding to requests are free. Your verified basic Passport is enough to get started; deeper profile and employment preferences can come later.</p>
 {loading&&<p role="status" className="mt-5">Opening your listing…</p>}{error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-lg bg-green-50 p-4 text-green-900">{notice}</p>}
 {!loading&&!desk&&<div className="mt-5 flex flex-wrap gap-4"><a className={btn} href="/talent/home">Open Talent Passport</a><a className="rounded-xl border border-slate-400 bg-white px-5 py-3 font-bold" href="/talent/join">Join Talent — free</a></div>}
 {desk&&<section className="mt-6 space-y-4">
 {desk.legacy.length>0&&<div className="rounded-xl border bg-white p-5"><h2 className="font-bold">You have an existing provider record.</h2><p className="mt-2">We will not create a duplicate or overwrite its information. Contact marketplace support if you need to change that legacy card.</p>{desk.legacy.filter(p=>p.status==='active'&&!p.owner_paused).map(p=><a key={p.id} className="mt-3 block font-bold text-[#135DFF]" href={'/providers/'+p.id}>View card #{p.card_number}</a>)}</div>}
 {!desk.eligible&&<div className="rounded-xl border bg-white p-5"><h2 className="font-bold">Check your basic Passport</h2><p className="mt-2">Current status: {desk.status}. Confirm your basic details or contact support if your membership is under review. Optional employment details are not required for a service listing.</p><a className="mt-3 inline-block font-bold text-[#135DFF]" href="/talent/home">Open my Passport →</a></div>}
 {desk.listing&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-400 bg-white p-4"><div><h2 className="font-bold">Professional Card #{String(desk.listing.card_number).padStart(3,'0')}</h2><p className="text-sm">{desk.listing.owner_paused||desk.listing.status==='rejected'?'Listing restricted':desk.listing.status==='active'?'Published · visible in the Roster':'Private · not visible in the Roster'}</p></div>{desk.listing.status==='active'&&!desk.listing.owner_paused&&<a href={'/providers/'+desk.listing.id} className="font-bold text-[#135DFF]">View public listing →</a>}</div>}
 {editable&&<form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-300 bg-white p-5"><h2 className="text-xl font-black">Publish your services</h2><p className="text-sm leading-6">Only the fields below are published. Your email, phone, private Passport documents and uploaded photos are not published by this form. Do not include contact details in your description.</p>
 <div className="grid gap-4 sm:grid-cols-2"><label className="font-bold text-sm">Professional or business name<input required minLength={2} maxLength={100} className={input} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label className="font-bold text-sm">Role or business title<input required minLength={2} maxLength={100} className={input} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><label className="font-bold text-sm">Service city<input required minLength={2} maxLength={100} className={input} value={draft.city} onChange={e=>setDraft({...draft,city:e.target.value})}/></label><label className="font-bold text-sm">State<select required className={input} value={draft.state} onChange={e=>setDraft({...draft,state:e.target.value})}><option value="">Choose a state</option>{Object.entries(STATE_NAMES).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
 {!desk.listing&&!!desk.suggestedServices?.length&&<section className="rounded-xl border border-[#135DFF] bg-blue-50 p-4"><p className="font-bold">Suggested from your Passport</p><p className="mt-1 text-sm">{desk.suggestedServices.map(serviceLabel).join(' · ')}</p><p className="mt-2 text-xs">Choose these only if you independently offer them to clients. You can adjust your selections below before publishing.</p><button type="button" className="mt-3 rounded-lg border border-[#135DFF] bg-white px-4 py-2 text-sm font-bold text-[#135DFF]" onClick={()=>setDraft(prev=>({...prev,services:Array.from(new Set([...prev.services,...(desk.suggestedServices||[]).filter(isMarketplaceService)]))}))}>Use suggested services</button></section>}
 <MarketplaceServicePicker multiple name="listing-services" selected={draft.services} onChange={services=>setDraft({...draft,services})} legend="Which services do you independently offer?" description="Select only the services clients can hire you or your business to deliver. These choices determine which client requests you can receive. Your Passport roles are separate."/>
 <label className="block text-sm font-bold">About your services<textarea className={input} rows={5} required minLength={20} maxLength={1200} value={draft.bio} onChange={e=>setDraft({...draft,bio:e.target.value})}/></label>
 <label className="flex gap-3 rounded-lg bg-blue-50 p-4 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I confirm these details are accurate and may be shown publicly in The Roster. I offer these services independently and agree to the marketplace rules.</label>
 <div className="flex flex-wrap gap-3"><button disabled={busy||!consent||!draft.services.length} type="submit" className={btn}>{desk.listing?.status==='active'?'Update public listing':'Publish listing — free'}</button><button type="button" disabled={busy} onClick={()=>void save('save')} className="rounded-xl border border-slate-400 px-5 py-3 font-bold">Save privately</button>{desk.listing?.status==='active'&&<button type="button" disabled={busy} onClick={()=>void save('pause')} className="rounded-xl border border-slate-400 px-5 py-3 font-bold">Pause listing</button>}</div>
 </form>}
 {desk.listing?.owner_paused&&<p className="rounded-xl bg-white p-4">This listing has been restricted by marketplace administration. Contact support for review.</p>}
 </section>}
 <ServiceAreaEditor key={desk?.listing?.id||'existing'}/>
 <div className="mt-6 rounded-xl border border-slate-300 bg-white p-5"><h2 className="font-bold">Looking for employment or shifts?</h2><p className="mt-2 text-sm">You do not need a public service listing to apply for work on the Opportunity Board.</p><a className="mt-3 inline-block font-bold text-[#135DFF]" href="/talent/board">Browse work opportunities →</a></div>
 <nav className="mt-6 flex flex-wrap gap-4 text-sm font-bold text-[#135DFF]"><a href="/marketplace-requests?view=inbox">Opportunity inbox</a><a href="/providers">Browse The Roster</a><a href="/rules">Marketplace rules & support</a></nav></section></main>
}


