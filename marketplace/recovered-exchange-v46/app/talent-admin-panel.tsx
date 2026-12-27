'use client';
import {accountFetch} from '../lib/account-fetch';
import {useCallback,useEffect,useState} from 'react';
import {RefreshCw,Search} from 'lucide-react';

type Talent={talent_id:string;first_name:string;last_name:string;professional_name?:string|null;email:string;phone:string;primary_role:string;secondary_roles?:string[];city:string;state:string;opportunity_types?:string[];available_now:boolean;application_status:string;profile_completion:number;account_connected:boolean;verification_status:string;created_at:string;has_portrait?:boolean;brand_portrait?:string|null;portfolio_count?:number;can_moderate?:boolean};

export default function TalentAdminPanel(){
 const [records,setRecords]=useState<Talent[]>([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[available,setAvailable]=useState(false),[expanded,setExpanded]=useState<string|null>(null),[removed,setRemoved]=useState(false),[working,setWorking]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{setBusy(true);setError('');try{
  const response=await accountFetch('/api/talent/admin',{cache:'no-store',credentials:'same-origin'});
  if(!response.ok)throw Error(response.status===401||response.status===403?'Your owner session could not be verified. Sign out and sign in again with your master account.':'Talent records are temporarily unavailable. Try refreshing.');
  const result=await response.json();if(!Array.isArray(result.talent))throw Error('Talent records are temporarily unavailable.');
  setRecords(result.talent);setLoaded(true);
 }catch(e){setRecords([]);setLoaded(false);setError(e instanceof Error?e.message:'Unable to load Talent.');}finally{setBusy(false);}},[]);
 useEffect(()=>{void load();},[load]);
 async function moderate(t:Talent){
  const restoring=t.application_status==='REMOVED',action=restoring?'restore':'remove';
  if(!window.confirm(restoring?'Restore '+t.first_name+' '+t.last_name+' for review?':'Remove '+t.first_name+' '+t.last_name+' ('+t.talent_id+') from the Talent Network? The profile will be retained privately.'))return;
  setWorking(t.talent_id);setError('');setNotice('');
  try{const response=await accountFetch('/api/talent/admin',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({talent_id:t.talent_id,action,expected_status:t.application_status})});const data=await response.json();if(!response.ok)throw Error(data.error||'Unable to update profile.');setRecords(current=>current.map(x=>x.talent_id===t.talent_id?{...x,application_status:data.application_status,available_now:false}:x));setNotice(restoring?'Profile restored for review.':'Profile removed from the Talent Network.');}catch(e){setError(e instanceof Error?e.message:'Unable to update profile.');}finally{setWorking('');}
 }
 const q=search.trim().toLowerCase(),statuses=Array.from(new Set(records.filter(t=>t.application_status!=='REMOVED').map(t=>t.application_status))).sort();
 const filtered=records.filter(t=>(removed?t.application_status==='REMOVED':t.application_status!=='REMOVED')&&(!status||t.application_status===status)&&(!available||t.available_now)&&(!q||[t.first_name,t.last_name,t.professional_name,t.email,t.talent_id,t.city,t.state,t.primary_role,...(t.secondary_roles||[])].filter(Boolean).join(' ').toLowerCase().includes(q)));
 return <section aria-label="Talent Administration">
  <div className="ah-section-heading"><div><span className="lc-eyebrow">OWNER ONLY</span><h2>Talent Administration</h2><p>View registrations, account activation and membership status.</p></div><button className="lc-secondary" disabled={busy} onClick={()=>void load()}><RefreshCw size={15}/> Refresh</button></div>
  {error&&<p className="lc-error" role="alert">{error}</p>}
  {notice&&<p role="status">{notice}</p>}
  {!loaded&&!error&&<p role="status">Opening Talent records…</p>}
  {loaded&&<>
   <div className="lc-metrics">{[[records.length,'Talent Passports'],[records.filter(t=>t.account_connected).length,'Connected accounts'],[records.filter(t=>t.application_status==='ACTIVE'||t.application_status==='APPROVED').length,'Active / approved'],[records.filter(t=>t.application_status==='REVIEWING'||t.application_status==='READY FOR REVIEW').length,'Review status']].map(([n,label])=><div key={label}><strong>{n}</strong><span>{label}</span></div>)}</div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'16px 0'}}><button className={removed?'lc-secondary':'lc-primary'} onClick={()=>{setRemoved(false);setStatus('');setAvailable(false)}}>Network ({records.filter(t=>t.application_status!=='REMOVED').length})</button><button className={removed?'lc-primary':'lc-secondary'} onClick={()=>{setRemoved(true);setStatus('');setAvailable(false)}}>Removed ({records.filter(t=>t.application_status==='REMOVED').length})</button></div>
   <div className="lc-desk-tools"><label className="lc-search"><Search size={18}/><input aria-label="Search Talent" placeholder="Name, role, city, email or Talent ID" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Filter application status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div>
   <label className="lc-field" style={{display:'flex',flexDirection:'row',alignItems:'center',gap:8}}><input style={{width:'auto'}} type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/> Available now only</label>
   <p className="lc-fine">{filtered.length} of {records.length} records · latest 500 maximum. Membership is separate from credential verification and public listing approval.</p>
   {filtered.length===0?<div className="lc-panel"><h3>No matching Talent records</h3></div>:<div className="ah-profile-grid">{filtered.map(t=><article className="lc-panel" key={t.talent_id}>
    {t.has_portrait&&<img loading="lazy" src={t.brand_portrait||'/api/talent/media?kind=headshot&talentId='+encodeURIComponent(t.talent_id)} alt="Professional portrait" style={{width:80,height:100,objectFit:'cover',borderRadius:8,marginBottom:10}}/>}<span className="ah-status">{t.application_status}</span><h3>{t.professional_name||[t.first_name,t.last_name].join(' ')}</h3>
    <p>{[t.primary_role,...(t.secondary_roles||[])].filter(Boolean).join(' · ')}<br/>{[t.city,t.state].filter(Boolean).join(', ')}</p>
    <p className="lc-fine">{t.talent_id} · {t.profile_completion}% complete · {t.account_connected?'Account connected':'Awaiting account activation'}</p>
    <p>{t.email}<br/>{t.phone}</p><p className="lc-fine">Credentials: {t.verification_status||'Not verified'}{t.available_now?' · Available now':''}<br/>Registered {new Date(t.created_at).toLocaleDateString()}</p>
    {!!t.opportunity_types?.length&&<p className="lc-fine">{t.opportunity_types.join(' · ')}</p>}<p className="lc-fine">{t.portfolio_count||0} work / portfolio photos</p>{!!t.portfolio_count&&<><button className="lc-secondary" onClick={()=>setExpanded(expanded===t.talent_id?null:t.talent_id)}>{expanded===t.talent_id?'Hide portfolio':'View portfolio'}</button>{expanded===t.talent_id&&<div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,marginTop:12}}>{Array.from({length:t.portfolio_count},(_,i)=><a key={i} href={'/api/talent/media?kind=portfolio&index='+i+'&talentId='+encodeURIComponent(t.talent_id)} target="_blank" rel="noreferrer"><img loading="lazy" src={'/api/talent/media?kind=portfolio&index='+i+'&talentId='+encodeURIComponent(t.talent_id)} alt={'Work photo '+(i+1)} style={{width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:8}}/></a>)}</div>}</>}
    {t.can_moderate&&<button type="button" className="lc-secondary" style={{marginTop:12,color:removed?'#135DFF':'#a11a1a'}} disabled={!!working||busy} onClick={()=>void moderate(t)}>{working===t.talent_id?'Saving…':removed?'Restore for review':'Remove profile'}</button>}
   </article>)}</div>}
  </>}
 </section>;
}
