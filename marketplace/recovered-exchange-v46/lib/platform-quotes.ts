import {env} from 'cloudflare:workers';
import {openConfig,squareConfig,squareTransport} from './service-connections';
import {leadInput,validateComplete} from './lead-rules';
import {intakeRequest,requestRecipients} from './request-routing';
import {accountProfile,secretHash,isSiteAdmin} from './site-account';

export const feeTiers={quote:{cents:200,name:'Quote request'},conversation:{cents:500,name:'Quote + direct messaging'}} as const;
export type FeeTier=keyof typeof feeTiers;
type Mode='sandbox'|'production';
export class QuoteError extends Error{constructor(message:string,public status=400){super(message);}}
const stamp=()=>new Date().toISOString();
const idOk=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const fee=(t:unknown):FeeTier=>{if(t!=='quote'&&t!=='conversation')throw new QuoteError('Choose a quote option.');return t;};
const quoteEnabled=()=>String((env as any).TACH_QUOTE_CHECKOUT_ENABLED||'')==='true';
const merchantGuard="EXISTS (SELECT 1 FROM service_connections WHERE provider='square' AND status='verified' AND version=?)";
const terminal=(state:string)=>['ROUTED','REVIEW','TEST_PASSED','TEST_CANCELED'].includes(state);
const maxRecipients=20; // keep routing bounded and the atomic D1 statement below under its parameter limit

export async function squareMerchant(db:any,mode:Mode='production'){
 const row=await db.prepare("SELECT * FROM service_connections WHERE provider='square' AND status='verified'").first();
 if(!row)throw new QuoteError('Quote checkout requires a verified Square connection.',503);
 const c=squareConfig.parse(await openConfig('square',row.sealed,(env as any).TACH_CONNECTIONS_KEY));
 if(c.mode!==mode)throw new QuoteError(mode==='sandbox'?'Select and verify the Sandbox account before running a test.':'Live quote checkout is not available yet.',503);
 return {version:row.version as string,config:c};
}
export async function checkoutAvailable(db:any){if(!quoteEnabled())return false;try{await squareMerchant(db);return true;}catch{return false;}}
export async function sandboxAvailable(db:any){try{await squareMerchant(db,'sandbox');return true;}catch{return false;}}
type Merchant=Awaited<ReturnType<typeof squareMerchant>>;
async function square(path:string,merchant:Merchant,options:RequestInit={}){
 const host=merchant.config.mode==='sandbox'?'https://connect.squareupsandbox.com':'https://connect.squareup.com';
 // All paths are server-constructed. Never follow Square redirects with credentials.
 try{
  const r=await squareTransport(host+path,{Authorization:'Bearer '+merchant.config.accessToken,'Square-Version':'2026-09-16','Content-Type':'application/json'},undefined,options);
  if(!r.ok)throw Error();
  const data:any=await r.json();if(!data||data.errors?.length)throw Error();return data;
 }catch{throw new QuoteError('Square could not confirm this transaction. Retry this same request, not a new payment.',503);}
}
function validateLink(url:unknown,mode:Mode){
 try{
  if(typeof url!=='string')throw Error();
  const u=new URL(url);
  const valid=mode==='sandbox'?['square.link','sandbox.square.link','checkout.square.site','squareupsandbox.com','sandbox.checkout.square.site']:['square.link','checkout.square.site','squareup.com'];
  if(u.protocol!=='https:'||u.username||u.password||u.port||!valid.includes(u.hostname)||u.hash)throw Error();
  return u.href;
 }catch{throw new QuoteError('Checkout link was not confirmed. Retry the same request.',503);}
}
export async function checkoutRow(db:any,id:string){return db.prepare('SELECT * FROM platform_quote_checkouts WHERE id=?').bind(id).first();}
export function customerStatus(row:any){
 if(!row||row.mode!=='production')throw new QuoteError('Request not found.',404);
 return {id:row.id,tier:row.tier,cents:row.cents,state:row.state,checkoutURL:row.state==='OPEN'?row.checkout_url:null,requestURL:row.state==='ROUTED'?'/my-request?id='+encodeURIComponent(row.id):null};
}
function sandboxStatus(row:any){return {id:row.id,tier:row.tier,cents:row.cents,state:row.state,orderId:row.order_id,paymentId:row.payment_id,updated:row.updated};}
async function matching(db:any,request:any){
 const candidates=await requestRecipients(db,{...request,provider:null});
 return candidates.filter((p:any)=>!request.provider||request.provider===p.id).slice(0,maxRecipients);
}
async function prepareLink(db:any,row:any,merchant:Merchant){
 if(row.state!=='CREATING')return row;
 if(row.connection_version!==merchant.version||row.mode!==merchant.config.mode)throw new QuoteError('Merchant connection changed. Keep the request ID and contact support.',409);
 const payload={idempotency_key:row.id,order:{location_id:merchant.config.locationId,reference_id:row.id,line_items:[{name:(row.mode==='sandbox'?'TEST ONLY - ':'')+'TakeaChefHome - '+feeTiers[fee(row.tier)].name,quantity:'1',base_price_money:{amount:row.cents,currency:'USD'}}]},checkout_options:{allow_tipping:false,enable_coupon:false,enable_loyalty:false,ask_for_shipping_address:false,redirect_url:'https://www.takeachefhome.com/paid-request?id='+row.id}};
 const result=await square('/v2/online-checkout/payment-links',merchant,{method:'POST',body:JSON.stringify(payload)});
 const link=result.payment_link;
 if(!idOk(link?.id)||!idOk(link?.order_id))throw new QuoteError('Square checkout was not confirmed. Retry the same request.',503);
 const url=validateLink(link.url,row.mode);
 await db.prepare("UPDATE platform_quote_checkouts SET state='OPEN',order_id=?,link_id=?,checkout_url=?,updated=? WHERE id=? AND owner=? AND state='CREATING' AND connection_version=? AND "+merchantGuard).bind(link.order_id,link.id,url,stamp(),row.id,row.owner,merchant.version,merchant.version).run();
 const after=await checkoutRow(db,row.id);
 if(!after||after.state==='CREATING')throw new QuoteError('The merchant connection changed. Do not start another payment; contact support.',409);
 return after;
}

export async function beginCheckout(db:any,user:any,b:any,req:Request,protect:(...args:any[])=>Promise<any>){
 if(!user)throw new QuoteError('Sign in to continue.',401);
 if(!quoteEnabled())throw new QuoteError('New quote checkout is not available yet.',503);
 if(!uuid(b.id))throw new QuoteError('Reload the form and try again.');
 const restriction=await db.prepare("SELECT json_extract(data,'$.status') AS status FROM records WHERE kind='account_status' AND target=? ORDER BY created DESC,rowid DESC LIMIT 1").bind(user.userId).first();
 if(['suspended','deactivated'].includes(restriction?.status))throw new QuoteError('Your account is restricted.',403);
 const tier=fee(b.tier),amount=feeTiers[tier].cents,merchant=await squareMerchant(db),prior=await checkoutRow(db,b.id);
 if(prior&&(prior.owner!==user.userId||prior.mode!=='production'))throw new QuoteError('Request not found.',404);
 const d=leadInput.parse({...b.data,name:user.fullName||user.displayName||user.email,email:user.email,source:'paid-quote',phone:'',contact:'Email',marketing:false,campaign:'',medium:''});
 if(!['food','class'].includes(d.lane)||!d.routingConsent)throw new QuoteError('Choose food or a class and agree to share the service requirements with matching providers.');
 try{validateComplete(d);}catch(e){throw new QuoteError(e instanceof Error?e.message:'Complete the request details.');}
 const data=JSON.stringify(d);
 if(prior&&(prior.data!==data||prior.tier!==tier||prior.connection_version!==merchant.version))throw new QuoteError('This saved checkout cannot be changed. Return to the original request.',409);
 if(prior&&prior.state!=='CREATING')return customerStatus(prior);
 await protect(db,req,user.userId,'paid-quote','create',d,12);
 const request=intakeRequest(b.id,d,user.userId),candidates=await matching(db,request);
 if(!candidates.length)throw new QuoteError('No matching published provider is available. You have not been charged.',409);
 await accountProfile(db,user);
 const now=stamp();
 await db.prepare("INSERT OR IGNORE INTO platform_quote_checkouts (id,owner,tier,cents,mode,data,candidate_ids,connection_version,state,created,updated) VALUES (?,?,?,?,'production',?,?,?,'CREATING',?,?)").bind(b.id,user.userId,tier,amount,data,JSON.stringify(candidates.map((p:any)=>p.id)),merchant.version,now,now).run();
 const saved=await checkoutRow(db,b.id);
 if(!saved||saved.owner!==user.userId||saved.mode!=='production'||saved.data!==data||saved.tier!==tier||saved.connection_version!==merchant.version)throw new QuoteError('This checkout belongs to another request.',409);
 return customerStatus(await prepareLink(db,saved,merchant));
}
async function review(db:any,row:any,paymentId:string,reason:string){
 await db.prepare("UPDATE platform_quote_checkouts SET state='REVIEW',payment_id=?,review_reason=?,updated=? WHERE id=? AND state='OPEN' AND connection_version=? AND "+merchantGuard).bind(paymentId,reason,stamp(),row.id,row.connection_version,row.connection_version).run();
 const after=await checkoutRow(db,row.id);
 if(!after||!terminal(after.state)||after.payment_id!==paymentId)throw new QuoteError('Payment confirmation requires review.',503);
 return true;
}

// An event or return page only triggers this reconciliation. Current Square
// Payment and Order records—not arrival order, not a redirect—prove completion.
export async function reconcileCheckout(db:any,orderId:string,paymentId:string,expectedVersion?:string){
 if(!idOk(orderId)||!idOk(paymentId))return false;
 const row=await db.prepare('SELECT * FROM platform_quote_checkouts WHERE order_id=?').bind(orderId).first();
 if(!row||expectedVersion&&row.connection_version!==expectedVersion)return false;
 if(terminal(row.state))return row.payment_id===paymentId;
 if(row.state!=='OPEN')return false;
 const merchant=await squareMerchant(db,row.mode);
 if(merchant.version!==row.connection_version)throw new QuoteError('Merchant connection changed; payment requires review.',503);
 const p=(await square('/v2/payments/'+encodeURIComponent(paymentId),merchant)).payment;
 if(p?.id!==paymentId||p.order_id!==orderId||p.location_id!==merchant.config.locationId||p.status!=='COMPLETED')return false;
 const order=(await square('/v2/orders/'+encodeURIComponent(orderId),merchant)).order;
 if(order?.id!==orderId||order.location_id!==merchant.config.locationId||order.reference_id!==row.id)return false;
 // A completed but unexpected or refunded amount is never entitled to service.
 if(p.amount_money?.currency!=='USD'||p.amount_money?.amount!==row.cents||p.total_money?.currency!=='USD'||p.total_money?.amount!==row.cents||(p.refunded_money?.amount||0)!==0||order.total_money?.amount!==row.cents||order.total_money?.currency!=='USD')return review(db,row,paymentId,'Payment or order amount/currency changed or was refunded.');
 if(row.mode==='sandbox'){
  await db.prepare("UPDATE platform_quote_checkouts SET state='TEST_PASSED',payment_id=?,updated=? WHERE id=? AND mode='sandbox' AND state='OPEN' AND connection_version=? AND "+merchantGuard).bind(paymentId,stamp(),row.id,row.connection_version,row.connection_version).run();
  const after=await checkoutRow(db,row.id);
  if(after?.state!=='TEST_PASSED'||after.payment_id!==paymentId)throw new QuoteError('Sandbox confirmation is pending. Retry the same test.',503);
  return true;
 }
 const d=leadInput.parse(JSON.parse(row.data)),request=intakeRequest(row.id,d,row.owner);
 const allowed=new Set<string>(JSON.parse(row.candidate_ids)),current=(await matching(db,request)).filter((p:any)=>allowed.has(p.id));
 if(!current.length)return review(db,row,paymentId,'Matching providers are no longer available. Review refund or resolution.');
 // Recheck the exact published-provider versions inside the same atomic batch.
 const eligible="EXISTS (SELECT 1 FROM provider_profiles WHERE status='PUBLISHED' AND ("+current.map(()=>'(id=? AND updated=?)').join(' OR ')+"))";
 const eligibleArgs=current.flatMap((p:any)=>[p.id,p.updated]);
 const ts=stamp(),guard="EXISTS (SELECT 1 FROM platform_quote_checkouts WHERE id=? AND state='ROUTED' AND payment_id=?)";
 const hash=await secretHash(crypto.randomUUID()+crypto.randomUUID()),requestData=JSON.stringify(request);
 const stmts=[
  db.prepare("UPDATE platform_quote_checkouts SET state=CASE WHEN "+eligible+" THEN 'ROUTED' ELSE 'REVIEW' END,payment_id=?,review_reason=CASE WHEN "+eligible+" THEN NULL ELSE 'Matching providers changed during payment confirmation.' END,updated=? WHERE id=? AND state='OPEN' AND connection_version=? AND "+merchantGuard).bind(...eligibleArgs,paymentId,...eligibleArgs,ts,row.id,row.connection_version,row.connection_version),
  db.prepare("INSERT OR IGNORE INTO captured_leads SELECT ?,?,?,?,?,?,?,? WHERE "+guard).bind(row.id,hash,'platform-quote','New',row.data,null,ts,ts,row.id,paymentId),
  db.prepare("INSERT OR IGNORE INTO lead_accounts SELECT ?,?,? WHERE "+guard).bind(row.id,row.owner,ts,row.id,paymentId),
  db.prepare("INSERT OR IGNORE INTO customer_requests SELECT ?,?,'OPEN',?,?,? WHERE "+guard).bind(request.id,request.owner,requestData,ts,ts,row.id,paymentId),
  ...current.map((p:any)=>db.prepare("INSERT OR IGNORE INTO request_recipients SELECT ?,?,?,?,?,? WHERE "+guard+" AND EXISTS (SELECT 1 FROM provider_profiles WHERE id=? AND status='PUBLISHED' AND updated=?)").bind(crypto.randomUUID(),request.id,p.id,'NEW','{}',ts,row.id,paymentId,p.id,p.updated)),
  db.prepare("INSERT OR IGNORE INTO lead_activity SELECT ?,?,?,?,?,? WHERE "+guard).bind('platform-paid-'+row.id,row.id,'payment-service','Platform fee verified',JSON.stringify({tier:row.tier,cents:row.cents}),ts,row.id,paymentId)
 ];
 await db.batch(stmts);
 const after=await checkoutRow(db,row.id);
 if(!after||!terminal(after.state)||after.payment_id!==paymentId)throw new QuoteError('Payment confirmation requires review.',503);
 return true;
}
export async function checkCheckout(db:any,row:any){
 if(row.state!=='OPEN')return row;
 const merchant=await squareMerchant(db,row.mode);if(merchant.version!==row.connection_version)throw new QuoteError('Merchant connection changed; contact support.',503);
 const order=(await square('/v2/orders/'+encodeURIComponent(row.order_id),merchant)).order;
 if(order?.id!==row.order_id||order.reference_id!==row.id)return row;
 for(const t of Array.isArray(order.tenders)?order.tenders.slice(0,5):[]){if(idOk(t.payment_id)&&await reconcileCheckout(db,row.order_id,t.payment_id,merchant.version))break;}
 return await checkoutRow(db,row.id);
}

// Hosted payment links and direct API payments are distinct Square flows.
// Hosted checkout may create a DRAFT order, which the Payments API cannot pay.
// For owner-only Sandbox testing, create a hosted link, then a separate OPEN
// order with the same server-set amount/ref. Preserve the hosted order ID for
// audit. No production checkout or customer entitlement uses this order.
const simulationKind='separate-open-order-v1';
async function prepareSandboxOrder(db:any,row:any,merchant:Merchant){
 const meta=JSON.parse(row.data||'{}');
 if(meta.simulatedOrderId===row.order_id)return row;
 if(row.mode!=='sandbox'||merchant.config.mode!=='sandbox')throw new QuoteError('Sandbox required.',403);
 // An earlier runtime attempted payment of the hosted order itself. Only
 // switch that order after independently confirming its signed cancellation.
 if(meta.simulation!==simulationKind){
  const event=await db.prepare("SELECT payment_id FROM square_connection_events WHERE order_id=? AND connection_version=? AND state='CANCELED' ORDER BY received DESC LIMIT 1").bind(row.order_id,merchant.version).first();
  if(!event||!idOk(event.payment_id))throw new QuoteError('Previous Sandbox payment has not confirmed cancellation. Refresh test results.',409);
  const old=(await square('/v2/payments/'+encodeURIComponent(event.payment_id),merchant)).payment;
  if(old?.id!==event.payment_id||old.order_id!==row.order_id||old.location_id!==merchant.config.locationId||old.status!=='CANCELED')throw new QuoteError('Previous Sandbox test needs review before retrying.',409);
  meta.legacyCanceledPaymentId=old.id;
 }
 const data={idempotency_key:'sim-order-'+row.id,order:{location_id:merchant.config.locationId,reference_id:row.id,state:'OPEN',line_items:[{name:'TEST ONLY - TakeaChefHome '+feeTiers[fee(row.tier)].name,quantity:'1',base_price_money:{amount:row.cents,currency:'USD'}}]}};
 const o=(await square('/v2/orders',merchant,{method:'POST',body:JSON.stringify(data)})).order;
 if(!idOk(o?.id)||o.id===row.order_id||o.location_id!==merchant.config.locationId||o.reference_id!==row.id||o.state!=='OPEN'||o.total_money?.amount!==row.cents||o.total_money?.currency!=='USD')throw new QuoteError('Square did not confirm an open Sandbox order. Retry this same test.',503);
 const saved={...meta,simulation:simulationKind,hostedOrderId:row.order_id,simulatedOrderId:o.id};
 await db.prepare("UPDATE platform_quote_checkouts SET order_id=?,data=?,updated=? WHERE id=? AND mode='sandbox' AND state='OPEN' AND order_id=? AND connection_version=? AND "+merchantGuard).bind(o.id,JSON.stringify(saved),stamp(),row.id,row.order_id,merchant.version,merchant.version).run();
 const after=await checkoutRow(db,row.id);
 if(!after||after.order_id!==o.id)throw new QuoteError('Sandbox order could not be confirmed. Retry the same test.',503);
 return after;
}
export async function runSandboxTest(db:any,user:any,b:any){
 if(!isSiteAdmin(user))throw new QuoteError('Owner access required.',403);
 if(!uuid(b.id))throw new QuoteError('Reload the test panel.');
 const tier=fee(b.tier),merchant=await squareMerchant(db,'sandbox'),now=stamp();
 await db.prepare("INSERT OR IGNORE INTO platform_quote_checkouts (id,owner,tier,cents,mode,data,candidate_ids,connection_version,state,created,updated) VALUES (?,?,?,?,'sandbox',?,'[]',?,'CREATING',?,?)").bind(b.id,user.userId,tier,feeTiers[tier].cents,JSON.stringify({simulation:simulationKind}),merchant.version,now,now).run();
 let row=await checkoutRow(db,b.id);
 if(!row||row.owner!==user.userId||row.mode!=='sandbox'||row.connection_version!==merchant.version||row.tier!==tier)throw new QuoteError('Test belongs to a different connection or account. Start a new test.',409);
 if(terminal(row.state))return sandboxStatus(row);
 row=await prepareLink(db,row,merchant);
 if(terminal(row.state))return sandboxStatus(row);
 row=await prepareSandboxOrder(db,row,merchant);
 if(terminal(row.state))return sandboxStatus(row);
 // The distinct key never reuses the canceled hosted-order test payment.
 const p=(await square('/v2/payments',merchant,{method:'POST',body:JSON.stringify({idempotency_key:'sim-pay-'+row.id,source_id:'cnon:card-nonce-ok',amount_money:{amount:row.cents,currency:'USD'},location_id:merchant.config.locationId,order_id:row.order_id,autocomplete:true,note:'TakeaChefHome simulated '+row.tier+' payment; no real money'})})).payment;
 if(!idOk(p?.id)||p.order_id!==row.order_id||p.location_id!==merchant.config.locationId)throw new QuoteError('Sandbox payment not confirmed. Retry this same test.',503);
 if(p.status==='CANCELED'||p.status==='FAILED'){
  await db.prepare("UPDATE platform_quote_checkouts SET state='TEST_CANCELED',payment_id=?,review_reason='Sandbox payment canceled or failed.',updated=? WHERE id=? AND mode='sandbox' AND state='OPEN' AND connection_version=? AND "+merchantGuard).bind(p.id,stamp(),row.id,merchant.version,merchant.version).run();
  return sandboxStatus(await checkoutRow(db,row.id));
 }
 await reconcileCheckout(db,row.order_id,p.id,merchant.version);
 return sandboxStatus(await checkoutRow(db,row.id));
}
export async function conversationAllowed(db:any,thread:string){
 if(!thread.startsWith('intake-'))return true; // existing non-intake threads and prep workflows
 const r=await db.prepare('SELECT tier,state,mode FROM platform_quote_checkouts WHERE id=?').bind(thread.slice(7)).first();
 return !r||r.mode==='production'&&r.state==='ROUTED'&&r.tier==='conversation'; // pre-existing threads remain intact
}
export async function quoteEntitlement(db:any,leadId:string){const r=await checkoutRow(db,leadId);return r?.mode==='production'&&r.state==='ROUTED'?{tier:r.tier,cents:r.cents,conversation:r.tier==='conversation'}:null;}
