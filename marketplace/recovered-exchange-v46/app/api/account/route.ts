import {isMarketplaceSubmission} from '../../../lib/marketplace-origin';
import {env} from 'cloudflare:workers';
import {getAccountUser} from '../../account-auth';
import {accountProfile,requestAccount,secretHash} from '../../../lib/site-account';
import {accountInquiries} from '../../../lib/account-inquiries';
export const dynamic='force-dynamic';
const out=(v:any,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const rows=async(db:any,q:string,...a:any[])=>((await db.prepare(q).bind(...a).all()).results||[]);
const unpack=(r:any)=>r?{...JSON.parse(r.data||'{}'),...r,data:undefined}:null;
export async function GET(){try{
 const user=await getAccountUser();if(!user)return out({user:null});
 if(!env.DB)throw Error('We could not open your account. Please try again.');const db=env.DB;
 const profile=await accountProfile(db,user),id=user.userId;
 const [leads,provider,partner,worker,operator,messages,otherRequests,workMessages]=await Promise.all([
  rows(db,'SELECT l.id,l.stage,l.data,l.created,l.updated FROM captured_leads l JOIN lead_accounts a ON a.lead_id=l.id WHERE a.user_id=? ORDER BY l.updated DESC LIMIT 200',id),
  db.prepare('SELECT * FROM provider_profiles WHERE owner=?').bind(id).first(),db.prepare('SELECT * FROM prep_partners WHERE owner=?').bind(id).first(),
  db.prepare('SELECT * FROM worker_profiles WHERE user_id=?').bind(id).first(),db.prepare('SELECT * FROM operator_profiles WHERE user_id=?').bind(id).first(),
  rows(db,'SELECT * FROM exchange_messages WHERE sender=? OR recipient=? ORDER BY created DESC,rowid DESC LIMIT 300',id,id),
  rows(db,"SELECT * FROM customer_requests WHERE owner=? AND (json_extract(data,'$.sourceLead') IS NULL) ORDER BY updated DESC LIMIT 200",id),
  rows(db,"SELECT * FROM records WHERE kind='message' AND (owner=? OR target=?) ORDER BY created DESC LIMIT 300",id,id)
 ]);
 const requests=leads.map((r:any)=>{const d=JSON.parse(r.data);return {id:r.id,stage:r.stage,service:d.service,city:d.city,state:d.state,date:d.date,flexible:d.flexible,lane:d.lane,updated:r.updated};});
 for(const r of otherRequests){const d=JSON.parse(r.data);requests.push({id:r.id,stage:r.status,service:d.service,city:d.city,state:d.state,date:d.date,flexible:d.flexible,lane:'food',updated:r.updated,legacy:true} as any);}
 requests.sort((a:any,b:any)=>b.updated.localeCompare(a.updated));
 const threads:any[]=[];const seen=new Set();
 for(const m of messages){const peer=m.sender===id?m.recipient:m.sender,key=m.thread+':'+peer;if(seen.has(key))continue;seen.add(key);
  const p=await db.prepare('SELECT data FROM provider_profiles WHERE owner=?').bind(peer).first<any>();
  const label=p?JSON.parse(p.data).business||JSON.parse(p.data).name:'Marketplace member';
  const request=unpack(await db.prepare('SELECT * FROM customer_requests WHERE id=?').bind(m.thread).first());
  if(request&&!['OPEN','BOOKED','COMPLETED'].includes(request.status))continue;
  const prep=unpack(await db.prepare('SELECT * FROM prep_orders WHERE id=?').bind(m.thread).first());
  const ownLead=request?.sourceLead&&requests.some((r:any)=>r.id===request.sourceLead)?request.sourceLead:null;
  threads.push({id:key,thread:m.thread,peer,name:label,title:request?.service||prep?.title||'Your conversation',requestId:ownLead,messages:messages.filter((x:any)=>x.thread===m.thread&&(x.sender===peer||x.recipient===peer)).reverse().map((x:any)=>({id:x.id,from:x.sender===id?'You':label,text:x.text,created:x.created}))});
 }
 // A routed inquiry or quote is a conversation even without a separate chat message.
 for(const inquiry of await accountInquiries(db,id,requests)){
  const existing=threads.find(t=>t.id===inquiry.id);
  if(existing)Object.assign(existing,{...inquiry,messages:existing.messages});
  else threads.push(inquiry);
 }
 const workSeen=new Set();
 for(const m of workMessages){const payload=JSON.parse(m.data||'{}'),peer=m.owner===id?m.target:m.owner,key='work:'+payload.shift+':'+peer;if(!payload.shift||workSeen.has(key))continue;workSeen.add(key);
  const person=await db.prepare('SELECT name FROM users WHERE id=?').bind(peer).first<any>();
  const work=unpack(await db.prepare('SELECT * FROM shifts WHERE id=?').bind(payload.shift).first());
  threads.push({id:key,kind:'work',thread:payload.shift,peer,name:person?.name||'Crew member',title:work?.title||'Work conversation',requestId:null,messages:workMessages.filter((x:any)=>{const d=JSON.parse(x.data||'{}');return d.shift===payload.shift&&(x.owner===peer||x.target===peer);}).reverse().map((x:any)=>({id:x.id,from:x.owner===id?'You':person?.name||'Crew member',text:JSON.parse(x.data||'{}').text||'',created:x.created}))});
 }
 threads.sort((a,b)=>String(b.messages.at(-1)?.created||b.updated||'').localeCompare(String(a.messages.at(-1)?.created||a.updated||'')));
 return out({user:profile,requests,threads,provider:unpack(provider),partner:unpack(partner),worker:unpack(worker),operator:unpack(operator)});
}catch(e:any){return out({error:'We could not open your account right now. Please try again.'},500);}}
export async function POST(req:Request){try{
 if(!isMarketplaceSubmission(req))return out({error:'Please make this change from your account.'},403);
 const user=await getAccountUser();if(!user)return out({error:'Sign in to TakeaChefHome to continue.'},401);
 if(!env.DB)throw Error('We could not save your account. Please try again.');const db=env.DB;
 const raw=await req.text();if(raw.length>5000)throw Error('That update is too long.');const b=JSON.parse(raw),stamp=new Date().toISOString();
 await accountProfile(db,user);
 if(b.action==='profile'){
  const name=String(b.name||'').trim(),phone=String(b.phone||'').trim(),city=String(b.city||'').trim(),state=String(b.state||'').trim();
  if(name.length<2||name.length>120||phone.length>40||city.length>120||state.length>2)throw Error('Check your name and contact details.');
  const settings=JSON.stringify({phone,city,state});
  await db.batch([db.prepare('UPDATE site_accounts SET name=?,settings=?,updated=? WHERE id=?').bind(name,settings,stamp,user.userId),db.prepare('INSERT INTO users VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name').bind(user.userId,name,stamp)]);
 }else if(b.action==='claim'){
  const id=String(b.id||''),key=req.headers.get('X-Request-Key')||'';
  const lead=await db.prepare('SELECT * FROM captured_leads WHERE id=?').bind(id).first<any>();
  if(!lead||key.length<32||await secretHash(key)!==lead.token_hash)throw Error('Open the original private request link to save it to your account.');
  const owner=await requestAccount(db,id);if(owner&&owner.user_id!==user.userId)throw Error('This request is already connected to another account.');
  const synthetic='intake:'+id;
  await db.batch([
   db.prepare('INSERT OR IGNORE INTO lead_accounts VALUES (?,?,?)').bind(id,user.userId,stamp),
   db.prepare('UPDATE captured_leads SET token_hash=?,updated=? WHERE id=? AND EXISTS (SELECT 1 FROM lead_accounts WHERE lead_id=? AND user_id=?)').bind(await secretHash(crypto.randomUUID()+crypto.randomUUID()),stamp,id,id,user.userId),
   db.prepare('UPDATE customer_requests SET owner=?,updated=? WHERE id=? AND owner=? AND EXISTS (SELECT 1 FROM lead_accounts WHERE lead_id=? AND user_id=?)').bind(user.userId,stamp,'intake-'+id,synthetic,id,user.userId),
   db.prepare('UPDATE exchange_messages SET sender=CASE WHEN sender=? THEN ? ELSE sender END,recipient=CASE WHEN recipient=? THEN ? ELSE recipient END WHERE thread=? AND EXISTS (SELECT 1 FROM lead_accounts WHERE lead_id=? AND user_id=?)').bind(synthetic,user.userId,synthetic,user.userId,'intake-'+id,id,user.userId)
  ]);
  const claimed=await requestAccount(db,id);if(claimed.user_id!==user.userId)throw Error('This request is already connected to another account.');
 }else throw Error('Choose an account action.');
 return out({ok:true});
}catch(e:any){return out({error:e.message},400);}}
