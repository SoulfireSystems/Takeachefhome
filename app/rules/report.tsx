'use client';
import {FormEvent,useState} from 'react';

export default function MarketplaceReport(){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setNotice('');
  const form=new FormData(e.currentTarget);
  try{
   const response=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'report',target:'platform',type:form.get('type'),details:form.get('details')})});
   if(!response.ok){const d=await response.json();throw Error(d.error||'Sign in to report.');}
   setOpen(false);setNotice('Your report has been sent for review.');
  }catch(e){setNotice(e instanceof Error?e.message:'Unable to send your report.');}finally{setBusy(false);}
 }
 return <div className="mt-4">
  {!open?<button type="button" onClick={()=>setOpen(true)} className="rounded-lg border border-[#173889] px-4 py-2 font-bold">Report / account request</button>:<form onSubmit={submit} className="space-y-3">
   <label className="block">Report type<select name="type" className="mt-1 block w-full rounded border bg-white p-2">{['Fraud','Unsafe workplace','Discrimination','Harassment','Pay changed','Unpaid work','Misleading listing','Illegal activity','Spam','Other'].map(t=><option key={t}>{t}</option>)}</select></label>
   <label className="block">Details<textarea name="details" required maxLength={2000} className="mt-1 block w-full rounded border bg-white p-2" rows={4}/></label>
   <button type="submit" disabled={busy} className="rounded-lg bg-[#135dff] px-4 py-2 font-bold text-white">{busy?'Sending…':'Submit report'}</button> <button type="button" onClick={()=>setOpen(false)} className="px-3 py-2">Cancel</button>
  </form>}
  {notice&&<p role="status" className="mt-2 text-sm">{notice} {open&&<a href="/sign-in?return_to=%2Frules" className="underline">Sign in</a>}</p>}
 </div>;
}
