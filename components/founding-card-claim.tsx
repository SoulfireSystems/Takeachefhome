'use client';
import {useEffect,useState} from 'react';
export default function FoundingCardClaim(){
 const [card,setCard]=useState<{name:string;linked:boolean;claimable:boolean}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(){try{const r=await fetch('/api/talent/admin/founding-card',{cache:'no-store'});if(r.ok)setCard(await r.json())}catch{/* owner desk remains available */}}
 useEffect(()=>{void load()},[]);
 async function claim(){if(!window.confirm('Connect Founding Card #001 to your verified owner account so you can receive service quote requests?'))return;setBusy(true);setError('');try{const r=await fetch('/api/talent/admin/founding-card',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'connect-founding-card-001'})}),data=await r.json();if(!r.ok)throw Error(data.error||'Unable to connect card.');await load();}catch(e){setError(e instanceof Error?e.message:'Unable to connect card.')}finally{setBusy(false)}}
 if(!card)return null;
 return <section className="mt-5 rounded-lg border border-[#173889] bg-white p-4"><h2 className="text-xl font-bold">Founding Card #001</h2><p className="mt-1">{card.name} · {card.linked?'Connected to your owner account':card.claimable?'Not yet connected':'Connected elsewhere or unavailable'}</p>{card.claimable&&<button className="mt-3 rounded-lg bg-[#135dff] px-4 py-3 font-bold text-white" disabled={busy} onClick={()=>void claim()}>{busy?'Connecting…':'Connect my Founding Card'}</button>}{card.linked&&<a className="mt-2 inline-block font-bold underline" href="/marketplace-requests?view=inbox">Open opportunity inbox</a>}{error&&<p role="alert" className="mt-2 text-red-700">{error}</p>}</section>;
}
