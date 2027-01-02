'use client';
import { FormEvent, useEffect, useState } from 'react';
import TalentTurnstile from '@/components/talent-turnstile';
import SiteBrand from '@/components/site-brand';
import { STATE_NAMES, TALENT_CATEGORIES, OPPORTUNITY_TYPES, AVAILABILITY_CHOICES } from '@/lib/talent-data';

import {staffingCampaign} from '@/lib/staffing-campaigns';
const field='mt-1 block w-full rounded-lg border border-[#9caac0] bg-white px-3 py-3 text-[#112443] focus:outline-[#135dff]';
export default function JoinTalent(){
 const [categories,setCategories]=useState<string[]>([]);
 const [campaign,setCampaign]=useState<string|null>(null);
 useEffect(()=>{const q=new URLSearchParams(window.location.search);const ref=staffingCampaign(q.get('ref'));if(ref)setCampaign(ref);if(q.get('category')==='foh'||ref)setCategories(prev=>prev.length?prev:['foh']);},[]);
 const [roles,setRoles]=useState<string[]>([]);
 const [availability,setAvailability]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [saved,setSaved]=useState('');
 const [accountSetup,setAccountSetup]=useState('');
 const [turnstileToken,setTurnstileToken]=useState('');
 const [securityReset,setSecurityReset]=useState(0);
 const roleChoices=Array.from(new Set(TALENT_CATEGORIES.filter(c=>categories.includes(c.id)).flatMap(c=>[...c.roles])));
 const toggleCategory=(id:string)=>{const next=categories.includes(id)?categories.filter(c=>c!==id):[...categories,id];setCategories(next);const allowed=new Set<string>(TALENT_CATEGORIES.filter(c=>next.includes(c.id)).flatMap(c=>[...c.roles]));setRoles(prev=>prev.filter(r=>allowed.has(r)));};
 const toggle=(values:string[],value:string)=>values.includes(value)?values.filter(v=>v!==value):[...values,value];
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setError('');
  if(!categories.length||!roles.length){setError('Select at least one category and role.');return;}
  if(!turnstileToken){setError('Complete the security check first.');return;}
  setBusy(true);
  const f=new FormData(e.currentTarget), v=(k:string)=>String(f.get(k)||'').trim();
  try{
   const res=await fetch('/api/talent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    turnstileToken,account_signup:true,password:String(f.get('password')||''),first_name:v('first_name'),last_name:v('last_name'),professional_name:v('professional_name'),email:v('email'),phone:v('phone'),
    account_type:v('account_type'),talent_categories:categories,roles,city:v('city'),state:v('state'),zip:v('zip'),
    opportunity_types:f.getAll('opportunity_types'),availability,communications_consent:f.get('consent')==='on',
    preferred_contact:'Email',bio:v('bio'),source:'marketplace-studio-join',referral_source:campaign
   })});
   const data=await res.json();if(!res.ok||!data.talent_id)throw Error(data.error||'We could not save your registration. Please try again.');
   setSaved(data.talent_id);setAccountSetup(data.accountSetup||'needs-setup');
   if(data.accountSetup==='ready')location.assign('/talent/activate');
  }catch(e){setError(e instanceof Error?e.message:'Registration could not be saved. Please try again.');}finally{setTurnstileToken('');setSecurityReset(v=>v+1);setBusy(false)}
 }
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]">
 <header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4"><SiteBrand talent/><a href="/talent/home" className="text-sm font-bold">My Talent Passport</a></div></header>
 <section className="mx-auto max-w-2xl px-4 py-10">
 <p className="text-xs font-bold uppercase tracking-widest text-[#135dff]">The Culinary Exchange</p>
 <h1 className="mt-3 font-serif text-4xl font-bold sm:text-5xl">Join the Talent Network</h1>
 <p className="mt-3 leading-7">Create your free Talent Passport. No signup fee, no subscription, no worker application fee and no fee to submit a quote. Create your account today. Add photos, work preferences and a service listing later.</p>
 {saved?<div className="mt-7 rounded-xl border border-green-700 bg-white p-6" role="status"><h2 className="text-2xl font-bold">Your registration is saved.</h2><p className="mt-3">Your Talent ID: <strong>{saved}</strong></p>{accountSetup==='confirm-email'?<><p className="mt-2 font-semibold">Check your inbox to confirm your email.</p><p className="mt-2">Open the confirmation link in this browser. Your account and Passport will connect automatically. You can add photos and work details later.</p><p className="mt-4 text-sm">No email yet? Check spam or <a className="underline" href="/talent/activate">resume account setup</a>.</p></>:accountSetup==='ready'?<p className="mt-2">Opening your Passport…</p>:<><p className="mt-2">Your Passport is saved, but we could not finish sending your account confirmation. Do not register again. Resume your saved registration or sign in if you already have an account.</p><a href="/talent/activate" className="mt-5 inline-block rounded-lg bg-[#135dff] px-5 py-3 font-bold text-white">Set my password and finish registration</a></>}</div>:
 <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl border border-[#173889] bg-[#fffcf5] p-5 sm:p-7">
 <div className="grid gap-4 sm:grid-cols-2"><label>First name<input name="first_name" autoComplete="given-name" required className={field}/></label><label>Last name<input name="last_name" autoComplete="family-name" required className={field}/></label></div>
 <label className="block">How do you work?<select name="account_type" required className={field}><option value="">Choose</option><option>Solo professional</option><option>Business / team</option></select></label>
 <fieldset><legend className="font-bold">Work categories</legend><p className="mt-1 text-sm">Select all that apply.</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{TALENT_CATEGORIES.map(c=><label key={c.id} className="flex items-center gap-2"><input type="checkbox" checked={categories.includes(c.id)} onChange={()=>toggleCategory(c.id)}/>{c.title}</label>)}</div></fieldset>
 <fieldset><legend className="font-bold">Professional roles</legend><p className="mt-1 text-sm">Choose every role that fits your experience. Your first selection is your main profile title; all selected roles are saved.</p>{!categories.length?<p className="mt-2 text-sm text-slate-600">Select your work categories first.</p>:<div className="mt-2 grid gap-2 sm:grid-cols-2">{roleChoices.map(r=><label key={r} className="flex items-center gap-2"><input type="checkbox" checked={roles.includes(r)} onChange={()=>setRoles(prev=>toggle(prev,r))}/>{r}</label>)}</div>}{roles.length>0&&<p className="mt-2 text-sm font-semibold">Selected: {roles.join(', ')}</p>}</fieldset>
 <div className="grid gap-4 sm:grid-cols-2"><label>City<input name="city" required autoComplete="address-level2" className={field}/></label><label>State<select required name="state" className={field}><option value="">Choose</option>{Object.entries(STATE_NAMES).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label></div>
 <div className="grid gap-4 sm:grid-cols-2"><label>Email<input name="email" type="email" autoComplete="email" required className={field}/></label><label>Create password<input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required className={field}/><span className="text-xs">At least 12 characters.</span></label></div>
 <details className="rounded-lg border border-slate-300 p-4"><summary className="cursor-pointer font-bold">Optional contact and work details</summary><div className="mt-4 grid gap-4 sm:grid-cols-2"><label>Business or professional name<input name="professional_name" className={field}/></label><label>ZIP (optional for now)<input name="zip" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{5}(-[0-9]{4})?" className={field}/></label><label>Phone (optional for now)<input name="phone" type="tel" autoComplete="tel" className={field}/></label></div><fieldset className="mt-4"><legend className="font-bold">What opportunities interest you?</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{OPPORTUNITY_TYPES.map(([name])=><label key={name} className="flex items-center gap-2"><input type="checkbox" name="opportunity_types" value={name}/>{name}</label>)}</div></fieldset>
 <fieldset><legend className="font-bold">Availability</legend><p className="mt-1 text-sm">Choose all the schedules you are available for.</p><label className="mt-3 flex items-center gap-2 font-bold"><input type="checkbox" checked={AVAILABILITY_CHOICES.every(a=>availability.includes(a))} onChange={e=>setAvailability(e.target.checked?[...AVAILABILITY_CHOICES]:[])}/>All availability options</label><div className="mt-2 grid gap-2 sm:grid-cols-2">{AVAILABILITY_CHOICES.map(a=><label key={a} className="flex items-center gap-2"><input type="checkbox" checked={availability.includes(a)} onChange={()=>setAvailability(prev=>toggle(prev,a))}/>{a}</label>)}</div></fieldset>
 <label className="block">A little about your work (optional)<textarea name="bio" rows={3} maxLength={1200} className={field}/></label></details>
 <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="consent" required className="mt-1"/> <span>I agree to be contacted about my registration and relevant marketplace opportunities. I have read the <a className="underline" href="/privacy" target="_blank" rel="noreferrer">privacy policy</a> and <a className="underline" href="/rules" target="_blank" rel="noreferrer">marketplace rules</a>.</span></label>
 {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
 <TalentTurnstile onToken={setTurnstileToken} resetVersion={securityReset}/>
 <button type="submit" disabled={busy||!turnstileToken} className="w-full rounded-lg bg-[#135dff] px-5 py-4 font-bold text-white disabled:opacity-60">{busy?'Creating your account…':'Join free'}</button>
 <p className="text-xs">Registration is not a guarantee of approval, assignments or bookings. Already registered? <a className="underline" href="/talent/activate">Finish account setup</a> or <a className="underline" href="/talent/home">open your Talent Passport</a>.</p>
 </form>}
 </section></main>
}
