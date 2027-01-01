'use client';
import {useState,type FormEvent} from 'react';
export default function RecoverForm(){
 const [talentId,setTalentId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  try{
   const r=await fetch('/api/talent/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({talentId})});
   const data=await r.json();if(!r.ok||!data.ok)throw Error(data.error||'Recovery could not be completed.');
   location.assign('/talent/home');
  }catch(e){setError(e instanceof Error?e.message:'Recovery could not be completed.');}finally{setBusy(false);}
 }
 return <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-[#173889] bg-[#fffcf5] p-5">
  <p className="font-bold">Recover your saved registration</p><p className="text-sm leading-6">Enter the Talent ID from your original registration confirmation. Your verified account must use the same email address. This connects your existing Passport, not a new profile.</p>
  <label className="block font-bold">Talent ID<input required maxLength={12} autoCapitalize="characters" autoComplete="off" value={talentId} onChange={e=>setTalentId(e.target.value)} placeholder="TCH-1234ABCD" className="mt-1 block w-full rounded border border-slate-400 p-3"/></label>
  {error&&<p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-900">{error}</p>}
  <button type="submit" disabled={busy} className="w-full rounded bg-[#135dff] px-5 py-3 font-bold text-white disabled:opacity-60">{busy?'Connecting…':'Recover my saved Passport'}</button>
  <p className="text-xs leading-5">If you cannot find your ID, or your registration contains private documents or has been reviewed, contact marketplace support for ownership verification.</p>
 </form>;
}
