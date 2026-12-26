import {conversationAllowed,quoteEntitlement} from '../../../lib/platform-quotes';
import {isMarketplaceSubmission} from '../../../lib/marketplace-origin';
import {boundedJSON,protectSubmission,SubmissionError} from '../../../lib/submission-safety';
import {env} from 'cloudflare:workers';
import {isSiteAdmin,requestAccount,accountProfile} from '../../../lib/site-account';
import {getAccountUser} from '../../account-auth';
import {leadInput,validateComplete,checkoutURL,money,stages,paymentSummary} from '../../../lib/lead-rules';
import {intakeOwner,intakeRequest,intakeThread,recipientStatements} from '../../../lib/request-routing';
export const dynamic='force-dynamic';
const reply=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
const db=()=>{if(!env.DB)throw Error('We could not save your request right now. Please try again.');return env.DB;};
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const all=async(q:string,...args:any[])=>((await db().prepare(q).bind(...args).all()).results as any[]);
const one=async(id:string)=>db().prepare('SELECT * FROM captured_leads WHERE id=?').bind(id).first<any>();
const isAdmin=isSiteAdmin;
async function auth(req:Request,r:any,u:any,allowAdmin=true){if(!r)throw Error('This request is private. Sign in to the account that created it.');if(allowAdmin&&isAdmin(u))return;const owner=await requestAccount(db(),r.id);if(owner){if(u?.userId===owner.user_id)return;throw Error('Sign in to the account that created this request.');}const token=req.headers.get('X-Request-Key')||'';if(token.length<32||await hash(token)!==r.token_hash)throw Error('Open your original request link or sign in to continue.');}
function event(id:string,actor:string,kind:string,data:any={}){return db().prepare('INSERT INTO lead_activity VALUES (?,?,?,?,?,?)').bind(uid(),id,actor,kind,JSON.stringify(data),now());}
async function view(r:any,admin=false,withThread=true){
 const data=JSON.parse(r.data),quote=r.quote?JSON.parse(r.quote):null;
 const payments=await all('SELECT * FROM lead_payments WHERE lead_id=? ORDER BY created',r.id);
 const activity=(await all('SELECT kind,data,created FROM lead_activity WHERE lead_id=? ORDER BY created',r.id)).filter(e=>admin||!['Internal note','Follow-up scheduled'].includes(e.kind)).map(e=>({...e,data:JSON.parse(e.data)}));
 const marketplace=withThread?await intakeThread(db(),r):null;
 return {id:r.id,stage:r.stage,data,quote,marketplace,platformFee:await quoteEntitlement(db(),r.id),accountOwned:!!await requestAccount(db(),r.id),created:r.created,updated:r.updated,payments:payments.map(p=>({id:p.id,kind:p.kind,cents:p.cents,reference:p.reference,created:p.created})),...paymentSummary(payments,quote),activity};
}
export async function GET(req:Request){try{
 const u=await getAccountUser(),url=new URL(req.url),admin=isAdmin(u);
 if(url.searchParams.get('desk')==='1'){
  if(!admin)return reply({error:'Sign in with the owner account to open the lead desk.'},403);
  const rows=await all('SELECT * FROM captured_leads ORDER BY updated DESC LIMIT 500');
  return reply({admin:true,leads:await Promise.all(rows.map(r=>view(r,true,false))),limit:500,payments:'Legacy receipt records only; new marketplace service payments are agreed directly',notifications:'Provider inbox and private request page; email and SMS are not connected'});
 }
 const id=url.searchParams.get('id');if(!id)return reply({error:'Open your private request link.'},400);
 const r=await one(id);await auth(req,r,u);return reply(await view(r,admin));
}catch(e:any){return reply({error:e.message},403);}}
export async function POST(req:Request){try{
 if(!isMarketplaceSubmission(req))return reply({error:'Please submit this form from the website.'},403);
 const b=await boundedJSON(req,24000),u=await getAccountUser(),admin=isAdmin(u),stamp=now();
 if(b.action==='create'){
  if(b.account&&!u)return reply({error:'Sign in to TakeaChefHome to save your request.'},401);
  if(b.website)return reply({error:'Unable to submit. Please try again.'},400);
  const d=leadInput.parse(b.data);if(['food','class'].includes(d.lane))return reply({error:'Use the paid quote request entrance.'},402);const token=req.headers.get('X-Request-Key')||'';
  if(!/^[a-f0-9]{64}$/.test(token)||!zid(b.id))throw Error('Reload the form and retry.');
  const old=await one(b.id);if(old){await auth(req,old,u);return reply(await view(old));}
  const rate=await hash((req.headers.get('cf-connecting-ip')||'unknown')+stamp.slice(0,13));
  const n=await db().prepare('SELECT count(*) as n FROM captured_leads WHERE rate_key=? AND created>?').bind(rate,new Date(Date.now()-3600000).toISOString()).first<any>();
  if(n.n>=8)return reply({error:'Too many new requests. Please use your existing private request link or try again later.'},429);
  await protectSubmission(db(),req,u?.userId||null,'intake','create',d,12);
  if(u)await accountProfile(db(),u);
  await db().batch([db().prepare('INSERT INTO captured_leads VALUES (?,?,?,?,?,?,?,?)').bind(b.id,await hash(token),rate,'Draft',JSON.stringify(d),null,stamp,stamp),...(u?[db().prepare('INSERT INTO lead_accounts VALUES (?,?,?)').bind(b.id,u.userId,stamp)]:[]),event(b.id,u?.userId||'visitor','Contact saved')]);
  return reply(await view(await one(b.id)),201);
 }
 const r=await one(String(b.id||''));await auth(req,r,u);let d=JSON.parse(r.data),q=r.quote?JSON.parse(r.quote):null;
 if(b.action==='draft'){
  if(r.stage!=='Draft')throw Error('This request has already been submitted. Refresh to see its current status.');
  const next=leadInput.parse({...b.data,source:d.source,campaign:d.campaign,medium:d.medium});
  const changed=await db().prepare("UPDATE captured_leads SET data=?,updated=? WHERE id=? AND stage='Draft'").bind(JSON.stringify(next),stamp,r.id).run();
  if(!changed.meta.changes)throw Error('This request has changed. Refresh to see its current status.');
 }else if(b.action==='submit'){
  if(r.stage!=='Draft')throw Error('This request has already been submitted.');const next=leadInput.parse({...b.data,source:d.source,campaign:d.campaign,medium:d.medium});validateComplete(next);
  if(['food','class'].includes(next.lane))return reply({error:'Use the paid quote request entrance.'},402);
  await protectSubmission(db(),req,u?.userId||null,'intake','submit',next,40);
  if(next.providerId&&!await db().prepare("SELECT id FROM provider_profiles WHERE id=? AND status='PUBLISHED'").bind(next.providerId).first())throw Error('The selected provider is not available. Choose another provider or send to matching providers.');
  const statements=[db().prepare("UPDATE captured_leads SET data=?,stage='New',updated=? WHERE id=? AND stage='Draft'").bind(JSON.stringify(next),stamp,r.id)];
  if(next.routingConsent&&['food','class'].includes(next.lane)){
   const owner=await requestAccount(db(),r.id);const request=intakeRequest(r.id,next,owner?.user_id||intakeOwner(r.id));
   statements.push(db().prepare("INSERT OR IGNORE INTO customer_requests SELECT ?,?,'OPEN',?,?,? WHERE EXISTS (SELECT 1 FROM captured_leads WHERE id=? AND stage='New' AND data=?)").bind(request.id,request.owner,JSON.stringify(request),stamp,stamp,r.id,JSON.stringify(next)),...await recipientStatements(db(),request,JSON.stringify(request)));
  }
  statements.push(event(r.id,'visitor',next.routingConsent&&['food','class'].includes(next.lane)?'Sent to matching providers':'Request saved'));
  await db().batch(statements);
 }else if(b.action==='providerMessage'||b.action==='selectProvider'){
  await auth(req,r,u,false);
  if(!await conversationAllowed(db(),'intake-'+r.id))return reply({error:'Direct conversation requires the quote + conversation option.'},403);
  const owner=await requestAccount(db(),r.id);const request=await db().prepare('SELECT * FROM customer_requests WHERE id=? AND owner=?').bind('intake-'+r.id,owner?.user_id||intakeOwner(r.id)).first<any>();
  if(!request||!['OPEN','BOOKED'].includes(request.status))throw Error('This request is not open for provider conversations.');
  const recipient=await db().prepare('SELECT rr.*,p.owner as provider_owner FROM request_recipients rr JOIN provider_profiles p ON p.id=rr.provider_id WHERE rr.request_id=? AND rr.provider_id=?').bind(request.id,String(b.provider||'')).first<any>();
  if(!recipient)throw Error('Provider is not a recipient of your request.');
  if(b.action==='providerMessage'){
   await protectSubmission(db(),req,u?.userId||null,'messages',b.action,b.text,120);
   const text=String(b.text||'').trim();if(text.length<2||text.length>3000)throw Error('Write a message of 2–3000 characters.');
   const recent=await db().prepare('SELECT count(*) as n FROM exchange_messages WHERE thread=? AND sender=? AND created>?').bind(request.id,request.owner,new Date(Date.now()-600000).toISOString()).first<any>();
   if(recent.n>=30)throw Error('Please wait before sending another message.');
   await db().prepare('INSERT INTO exchange_messages VALUES (?,?,?,?,?,?)').bind(uid(),request.id,request.owner,recipient.provider_owner,text,stamp).run();
  }else{
   if(request.status!=='OPEN'||!['AVAILABLE','QUOTED'].includes(recipient.status))throw Error('Review an available provider or quote before choosing.');
   const data={...JSON.parse(request.data),provider:recipient.provider_id};
   const selected=await db().prepare("UPDATE customer_requests SET status='BOOKED',data=?,updated=? WHERE id=? AND status='OPEN'").bind(JSON.stringify(data),stamp,request.id).run();
   if(!selected.meta.changes)throw Error('This request changed. Refresh before choosing a provider.');
   await event(r.id,'visitor','Provider selected',{text:'Service and payment terms are agreed directly with the provider.'}).run();
  }
 }else if(b.action==='message'){
  await protectSubmission(db(),req,u?.userId||null,'messages',b.action,b.text,120);
  const text=String(b.text||'').trim();if(text.length<2||text.length>3000)throw Error('Write a message of 2–3000 characters.');
  const recent=await db().prepare('SELECT count(*) as n FROM lead_activity WHERE lead_id=? AND created>?').bind(r.id,new Date(Date.now()-600000).toISOString()).first<any>();if(recent.n>30)throw Error('Please wait before sending another message.');
  await event(r.id,admin?'owner':'visitor',admin?'Team replied':'Customer message',{text}).run();
  await db().prepare('UPDATE captured_leads SET updated=? WHERE id=?').bind(stamp,r.id).run();
 }else if(b.action==='accept'){
  if(r.stage!=='Quote Ready'||!q||q.version!==b.version)throw Error('This quote has changed. Refresh to review the current version.');
  if(q.expires<stamp.slice(0,10))throw Error('This quote has expired. Ask the team for an updated quote.');
  const result=await db().prepare("UPDATE captured_leads SET stage='Accepted',quote=?,updated=? WHERE id=? AND stage='Quote Ready' AND quote=?").bind(JSON.stringify({...q,accepted:stamp}),stamp,r.id,r.quote).run();
  if(!result.meta.changes)throw Error('Quote changed. Please refresh.');await event(r.id,'visitor','Quote accepted',{version:q.version}).run();
 }else if(b.action==='cancel'){
  const thread=await intakeThread(db(),r);if(thread&&!['OPEN','PENDING REVIEW'].includes(thread.status))throw Error('Discuss cancellation directly with your selected provider.');
  if(!['Draft','New','Needs Details','Matching','Quote Ready'].includes(r.stage))throw Error('Contact the team to request cancellation under your accepted terms.');
  await db().batch([db().prepare("UPDATE captured_leads SET stage='Cancelled',updated=? WHERE id=?").bind(stamp,r.id),event(r.id,'visitor','Request cancelled')]);
  await db().prepare("UPDATE customer_requests SET status='CANCELLED',updated=? WHERE id=? AND owner=? AND status IN ('OPEN','PENDING REVIEW')").bind(stamp,'intake-'+r.id,(await requestAccount(db(),r.id))?.user_id||intakeOwner(r.id)).run();
 }else{
  if(!admin)return reply({error:'Owner access required.'},403);
  if(b.action==='quote'){
   if(['Draft','Accepted','Confirmed','In Progress','Completed','Closed','Cancelled'].includes(r.stage))throw Error('This request cannot be quoted at its current stage.');
   const total=money(b.quote.total),deposit=money(b.quote.deposit);if(!total||deposit>total)throw Error('The deposit must be between zero and the quote total.');
   for(const k of ['provider','scope','terms'])if(!String(b.quote[k]||'').trim()||String(b.quote[k]).length>5000)throw Error('Name the provider and include the full scope and cancellation/payment terms.');
   q={version:uid(),total,deposit,provider:b.quote.provider,scope:b.quote.scope,terms:b.quote.terms,depositLink:checkoutURL(b.quote.depositLink||''),balanceLink:checkoutURL(b.quote.balanceLink||''),expires:String(b.quote.expires||''),created:stamp};
   if(!q.expires||!/^\d{4}-\d{2}-\d{2}$/.test(q.expires)||q.expires<stamp.slice(0,10))throw Error('Add a valid future quote expiration date.');
   const changed=await db().prepare("UPDATE captured_leads SET quote=?,stage='Quote Ready',updated=? WHERE id=? AND stage=? AND quote IS ?").bind(JSON.stringify(q),stamp,r.id,r.stage,r.quote).run();
   if(!changed.meta.changes)throw Error('This request changed. Refresh before quoting.');await event(r.id,u!.userId,'Quote ready').run();
  }else if(b.action==='links'){
   if(!q)throw Error('Create a quote first.');q={...q,depositLink:checkoutURL(b.depositLink||''),balanceLink:checkoutURL(b.balanceLink||'')};
   const changed=await db().prepare('UPDATE captured_leads SET quote=?,updated=? WHERE id=? AND quote IS ?').bind(JSON.stringify(q),stamp,r.id,r.quote).run();
   if(!changed.meta.changes)throw Error('Quote changed. Refresh before updating links.');await event(r.id,u!.userId,'Checkout links updated').run();
  }else if(b.action==='stage'){
   if(!stages.includes(b.stage)||['Quote Ready','Accepted'].includes(b.stage))throw Error('Use the quote and acceptance steps for that status.');
   const transitions:Record<string,string[]>={New:['Needs Details','Matching','Closed'], 'Needs Details':['Matching','Closed'],Matching:['Needs Details','Closed'],'Quote Ready':['Matching','Closed'],Accepted:['Confirmed','Cancelled'],Confirmed:['In Progress','Cancelled'],'In Progress':['Completed','Cancelled'],Completed:['Closed']};
   if(!transitions[r.stage]?.includes(b.stage))throw Error('That status change does not follow this request’s workflow.');
   const summary=paymentSummary(await all('SELECT * FROM lead_payments WHERE lead_id=?',r.id),q);
   if(b.stage==='Confirmed'&&(!q?.accepted||summary.paid<q.deposit))throw Error('Accept the quote and verify the required deposit first.');
   const changed=await db().prepare("UPDATE captured_leads SET stage=?,updated=? WHERE id=? AND stage=? AND quote IS ? AND (?!='Confirmed' OR COALESCE((SELECT SUM(CASE WHEN kind='refund' THEN -cents ELSE cents END) FROM lead_payments WHERE lead_id=?),0)>=?)").bind(b.stage,stamp,r.id,r.stage,r.quote,b.stage,r.id,q?.deposit||0).run();
   if(!changed.meta.changes)throw Error('Request or payment changed. Refresh before updating status.');await event(r.id,u!.userId,'Status updated',{text:b.stage}).run();
  }else if(b.action==='payment'){
   if(!q?.accepted)throw Error('The customer must accept the quote before payment verification.');
   if(!['payment','refund'].includes(b.kind))throw Error('Choose payment or refund.');const cents=money(b.amount),reference=String(b.reference||'').trim();
   if(!cents||reference.length<4||reference.length>160)throw Error('Enter a positive amount and processor receipt/reference.');
   const summary=paymentSummary(await all('SELECT * FROM lead_payments WHERE lead_id=?',r.id),q);
   if(b.kind==='refund'?cents>summary.paid:cents>summary.balance)throw Error('Amount exceeds the recorded payment or outstanding balance.');
   const pid=uid(),aid=uid();
   const net="COALESCE((SELECT SUM(CASE WHEN kind='refund' THEN -cents ELSE cents END) FROM lead_payments WHERE lead_id=?),0)";
   const limit=b.kind==='refund'?net:'? - '+net;
   const saved=await db().batch([
    db().prepare(`INSERT INTO lead_payments SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM captured_leads WHERE id=? AND quote=?) AND ?<=${limit}`).bind(pid,r.id,b.kind,cents,reference,u!.userId,stamp,r.id,r.quote,cents,...(b.kind==='refund'?[r.id]:[q.total,r.id])),
    db().prepare('INSERT INTO lead_activity SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM lead_payments WHERE id=?)').bind(aid,r.id,u!.userId,b.kind==='refund'?'Refund verified':'Payment verified',JSON.stringify({cents,reference}),stamp,pid),
    db().prepare('UPDATE captured_leads SET updated=? WHERE id=? AND EXISTS (SELECT 1 FROM lead_payments WHERE id=?)').bind(stamp,r.id,pid)
   ]);
   if(!saved[0].meta.changes)throw Error('Balance or quote changed. Refresh before recording this receipt.');
  }else if(b.action==='note'){
   const text=String(b.text||'').trim();if(!text||text.length>3000)throw Error('Enter an internal note.');
   await event(r.id,u!.userId,b.followup?'Follow-up scheduled':'Internal note',{text,date:String(b.followup||'').slice(0,10)}).run();
  }else throw Error('Unknown action.');
 }
 return reply(await view(await one(r.id),admin));
}catch(e:any){return reply({error:e.issues?'Check the required contact fields and consent.':e.message?.includes('UNIQUE')?'That receipt has already been recorded.':e.message,...(e instanceof SubmissionError?{code:e.code}:{})},e instanceof SubmissionError?e.status:400);}}
function zid(s:unknown){return typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s);}
