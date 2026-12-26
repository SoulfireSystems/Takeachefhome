'use client';
import {useEffect,useState,type FormEvent} from 'react';
import BrandLogo from '../brand-logo';
import {accountFetch as fetch} from '../../lib/account-fetch';
import {services,serviceGroups,isClass} from '../service-catalog';
const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const today=()=>new Date().toISOString().slice(0,10);
type Status={id:string;tier:string;cents:number;state:string;checkoutURL:string|null;requestURL:string|null};
async function response(r:Response):Promise<Status>{const v=await r.json() as any;if(!r.ok)throw Error(v.error||'Checkout could not be confirmed.');if(!v||typeof v.id!=='string'||typeof v.state!=='string'||![200,500].includes(v.cents)||!['quote','conversation'].includes(v.tier))throw Error('Could not read checkout status. Refresh and retry.');return v;}
export default function PaidRequest({available,signedIn,initialId,initialService,initialProvider,initialCity,initialState,initialCountry}:{available:boolean;signedIn:boolean;initialId:string;initialService:string;initialProvider:string;initialCity:string;initialState:string;initialCountry:string}){
 const [id,setId]=useState(initialId),[record,setRecord]=useState<Status|null>(null),[working,setWorking]=useState(false),[error,setError]=useState(''),[tier,setTier]=useState('quote'),[flexible,setFlexible]=useState(false);
 const [service,setService]=useState(services.includes(initialService)?initialService:'Private Chef'),[country,setCountry]=useState(initialCountry||'United States');
 const [city,setCity]=useState(initialCity),[state,setState]=useState(states.includes(initialState)?initialState:''),[date,setDate]=useState(''),[guests,setGuests]=useState('2'),[details,setDetails]=useState('');
 useEffect(()=>{if(initialId)return;try{const c=JSON.parse(sessionStorage.getItem('tach.paidquote.context.v1')||'null');if(c&&Date.now()-c.at<3600000&&(!initialService||c.service===initialService)){if(services.includes(c.service))setService(c.service);if(c.city)setCity(c.city);if(states.includes(c.state))setState(c.state);if(c.country)setCountry(c.country);if(c.date)setDate(c.date);if(c.guests)setGuests(String(c.guests));if(c.details)setDetails(c.details);}}catch{}},[initialId,initialService]);
 const returnQuery=new URLSearchParams();if(id)returnQuery.set('id',id);else{if(initialService)returnQuery.set('service',initialService);if(initialProvider)returnQuery.set('provider',initialProvider);if(initialCity)returnQuery.set('city',initialCity);if(initialState)returnQuery.set('state',initialState);if(initialCountry)returnQuery.set('country',initialCountry);}
 const returnTo='/paid-request'+(returnQuery.size?'?'+returnQuery:'');
 async function load(check=false){
  if(!id||!signedIn)return;setWorking(true);setError('');
  try{
   const r=await fetch('/api/paid-quotes'+(check?'':'?id='+encodeURIComponent(id)),check?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'check',id})}:{cache:'no-store'});
   if(r.status===404&&!check){setId('');history.replaceState({},'','/paid-request');setError('No saved payment was found. You can start a new request.');return;}
   setRecord(await response(r));
  }catch(e){setError(e instanceof Error?e.message:'Could not check payment. Try again.');}finally{setWorking(false);}
 }
 useEffect(()=>{if(initialId&&signedIn)void load();},[initialId,signedIn]);
 async function begin(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(working)return;setWorking(true);setError('');
  const f=new FormData(e.currentTarget),next=id||crypto.randomUUID();setId(next);
  try{
   const r=await fetch('/api/paid-quotes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'begin',id:next,tier,data:{service,lane:isClass(service)?'class':'food',city,state:country==='United States'?state:'',country,date:flexible?'':f.get('date'),flexible,guests:Number(f.get('guests')),details:f.get('details'),providerId:initialProvider,consent:f.has('consent'),routingConsent:f.has('consent')}})});
   if(r.status===409||r.status===400){const v=await r.json() as any;throw Error(v.error||'Check the details and retry.');}
   const v=await response(r);setRecord(v);try{sessionStorage.removeItem('tach.paidquote.context.v1');}catch{}history.replaceState({},'','/paid-request?id='+next);
  }catch(e){setError(e instanceof Error?e.message:'Retry the same request.');}finally{setWorking(false);}
 }
 const cost=record?(record.cents/100).toFixed(2):tier==='quote'?'2.00':'5.00';
 const tiers=<fieldset className="quote-options" disabled={!available||working}><legend>Choose your request</legend>
  <label className={tier==='quote'?'quote-choice active':'quote-choice'}><input type="radio" name="tier" checked={tier==='quote'} onChange={()=>setTier('quote')}/><span><strong>$2</strong><b>Quote request</b><small>Receive provider price quotes.</small></span></label>
  <label className={tier==='conversation'?'quote-choice active':'quote-choice'}><input type="radio" name="tier" checked={tier==='conversation'} onChange={()=>setTier('conversation')}/><span><strong>$5</strong><b>Quote + conversation</b><small>Receive quotes and message responding providers.</small></span></label>
 </fieldset>;
 return <div className="lc-app quote-app"><header className="lc-header quote-header"><a href="/" aria-label="Marketplace"><BrandLogo/></a><nav><a href="/providers">Explore services</a><a href="/account">My Account</a></nav></header><main className="quote-main">
  <section className="lc-panel quote-panel"><span className="lc-eyebrow">YOUR TABLE. YOUR TERMS.</span><h1>Request a quote</h1><p>Tell participating culinary professionals what you need. Your platform access fee is separate from the provider's service price.</p>
  {error&&<p role="alert" className="lc-error">{error}</p>}
  {record?<><h2>{record.state==='ROUTED'?'Payment verified':record.state==='REVIEW'?'Payment needs review':record.state==='CREATING'?'Checkout being prepared':'Your secure checkout'}</h2><p><strong>${cost}</strong> · {record.tier==='quote'?'Quote request':'Quote + conversation'}</p>
    {record.state==='ROUTED'?<><p>Your request has been sent to matching providers. A quote or booking is not guaranteed.</p><a className="lc-primary" href={record.requestURL||'/my-request'}>View my request</a></>:record.state==='REVIEW'?<p>Your payment requires owner review. Do not pay again. Keep your request ID: {record.id}.</p>:<><p>We confirm the completed payment directly with Square. Returning from checkout alone does not send your request.</p><div className="quote-actions">{record.checkoutURL&&<a className="lc-primary" href={record.checkoutURL} rel="noreferrer">Pay ${cost} securely with Square</a>}<button type="button" className="lc-secondary" disabled={working} onClick={()=>void load(true)}>{working?'Checking payment…':'Check payment status'}</button></div></>}</>:
  !available&&!id?<>{tiers}<p className="lc-info" role="status">New quote checkout is not available yet. No payment is being collected.</p><a className="lc-secondary" href="/providers">Explore providers</a></>:
  !signedIn?<>{tiers}<p>Sign in to keep your private request and payment status in your account.</p><a className="lc-primary" href={'/sign-in?return_to='+encodeURIComponent(returnTo)}>Sign in or create an account</a></>:
  initialId&&id?<><p>Loading your saved checkout.</p><button className="lc-secondary" type="button" disabled={working} onClick={()=>void load()}>Refresh status</button></>:
  <form onSubmit={begin} className="quote-form">{tiers}
    <label className="lc-field">Service<select value={service} onChange={e=>setService(e.target.value)}>{serviceGroups.map(g=><optgroup key={g.name} label={g.name}>{g.items.map(s=><option key={s}>{s}</option>)}</optgroup>)}</select></label>
    <div className="quote-two"><label className="lc-field">City<input name="city" value={city} onChange={e=>setCity(e.target.value)} required maxLength={120}/></label><label className="lc-field">Country<input name="country" value={country} onChange={e=>setCountry(e.target.value)} required maxLength={120}/></label></div>
    {country==='United States'&&<label className="lc-field">State<select name="state" required value={state} onChange={e=>setState(e.target.value)}><option value="">Select state</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>}
    <div className="quote-two"><label className="lc-field">Preferred date<input name="date" type="date" value={date} onChange={e=>setDate(e.target.value)} min={today()} disabled={flexible} required={!flexible}/></label><label className="lc-field">Guests or participants<input name="guests" type="number" min="1" max="10000" value={guests} onChange={e=>setGuests(e.target.value)} required/></label></div><label><input type="checkbox" checked={flexible} onChange={e=>setFlexible(e.target.checked)}/> Flexible dates</label>
    <label className="lc-field">What do you need?<textarea name="details" value={details} onChange={e=>setDetails(e.target.value)} required minLength={15} maxLength={6000} rows={4} placeholder="Occasion, schedule, menu preferences and essential details"/></label>
    <label><input type="checkbox" name="consent" required/> I agree to share my service requirements with matching providers and to the <a href="/privacy">privacy policy</a>. My private contact information is not published.</label>
    <button className="lc-primary" disabled={working}>{working?'Checking availability…':'Check availability and continue to $'+cost+' checkout'}</button>
    <p className="lc-fine">You will not be sent to checkout if no published provider matches. This is a platform request fee, not a reservation or provider deposit.</p>
  </form>}</section>
  <aside className="quote-other"><h2>Need something different?</h2><a href="/prep-your-shift">Find a Prep Partner</a><a href="/find-crew">Find an event crew</a><a href="/account?section=requests">My requests</a></aside>
 </main></div>;
}
