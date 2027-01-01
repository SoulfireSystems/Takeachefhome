'use client';
import {FormEvent,useState,useEffect,useRef} from 'react';
import TalentTurnstile from '@/components/talent-turnstile';

export default function ActivateForm({email,name,verified,alreadyLinked,autoConnect=false}:{email:string;name:string;verified:boolean;alreadyLinked:boolean;autoConnect?:boolean}){
 const [mode,setMode]=useState<'signup'|'login'>('signup'),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [turnstileToken,setTurnstileToken]=useState(''),[resetVersion,setResetVersion]=useState(0);
 const needsCheck=!verified&&mode==='signup';
 const attempted=useRef(false);
 useEffect(()=>{
  if(!autoConnect||!verified||alreadyLinked||attempted.current)return;
  attempted.current=true;setBusy(true);
  void (async()=>{try{const result=await fetch('/api/talent/activate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const data=await result.json();if(!result.ok||!data.ok)throw Error(data.error||'Could not connect your Passport.');location.assign('/talent/home');}catch(e){setError(e instanceof Error?e.message:'Could not connect your Passport.');setBusy(false);}})();
 },[autoConnect,verified,alreadyLinked]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||(needsCheck&&!turnstileToken))return;setBusy(true);setError('');setNotice('');
  try{
   const r=await fetch(verified?'/api/talent/activate':'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(verified?{}:{action:mode,name,email,password,returnTo:'/talent/activate',turnstileToken})});
   const d=await r.json();setPassword('');if(!r.ok)throw Error(d.error||'Account setup could not be completed. Your Passport is saved.');
   if(verified&&d.ok){location.assign('/talent/home');return;}
   if(d.next){location.assign('/talent/activate');return;}
   setNotice(d.message||'Check your inbox for your confirmation link, then return here in the same browser to finish.');
  }catch(e){setPassword('');setError(e instanceof Error?e.message:'Account setup could not be completed. Your Passport is saved.');}
  finally{if(needsCheck){setTurnstileToken('');setResetVersion(v=>v+1);}setBusy(false);}
 }
 if(alreadyLinked)return <a href="/talent/home" className="mt-5 inline-block rounded bg-[#135dff] px-5 py-3 font-bold text-white">Open my connected Passport</a>;
 return <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-[#173889] bg-[#fffcf5] p-5">
  <p className="font-bold break-words">{email}</p>
  {verified?<p>Your email is verified. Connect this account to your existing Passport. No new profile will be created.</p>:<>
  <p className="text-sm">{mode==='signup'?'Choose your password. Confirm your email using the link sent to your inbox; then return here using the same browser.':'Use your existing account password.'}</p>
  <label className="block">{mode==='signup'?'Choose password (at least 12 characters)':'Password'}<input type="password" required minLength={mode==='signup'?12:1} maxLength={128} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 block w-full rounded border border-slate-400 p-3"/></label>
  {needsCheck&&<TalentTurnstile action="account_signup" onToken={setTurnstileToken} resetVersion={resetVersion}/>}
  </>}
  {notice&&<p role="status" className="rounded bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
  {error&&<p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-900">{error}</p>}
  <button disabled={busy||(needsCheck&&!turnstileToken)} type="submit" className="w-full rounded bg-[#135dff] px-5 py-3 font-bold text-white disabled:opacity-60">{busy?'Please wait…':verified?'Connect my saved Passport':mode==='signup'?'Create my password and account':'Sign in and connect'}</button>
  {!verified&&<div className="flex flex-wrap gap-3 text-sm font-bold"><button type="button" disabled={busy} className="underline" onClick={()=>{setMode(mode==='signup'?'login':'signup');setPassword('');setTurnstileToken('');setResetVersion(0);setError('');setNotice('')}}>{mode==='signup'?'Already have an account? Sign in':'Create an account instead'}</button><a className="underline" href="/forgot-password">Forgot your password?</a></div>}
 </form>;
}
