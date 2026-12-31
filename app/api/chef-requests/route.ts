import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {idOk,marketplaceRequestFields,quoteBody,requestLocation} from '@/lib/chef-request-workspace';
import {beginConnectionCheckout,confirmConnectionCheckout,connectionCheckoutEnabled,canReconcile,ConnectionCheckoutError} from '@/lib/square-connection-checkout';
import {flushMarketplaceNotifications} from '@/lib/marketplace-notification-worker';
import {talentSafetyCodes} from '@/lib/talent-approval';
export const dynamic='force-dynamic';
const out=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const db=()=>getSupabaseAdmin();
function unsafeSubmission(lane:string,...values:unknown[]){
 const codes=talentSafetyCodes({bio:values.filter((v):v is string=>typeof v==='string').join('\n')});
 if(!codes.length)return false;
 console.info('Marketplace submission stopped',lane,codes.join(','));
 return true;
}
const safetyError=()=>out({error:'Please remove unsafe links, code, credential requests or unusual payment instructions. Contact support if you think this is a mistake.'},422);

export async function GET(){
 const user=await verifiedNativeAccount();if(!user)return out({error:'Sign in to open your requests.'},401);
 try{
  const supabase=db();
  const [requests,provider,talent,options,notifications]=await Promise.all([
   supabase.from('chef_connection_requests').select('id,category,subject,details,status,created_at,service_city,service_state,preferred_provider_id,close_reason,closed_at').eq('customer_id',user.id).order('created_at',{ascending:false}).limit(50),
   supabase.from('provider_profiles').select('id,display_name,card_name').eq('account_id',user.id).eq('status','active').eq('owner_paused',false).limit(30),
   supabase.from('talent_profiles').select('application_status').eq('account_id',user.id).maybeSingle(),
   supabase.rpc('marketplace_connection_options',{p_customer:user.id}),
   supabase.from('marketplace_notifications').select('id,kind,view_lane,created_at,read_at').eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(80)
  ]);
  if(requests.error||provider.error||talent.error||options.error)return out({error:'Unable to load workspace.'},503);
  const owned=requests.data||[],providerIds=talent.data?.application_status==='REMOVED'?[]:(provider.data||[]).map(x=>x.id);
  const [clientMembers,providerMembers,purchases]=await Promise.all([
   owned.length?supabase.from('chef_connection_members').select('request_id,provider_id,conversation_id').in('request_id',owned.map(x=>x.id)).limit(200):Promise.resolve({data:[],error:null}),
   providerIds.length?supabase.from('chef_connection_members').select('request_id,provider_id,conversation_id').in('provider_id',providerIds).limit(100):Promise.resolve({data:[],error:null}),
   owned.length?supabase.from('chef_connection_purchases').select('id,request_id,status,amount_cents,currency,verified_at,created_at').in('request_id',owned.map(x=>x.id)).not('square_merchant_id','is',null).order('created_at',{ascending:false}).limit(200):Promise.resolve({data:[],error:null})
  ]);
  if(clientMembers.error||providerMembers.error||purchases.error)return out({error:'Unable to load connections.'},503);
  const customerRows=clientMembers.data||[],providerRows=providerMembers.data||[];
  const reqIds=Array.from(new Set(providerRows.map(x=>x.request_id))),convIds=Array.from(new Set([...customerRows,...providerRows].map(x=>x.conversation_id))),publicIds=Array.from(new Set(customerRows.map(x=>x.provider_id)));
  const [received,conversations,messages,names,quotes]=await Promise.all([
   reqIds.length?supabase.from('chef_connection_requests').select('id,category,subject,details,status,created_at,service_city,service_state,preferred_provider_id,close_reason,closed_at').in('id',reqIds):Promise.resolve({data:[],error:null}),
   convIds.length?supabase.from('account_conversations').select('id,customer_blocked,provider_blocked').in('id',convIds):Promise.resolve({data:[],error:null}),
   convIds.length?supabase.from('account_messages').select('id,conversation_id,sender_id,body,created_at').in('conversation_id',convIds).order('created_at',{ascending:false}).limit(300):Promise.resolve({data:[],error:null}),
   publicIds.length?supabase.from('provider_profiles').select('id,card_name,display_name').in('id',publicIds):Promise.resolve({data:[],error:null}),
   convIds.length?supabase.from('marketplace_quotes').select('id,conversation_id,amount_cents,currency,terms,status,created_at,decided_at').in('conversation_id',convIds).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})
  ]);
  if(received.error||conversations.error||messages.error||names.error||quotes.error)return out({error:'Unable to load conversations.'},503);
  const quotesFor=(id:string)=>(quotes.data||[]).filter(q=>q.conversation_id===id);
  const redact=(conversation:string)=>(messages.data||[]).filter(m=>m.conversation_id===conversation).reverse().map(({sender_id,...m})=>({...m,mine:sender_id===user.id}));
  const blocked=(id:string)=>(conversations.data||[]).some(c=>c.id===id&&(c.customer_blocked||c.provider_blocked));
  const byRequest=new Map<string,{remaining:number;candidates:{id:string;name:string;city:string|null;state:string|null}[]}>((options.data||[]).map((o:{request_id:string;remaining:number;candidates:{id:string;name:string;city:string|null;state:string|null}[]})=>[o.request_id,o]));
  return out({notifications:notifications.data||[],notificationsAvailable:!notifications.error,requests:owned.map(r=>({...r,remaining:byRequest.get(r.id)?.remaining??0,candidates:byRequest.get(r.id)?.candidates??[],purchases:(purchases.data||[]).filter(p=>p.request_id===r.id),connections:customerRows.filter(m=>m.request_id===r.id).map(m=>({id:m.conversation_id,name:(names.data||[]).find(p=>p.id===m.provider_id)?.card_name||(names.data||[]).find(p=>p.id===m.provider_id)?.display_name||'Culinary professional',blocked:blocked(m.conversation_id),quotes:quotesFor(m.conversation_id),messages:redact(m.conversation_id)}))})),inbox:providerRows.map(m=>({id:m.conversation_id,request:(received.data||[]).find(r=>r.id===m.request_id),blocked:blocked(m.conversation_id),quotes:quotesFor(m.conversation_id),messages:redact(m.conversation_id)})).filter(m=>m.request),providerReady:providerIds.length>0,checkoutEnabled:connectionCheckoutEnabled(),canReconcile:canReconcile()});
 }catch(e){if(e instanceof ConnectionCheckoutError)return out({error:e.message},e.status);return out({error:'Workspace temporarily unavailable. If payment was attempted, retry the same saved checkout.'},503);}
}

export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use the request workspace.'},403);
 const user=await verifiedNativeAccount();if(!user)return out({error:'Sign in with a verified account.'},401);
 let body:Record<string,unknown>;try{body=await req.json();if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return out({error:'Invalid request.'},400);}
 const supabase=db();
 try{
  if(body.action==='read-notifications'){
   const at=new Date().toISOString();const result=await supabase.from('marketplace_notifications').update({read_at:at}).eq('recipient_id',user.id).is('read_at',null).lte('created_at',at);
   if(result.error)return out({error:'Unable to mark alerts read.'},503);
   return out({ok:true});
  }
  if(body.action==='save-request'){
   const fields=marketplaceRequestFields(body),location=requestLocation(body);if(!location)return out({error:'Enter the city and state where the service is needed.'},400);if(!fields)return out({error:'Choose a service category and enter a short title and at least 10 characters of request details.'},400);
   if(unsafeSubmission('request',fields.subject,fields.details,location.service_city))return safetyError();
   const recent=await supabase.from('chef_connection_requests').select('id',{count:'exact',head:true}).eq('customer_id',user.id).gte('created_at',new Date(Date.now()-86400000).toISOString());
   if(recent.error)return out({error:'Unable to save request.'},503);
   if((recent.count||0)>=10)return out({error:'Daily request limit reached. Try again tomorrow.'},429);
   const saved=await supabase.from('chef_connection_requests').insert({...fields,...location,preferred_provider_id:idOk(body.preferred_provider_id)?body.preferred_provider_id:null,customer_id:user.id}).select('id,category,subject,details,status,created_at,service_city,service_state,preferred_provider_id,close_reason,closed_at').single();
   if(saved.error)return out({error:'Unable to save request.'},503);
   await flushMarketplaceNotifications();return out({ok:true,request:saved.data},201);
  }
  if(body.action==='start-checkout'){
   if(!idOk(body.request_id))return out({error:'Invalid request.'},400);
   return out(await beginConnectionCheckout(user.id,body.request_id));
  }
  if(body.action==='confirm-checkout'){
   if(!idOk(body.purchase_id))return out({error:'Invalid purchase.'},400);
   const confirmed=await confirmConnectionCheckout(user.id,body.purchase_id);await flushMarketplaceNotifications();return out(confirmed);
  }
  if(body.action==='connect'){
   if(!idOk(body.request_id)||!idOk(body.provider_id))return out({error:'Invalid request or professional.'},400);
   const allocated=await supabase.rpc('allocate_chef_connection',{p_customer:user.id,p_request:body.request_id,p_provider:body.provider_id});
   if(allocated.error){if(allocated.error.code==='42501')return out({error:'Request unavailable.'},403);if(allocated.error.code==='22023')return out({error:'Professional or request is unavailable.'},409);return out({error:'Unable to connect.'},503);}
   const result=allocated.data?.[0];if(!result)return out({error:'Unable to connect.'},503);
   if(result.result==='purchase_required')return out({error:'No paid connection credits remain.'},409);
   await flushMarketplaceNotifications();return out({ok:true,result:result.result,remaining:result.remaining,conversation_id:result.conversation_id});
  }
  if(body.action==='send-message'){
   if(!idOk(body.conversation_id)||typeof body.message!=='string'||body.message.trim().length<1||body.message.trim().length>2000)return out({error:'Enter a message of up to 2,000 characters.'},400);
   if(unsafeSubmission('message',body.message))return safetyError();
   const sent=await supabase.rpc('send_marketplace_message',{p_sender:user.id,p_conversation:body.conversation_id,p_body:body.message});
   if(sent.error)return out({error:sent.error.code==='22023'?'Please wait before sending again.':sent.error.code==='42501'?'Conversation is not available.':'Unable to send message.'},sent.error.code==='22023'?429:sent.error.code==='42501'?403:503);
   await flushMarketplaceNotifications();return out({ok:true},201);
  }
  if(body.action==='send-quote'||body.action==='accept-quote'||body.action==='decline-quote'){
   if(!idOk(body.conversation_id))return out({error:'Invalid conversation.'},400);
   const sending=body.action==='send-quote';
   const action=sending?'send':body.action==='accept-quote'?'accept':'decline';
   if(sending&&!quoteBody(body.amount,body.terms))return out({error:'Enter a positive USD price and quote details.'},400);
   if(sending&&unsafeSubmission('quote',body.terms))return safetyError();
   if(!sending&&!idOk(body.quote_id))return out({error:'Invalid quote.'},400);
   const [whole,fraction='']=sending?String(body.amount).split('.'):['0',''];
   const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
   const result=await supabase.rpc('marketplace_quote_action',{p_actor:user.id,p_conversation:body.conversation_id,p_action:action,p_amount:sending?amount:null,p_terms:sending?body.terms:null,p_quote:sending?null:body.quote_id});
   if(result.error)return out({error:result.error.code==='42501'?'Quote or connection unavailable.':result.error.code==='22023'?'This quote cannot be changed now. Refresh and check its status.':'Unable to save quote.'},result.error.code==='42501'?403:result.error.code==='22023'?409:503);
   await flushMarketplaceNotifications();return out({ok:true,quote_id:result.data},sending?201:200);
  }
  if(body.action==='close-request'){
   if(!idOk(body.request_id)||(body.reason!=='completed'&&body.reason!=='cancelled'))return out({error:'Invalid request closure.'},400);
   const result=await supabase.rpc('close_marketplace_request',{p_customer:user.id,p_request:body.request_id,p_reason:body.reason});
   if(result.error)return out({error:result.error.code==='42501'?'Request unavailable.':result.error.code==='22023'?'Resolve any pending payment or accept a quote before marking completed.':'Unable to close request.'},result.error.code==='42501'?403:result.error.code==='22023'?409:503);
   await flushMarketplaceNotifications();return out({ok:true});
  }
  return out({error:'Unknown workspace action.'},400);
 }catch{return out({error:'Workspace temporarily unavailable.'},503);}
}
