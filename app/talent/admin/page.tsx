'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import FoundingCardClaim from '@/components/founding-card-claim';

type Talent={talent_id:string;first_name:string;last_name:string;professional_name?:string|null;email:string;phone:string;primary_role:string;secondary_roles?:string[];city:string;state:string;application_status:string;profile_completion:number;account_connected:boolean;available_now:boolean;created_at:string;can_moderate:boolean};

export default function TalentAdminPage(){
 const [records,setRecords]=useState<Talent[]>([]),[search,setSearch]=useState(''),[removed,setRemoved]=useState(false),[loading,setLoading]=useState(true),[working,setWorking]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loaded,setLoaded]=useState(false);
 async function load(){setLoading(true);setError('');try{
  const res=await fetch('/api/talent/admin',{cache:'no-store',credentials:'same-origin'}),data=await res.json();
  if(!res.ok)throw Error(res.status===401?'Sign in with your owner account to manage Talent.':data.error||'Unable to load records.');
  setRecords(data.talent||[]);setLoaded(true);
 }catch(e){setRecords([]);setLoaded(false);setError(e instanceof Error?e.message:'Unable to load records.');}finally{setLoading(false);}}
 useEffect(()=>{void load()},[]);
 async function moderate(t:Talent){
  const restoring=t.application_status==='REMOVED',action=restoring?'restore':'remove';
  if(!window.confirm(restoring?'Restore '+t.first_name+' '+t.last_name+' for review? They will not be automatically published.':'Remove '+t.first_name+' '+t.last_name+' ('+t.talent_id+') from the Talent Network? Their record will be retained for review.'))return;
  setWorking(t.talent_id);setError('');setNotice('');
  try{const response=await fetch('/api/talent/admin',{method:'PATCH',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({talent_id:t.talent_id,action,expected_status:t.application_status})});const data=await response.json();if(!response.ok)throw Error(data.error||'Unable to update profile.');setRecords(current=>current.map(x=>x.talent_id===t.talent_id?{...x,application_status:data.application_status,available_now:false}:x));setNotice(restoring?'Profile restored for review.':'Profile removed from the Talent Network.');}
  catch(e){setError(e instanceof Error?e.message:'Unable to update profile.');}finally{setWorking('');}
 }
 const q=search.trim().toLowerCase(),active=records.filter(t=>t.application_status!=='REMOVED'),archive=records.filter(t=>t.application_status==='REMOVED'),visible=(removed?archive:active).filter(t=>!q||[t.first_name,t.last_name,t.professional_name,t.email,t.talent_id,t.city,t.state,t.primary_role].filter(Boolean).join(' ').toLowerCase().includes(q));
 return <main className="min-h-screen bg-[#F7F5F0] text-[#112443]"><header className="border-b border-slate-300 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5"><Link href="/account" className="font-black text-[#135DFF]">TakeaChefHome.com</Link><Link href="/account" className="text-sm font-bold underline">My Account</Link></div></header><section className="mx-auto max-w-6xl px-4 py-8">
 <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-black">Talent Administration</h1><p className="mt-2">Manage network membership. Only signed-in owners can remove or restore profiles.</p></div><div className="flex flex-wrap gap-2"><Link href="/talent/board-admin" className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-bold">Opportunity Board</Link><button onClick={()=>void load()} disabled={loading||!!working} className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-bold">Refresh</button></div></div>
 {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-lg bg-emerald-50 p-4 text-emerald-900">{notice}</p>}
 {!loaded&&!loading&&<Link href="/sign-in?return_to=%2Ftalent%2Fadmin" className="mt-4 inline-block rounded-lg bg-[#135DFF] px-5 py-3 font-bold text-white">Sign in to My Account</Link>}
 {loading&&<p role="status" className="mt-4">Loading Talent records…</p>}
 {loaded&&<><div className="mt-4"><Link href="/account/square-sandbox" className="inline-block rounded-lg border border-slate-300 bg-white px-4 py-3 font-bold">Square sandbox payment test →</Link></div><FoundingCardClaim/><div className="mt-6 flex flex-wrap gap-2"><button aria-pressed={!removed} onClick={()=>setRemoved(false)} className={(!removed?'bg-[#135DFF] text-white':'bg-white border border-slate-300')+' rounded-lg px-4 py-3 font-bold'}>Network ({active.length})</button><button aria-pressed={removed} onClick={()=>setRemoved(true)} className={(removed?'bg-[#135DFF] text-white':'bg-white border border-slate-300')+' rounded-lg px-4 py-3 font-bold'}>Removed ({archive.length})</button></div>
 <label className="mt-4 block font-semibold">Search Talent<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, email, role, city or Talent ID" className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-4 py-3"/></label>
 <p className="mt-3 text-sm text-slate-600">{visible.length} profiles · latest 500. Removed profiles are retained privately and cannot access Talent services. Restore returns them to review.</p>
 <div className="mt-5 grid gap-4 sm:grid-cols-2">{visible.map(t=><article key={t.talent_id} className="rounded-xl border border-slate-300 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-600">{t.application_status}</p><h2 className="mt-2 text-xl font-black">{t.professional_name||t.first_name+' '+t.last_name}</h2><p className="mt-1">{t.primary_role} · {t.city}, {t.state}</p><p className="mt-2 break-all text-sm">{t.email}<br/>{t.phone}</p><p className="mt-2 text-sm text-slate-600">{t.talent_id} · {t.profile_completion}% complete · {t.account_connected?'Account connected':'Awaiting account activation'}</p><p className="mt-1 text-sm text-slate-600">Registered {new Date(t.created_at).toLocaleDateString()}</p>
 {t.can_moderate?<button type="button" disabled={!!working} onClick={()=>void moderate(t)} className={'mt-4 rounded-lg border px-4 py-3 font-bold disabled:opacity-50 '+(removed?'border-blue-700 text-blue-800':'border-red-700 text-red-800')}>{working===t.talent_id?'Saving…':removed?'Restore for review':'Remove profile'}</button>:<p className="mt-4 text-sm text-slate-600">Protected profile or active assignment.</p>}</article>)}</div>{!visible.length&&<p className="mt-6">No matching profiles.</p>}
 </>}
 </section></main>;
}
