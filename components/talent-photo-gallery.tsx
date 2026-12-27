'use client';
import {useEffect,useState,useRef} from 'react';
type Media={portrait:boolean;brandPortrait:string|null;count:number;max:number};
export default function TalentPhotoGallery({connected}:{connected:boolean}){
 const [media,setMedia]=useState<Media|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[stamp,setStamp]=useState(0);
 const portrait=useRef<HTMLInputElement>(null),portfolio=useRef<HTMLInputElement>(null);
 async function load(){const r=await fetch('/api/talent/media',{cache:'no-store'});if(!r.ok)throw Error('Could not load your photos.');setMedia(await r.json());setStamp(Date.now());}
 useEffect(()=>{if(connected)load().catch(e=>setNotice(e.message));},[connected]);
 async function upload(kind:'headshot'|'portfolio',files:FileList|null){if(!files?.length||busy)return;setBusy(true);setNotice('');let saved=0;
  try{for(const file of Array.from(files)){if(file.size>4*1024*1024)throw Error(file.name+' is larger than 4 MB. Choose a smaller image.');const f=new FormData();f.append('kind',kind);f.append('file',file);const r=await fetch('/api/talent/media',{method:'POST',body:f});const v=await r.json();if(!r.ok)throw Error(v.error||'Upload failed.');saved++;}
   setNotice(saved+' photo'+(saved===1?'':'s')+' saved.');
  }catch(e){setNotice((saved?saved+' saved. ':'')+(e instanceof Error?e.message:'Upload failed.'));}
  finally{await load().catch(()=>{});setBusy(false);if(portrait.current)portrait.current.value='';if(portfolio.current)portfolio.current.value='';}
 }
 return <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm" aria-label="Passport photos"><h2 className="text-2xl font-black">Portrait & work portfolio</h2><p className="mt-2 text-sm leading-6 text-slate-600">Show your face, your dishes, events, kitchen work and professional projects. Only upload photos you have permission to share. These photos stay private to your Passport and the marketplace owner during beta.</p>
 {!connected?<p className="mt-4 text-sm"><a className="font-bold text-[#135DFF] underline" href="/talent/activate">Finish account setup</a> before uploading photos.</p>:<>
 {notice&&<p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm" role="status">{notice}</p>}
 <div className="mt-5 grid gap-6 sm:grid-cols-2"><div><h3 className="font-bold">Professional portrait</h3>{media?.portrait&&<img className="my-3 h-40 w-32 rounded-xl object-cover" src={media.brandPortrait||'/api/talent/media?kind=headshot&t='+stamp} alt="Your professional portrait"/>}<label className="mt-3 block text-sm font-semibold">Choose or replace portrait<input ref={portrait} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>void upload('headshot',e.target.files)} className="mt-2 block w-full text-sm"/></label></div><div><h3 className="font-bold">Work & portfolio photos</h3><p className="mt-2 text-sm text-slate-600">{media?.count??0} / 12 photos · JPG, PNG or WEBP · 4 MB each</p><label className="mt-3 block text-sm font-semibold">Add photos of your work<input ref={portfolio} type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy||!media||media.count>=12} onChange={e=>void upload('portfolio',e.target.files)} className="mt-2 block w-full text-sm"/></label></div></div>
 {busy&&<p className="mt-3 text-sm" role="status">Saving your photos…</p>}
 {!!media?.count&&<div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({length:media.count},(_,i)=><img key={i} src={'/api/talent/media?kind=portfolio&index='+i+'&t='+stamp} className="aspect-square w-full rounded-xl object-cover" alt={'Portfolio photo '+(i+1)}/>)}</div>}
 </>}
 </section>;
}
