import {flushMarketplaceNotifications} from '@/lib/marketplace-notification-worker';
import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {talentSafetyCodes} from '@/lib/talent-approval';
import {publicPrepPartners} from '@/lib/public-prep-partners';
import {createHmac} from 'node:crypto';
export const dynamic='force-dynamic';
const reply=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const methods=['Drop-off + pickup','Delivery offered','On-site prep'];
const capabilities=['Vegetable prep','Knife work','Protein portioning','Butchery','Sauces + stocks','Marinating','Batch cooking','Cold prep','Pastry + baking','Appetizer assembly','Packing + labeling','SOP production'];
const ownership=['Customer supplies ingredients','Prep Partner sources ingredients','Mixed — confirm in quote'];
const zones=['America/New_York','America/Chicago','America/Denver','America/Los_Angeles','America/Phoenix','America/Anchorage','Pacific/Honolulu'];
const held=['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'];
const publicFields='id,name,city,state,capabilities,methods,facility,capacity,turnaround,allergen_policy,packaging,bio,credentials';
const orderFields='id,buyer_id,requested_partner,selected_partner,title,city,state,method,ownership,allergens,ready_at,zone,packaging,notes,items,status,created_at';
function cleanOrder(d:any){
 const items=Array.isArray(d?.items)?d.items.slice(0,30).map((x:any)=>({ingredient:str(x?.ingredient,120),quantity:Number(x?.quantity),unit:str(x?.unit,40),spec:str(x?.spec,1600),portion:str(x?.portion,240),packaging:str(x?.packaging,240),label:str(x?.label,240)})):[];
 const clean={title:str(d?.title,120),city:str(d?.city,100),state:str(d?.state,2).toUpperCase(),method:str(d?.method,40),ownership:str(d?.ownership,80),allergens:str(d?.allergens,1600),zone:str(d?.zone,40),ready_at:str(d?.ready_at,40),packaging:str(d?.packaging,1000),notes:str(d?.notes,1600),partner:uuid(d?.partner)?d.partner:'',consent:d?.consent===true,items};
 if(!clean.title||!clean.city||!/^[A-Z]{2}$/.test(clean.state)||!methods.includes(clean.method)||!ownership.includes(clean.ownership)||!clean.allergens||!zones.includes(clean.zone)||!items.length||items.some((x:any)=>!x.ingredient||!x.unit||!x.spec||!Number.isFinite(x.quantity)||x.quantity<0.001||x.quantity>1000000))throw Error('Complete the prep list, city, method, ingredient ownership and allergen requirements.');
 return clean;
}
const safe=(v:unknown)=>talentSafetyCodes({professional_name:'',bio:JSON.stringify(v)}).length===0;
export async function GET(req:NextRequest){
 try{
  const db=getSupabaseAdmin();
  const publicPartners=await publicPrepPartners();
  if(req.nextUrl.searchParams.get('public')==='1')return reply({partners:publicPartners||[]});
  const a=await verifiedNativeAccount();if(!a)return reply({error:'Sign in to manage Prep Your Shift.'},401);
  const {data:member,error:me}=await db.from('talent_profiles').select('application_status').eq('account_id',a.id).maybeSingle();
  if(me||member&&held.includes(member.application_status))return reply({error:'Account unavailable.'},403);
  const [mine,ownPartner,specs]=await Promise.all([db.from('prep_exchange_orders').select(orderFields).eq('buyer_id',a.id).order('created_at',{ascending:false}).limit(100),db.from('prep_exchange_partners').select('*').eq('owner_id',a.id).maybeSingle(),db.from('prep_exchange_specs').select('id,name,data,created_at').eq('owner_id',a.id).order('created_at',{ascending:false}).limit(100)]);
  if(mine.error||ownPartner.error||specs.error)return reply({error:'Unable to load your prep workspace.'},503);
  const p=ownPartner.data;
  const ownQuotes=p?await db.from('prep_exchange_quotes').select('*').eq('partner_id',p.id).limit(200):{data:[],error:null};
  if(ownQuotes.error)return reply({error:'Unable to load quotes.'},503);
  const previousIds=(ownQuotes.data||[]).map(q=>q.order_id);
  const [selected,matched,previous]=await Promise.all([
    p?db.from('prep_exchange_orders').select(orderFields).eq('selected_partner',p.id).limit(100):Promise.resolve({data:[],error:null}),
    p&&p.status==='published'?db.from('prep_exchange_orders').select(orderFields).ilike('city',p.city.replace(/[%_]/g,'')).eq('state',p.state).eq('status','requested').in('method',p.methods).neq('buyer_id',a.id).or('requested_partner.is.null,requested_partner.eq.'+p.id).gt('ready_at',new Date().toISOString()).limit(100):Promise.resolve({data:[],error:null}),
    previousIds.length?db.from('prep_exchange_orders').select(orderFields).in('id',previousIds).limit(200):Promise.resolve({data:[],error:null})
  ]);
  if(selected.error||matched.error||previous.error)return reply({error:'Unable to load partner work.'},503);
  // Previous quotes that were declined reveal only order title and status, not the specifications.
  const previousAllowed=(previous.data||[]).filter(o=>o.selected_partner===p?.id||o.status==='requested'&&p?.status==='published'&&o.city.toLowerCase()===p.city.toLowerCase()&&o.state===p.state&&p.methods.includes(o.method)&&(!o.requested_partner||o.requested_partner===p.id));
  const partnerOrders=Array.from(new Map([...(selected.data||[]),...(matched.data||[]).filter(o=>o.city.toLowerCase()===p?.city.toLowerCase()),...previousAllowed].map(o=>[o.id,o])).values());
  const buyerIds=(mine.data||[]).map(o=>o.id);
  const buyerQuotes=buyerIds.length?await db.from('prep_exchange_quotes').select('*').in('order_id',buyerIds).limit(500):{data:[],error:null};
  if(buyerQuotes.error)return reply({error:'Unable to load order quotes.'},503);
  const partnerIds=Array.from(new Set((buyerQuotes.data||[]).map(q=>q.partner_id)));
  const partnerNames=partnerIds.length?await db.from('prep_exchange_partners').select('id,name').in('id',partnerIds):{data:[],error:null};
  if(partnerNames.error)return reply({error:'Unable to load quote details.'},503);
  const names=new Map((partnerNames.data||[]).map(x=>[x.id,x.name]));
  const contact=async(id:string)=>{const r=await db.auth.admin.getUserById(id);return r.data.user?.email_confirmed_at?r.data.user.email||null:null;};
  const buyerOrders=await Promise.all((mine.data||[]).map(async o=>{let email=null;if(o.selected_partner){const pp=await db.from('prep_exchange_partners').select('owner_id').eq('id',o.selected_partner).maybeSingle();if(pp.data)email=await contact(pp.data.owner_id);}const {buyer_id,...fields}=o;return {...fields,contact:email};}));
  const work=await Promise.all(partnerOrders.map(async o=>{const {buyer_id,...fields}=o;return {...fields,contact:o.selected_partner===p?.id?await contact(buyer_id):null};}));
  const admin=a.isMasterAdmin?await db.from('prep_exchange_partners').select(publicFields+',status,updated_at').order('updated_at',{ascending:false}).limit(100):{data:[],error:null};
  if(admin.error)return reply({error:'Unable to load moderation queue.'},503);
  return reply({partners:publicPartners||[],partner:p?{...p,owner_id:undefined}:null,orders:buyerOrders,quotes:(buyerQuotes.data||[]).map(q=>({...q,partner_name:names.get(q.partner_id)||'Prep Partner'})),partnerOrders:work,ownQuotes:ownQuotes.data||[],specs:specs.data||[],adminPartners:admin.data||[],isAdmin:a.isMasterAdmin});
 }catch{return reply({error:'Prep workspace temporarily unavailable.'},503);}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Use the Prep Your Shift workspace.'},403);
 const a=await verifiedNativeAccount();if(!a)return reply({error:'Sign in first.'},401);
 try{
  if(!req.body||Number(req.headers.get('content-length'))>131072)return reply({error:'Request too large.'},413);
  const reader=req.body.getReader(),decoder=new TextDecoder();let raw='',size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>131072){await reader.cancel();return reply({error:'Request too large.'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}
  const b=JSON.parse(raw),d=b?.data||{},db=getSupabaseAdmin(),secret=process.env.TALENT_ADMIN_KEY;
  const {data:member,error:me}=await db.from('talent_profiles').select('application_status').eq('account_id',a.id).maybeSingle();
  if(me||member&&held.includes(member.application_status))return reply({error:'Account unavailable.'},403);
  if(!secret)return reply({error:'Submission temporarily unavailable.'},503);
  const rate=await db.rpc('account_rate_limit',{p_key:'prep-exchange:'+createHmac('sha256',secret).update(a.id).digest('hex'),p_seconds:3600,p_limit:40});
  if(rate.error||rate.data!==true)return reply({error:'Please wait before trying again.'},429);
  if(b.action==='partner'){
   const profile={name:str(d.name,140),city:str(d.city,100),state:str(d.state,2).toUpperCase(),capabilities:Array.isArray(d.capabilities)?capabilities.filter(x=>d.capabilities.includes(x)):[],methods:Array.isArray(d.methods)?methods.filter(x=>d.methods.includes(x)):[],facility:str(d.facility,240),capacity:str(d.capacity,240),turnaround:str(d.turnaround,160),allergen_policy:str(d.allergen_policy,1600),packaging:str(d.packaging,1000),bio:str(d.bio,1000),credentials:str(d.credentials,600)};
   if(!profile.name||!profile.city||!/^[A-Z]{2}$/.test(profile.state)||!profile.capabilities.length||!profile.methods.length||!profile.facility||!profile.capacity||!profile.allergen_policy||d.consent!==true||!safe(profile))return reply({error:'Complete partner capabilities, facility, capacity, allergen policy and agreement.'},422);
   const {error}=await db.from('prep_exchange_partners').upsert({...profile,owner_id:a.id,status:'pending_review',updated_at:new Date().toISOString()},{onConflict:'owner_id'});if(error)return reply({error:'Unable to save partner profile.'},503);
   return reply({ok:true});
  }
  if(b.action==='moderate'){
   if(!a.isMasterAdmin||!uuid(b.id)||!['published','rejected','pending_review'].includes(b.status))return reply({error:'Owner access required.'},403);
   const target=await db.from('prep_exchange_partners').select('owner_id,status').eq('id',b.id).maybeSingle();if(target.error||!target.data)return reply({error:'Partner unavailable.'},404);if(b.status==='published'){const check=await db.from('talent_profiles').select('application_status').eq('account_id',target.data.owner_id).maybeSingle();if(check.error||check.data&&held.includes(check.data.application_status))return reply({error:'Partner account on hold.'},409);}
   const {data,error}=await db.from('prep_exchange_partners').update({status:b.status,updated_at:new Date().toISOString()}).eq('id',b.id).select('id').maybeSingle();
   if(error||!data)return reply({error:'Partner unavailable.'},404);return reply({ok:true});
  }
  if(b.action==='pause'){
   const {error}=await db.from('prep_exchange_partners').update({status:'paused'}).eq('owner_id',a.id).eq('status','published');return error?reply({error:'Unable to pause profile.'},503):reply({ok:true});
  }
  if(b.action==='saveSpec'||b.action==='request'){
   const clean=cleanOrder(d);if(!safe(clean))return reply({error:'Remove unsafe content or unusual payment requests.'},422);
   if(b.action==='saveSpec'){
    const {error}=await db.from('prep_exchange_specs').insert({owner_id:a.id,name:clean.title,data:{...clean,ready_at:'',partner:'',consent:false}});return error?reply({error:'Unable to save specs.'},503):reply({ok:true});
   }
   if(!clean.consent||!Number.isFinite(Date.parse(clean.ready_at))||Date.parse(clean.ready_at)<=Date.now())return reply({error:'Choose a future deadline and accept the prep terms.'},400);
   const {data,error}=await db.rpc('prep_exchange_action',{p_actor:a.id,p_action:'request',p_order:null,p_quote:null,p_data:clean});if(!error)await flushMarketplaceNotifications();return error?reply({error:error.code==='22023'?error.message:'Unable to save order.'},error.code==='22023'?409:503):reply({ok:true,id:data},201);
  }
  if(!uuid(b.order)||!['quote','accept','start','ready','complete','cancel'].includes(b.action)||b.action==='accept'&&!uuid(b.quote))return reply({error:'Invalid order action.'},400);
  const quote={amount_cents:Number(d.amount_cents),scope:str(d.scope,1600),ready_at:str(d.ready_at,40),payment_terms:str(d.payment_terms,1000)};
  if(b.action==='quote'&&(!Number.isSafeInteger(quote.amount_cents)||quote.amount_cents<=0||!quote.scope||!quote.payment_terms||!Number.isFinite(Date.parse(quote.ready_at))||!safe(quote)))return reply({error:'Enter valid quote amount, scope, deadline and payment terms.'},400);
  const {data,error}=await db.rpc('prep_exchange_action',{p_actor:a.id,p_action:b.action,p_order:b.order,p_quote:uuid(b.quote)?b.quote:null,p_data:b.action==='quote'?quote:{}});
  if(!error)await flushMarketplaceNotifications();return error?reply({error:error.code==='42501'?'Order or action unavailable.':error.code==='22023'?error.message:'Unable to update order.'},error.code==='42501'?403:error.code==='22023'?409:503):reply({ok:true,id:data});
 }catch(e){return reply({error:e instanceof Error&&e.message.startsWith('Complete the prep list')?e.message:'Invalid or unavailable submission.'},400);}
}
