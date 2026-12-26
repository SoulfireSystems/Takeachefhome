'use client';
import {accountFetch as fetch} from '../lib/account-fetch';
import {useEffect,useState} from 'react';
type Summary={name:string;talentId:string;role:string;city:string;state:string;completion:number};
type LinkState={available:boolean;linked:Summary|null;pending:{challenge:string;summary:Summary}|null};
export default function LinkedPassportPanel(){
 const [data,setData]=useState<LinkState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const r=await fetch('/api/passport-link',{cache:'no-store'}),v:any=await r.json();if(!r.ok)throw Error(v.error);setData(v);}
 useEffect(()=>{let active=true;fetch('/api/passport-link',{cache:'no-store'}).then(async r=>{const v:any=await r.json();if(!r.ok)throw Error(v.error);if(active)setData(v);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 async function act(action:string,challenge?:string){setBusy(true);setError('');try{
  const r=await fetch('/api/passport-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,challenge})}),v:any=await r.json();if(!r.ok)throw Error(v.error);
  if(action==='start'){if(!/^https:\/\/www\.takeachefhome\.com\/talent\/connect\?challenge=[a-f0-9]{64}$/.test(v.url))throw Error('We could not open your Passport.');window.location.assign(v.url);return;}
  if(action==='open'){
   if(v.formAction!=='https://www.takeachefhome.com/api/talent/marketplace/sign-in'||!(/^[a-f0-9]{64}$/).test(v.ticket))throw Error('We could not open your Passport.');
   const form=document.createElement('form');form.method='post';form.action=v.formAction;const input=document.createElement('input');input.type='hidden';input.name='ticket';input.value=v.ticket;form.appendChild(input);document.body.appendChild(form);form.submit();return;
  }
  await load();
 }catch(e:any){setError(e.message);}finally{setBusy(false);}}
 const pending=data?.pending?.summary,linked=data?.linked;
 return <section className="lc-panel"><span className="lc-eyebrow">YOUR TALENT NETWORK</span><h3>Talent Passport</h3>{error&&<p className="lc-error" role="alert">{error}</p>}{!data&&!error&&<p role="status">Opening your Passport connection…</p>}
 {data&&(linked?<><p><strong>{linked.name}</strong><br/>{linked.role} · {[linked.city,linked.state].filter(Boolean).join(', ')}</p><p className="lc-fine">{linked.talentId} · Connected to this TakeaChefHome account. Your original Passport stays in place.</p><button className="lc-primary" disabled={busy||!data.available} onClick={()=>act('open')}>{busy?'Opening…':'Open my Talent Passport'}</button></>:pending?<><p>Connect <strong>{pending.name}</strong> ({pending.role}, {pending.city}, {pending.state}) to this account?</p><p>Your original profile stays in place. This connection lets you return through My Account on another device. It does not publish your profile or approve your credentials.</p><div className="quick"><button className="lc-primary" disabled={busy} onClick={()=>act('confirm',data.pending!.challenge)}>Confirm this is my Passport</button><button className="lc-secondary" disabled={busy||!data.available} onClick={()=>act('start')}>Choose a different Passport</button></div></>:<><p>Connect the Talent Passport you created at TakeaChefHome.com. You can then return through your TakeaChefHome account from another device.</p><button className="lc-secondary" disabled={busy||!data.available} onClick={()=>act('start')}>{busy?'Opening…':'Connect or create my Passport'}</button></>)}
 {data&&!data.available&&<p className="lc-fine">Passport linking is temporarily unavailable. Your saved profiles are unchanged.</p>}</section>;
}
