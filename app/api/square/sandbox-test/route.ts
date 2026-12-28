import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {checkoutUrl,connectionLinkPayload,paymentEvidence,processorId,squareRequest,verifyMerchant,type SquareConfig} from '@/lib/square-connection-core';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const configured=()=>Boolean(process.env.TACH_SQUARE_SANDBOX_ACCESS_TOKEN&&processorId(process.env.TACH_SQUARE_SANDBOX_LOCATION_ID));
const testId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
export async function GET(){
 const u=await verifiedNativeAccount();if(!u?.isMasterAdmin)return reply({error:'Owner sign-in required.'},403);
 return reply({configured:configured(),mode:'sandbox'});
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Use the owner test page.'},403);
 const u=await verifiedNativeAccount();if(!u?.isMasterAdmin)return reply({error:'Owner sign-in required.'},403);
 if(!configured())return reply({error:'Sandbox access token or location is missing from Vercel. Save the variables and redeploy.'},503);
 let body:any;try{body=await req.json()}catch{return reply({error:'Invalid test request.'},400)}
 if(!testId(body?.id)||!['run','check'].includes(body?.action))return reply({error:'Invalid test ID.'},400);
 const checks:string[]=[];let stage='Verify sandbox location',hostedURL:string|null=null,orderId:string|null=null,paymentId:string|null=null,refundId:string|null=null;
 const id=body.id as string,locationId=process.env.TACH_SQUARE_SANDBOX_LOCATION_ID!,token=process.env.TACH_SQUARE_SANDBOX_ACCESS_TOKEN!;
 const post=(config:SquareConfig,path:string,payload:unknown)=>squareRequest(config,path,{method:'POST',body:JSON.stringify(payload)});
 try{
  // Independently resolve merchant from the sandbox location. Every request is hard-coded to sandbox mode.
  // This route does not import Supabase admin, the production checkout, or any ledger-writing function.
  const initial:SquareConfig={mode:'sandbox',token,location:locationId,merchant:''};
  const {location}=await squareRequest(initial,'/v2/locations/'+locationId);
  if(location?.id!==locationId||!processorId(location.merchant_id)||location.currency!=='USD'||location.status!=='ACTIVE')throw Error();
  const config:SquareConfig={...initial,merchant:location.merchant_id};
  await verifyMerchant(config);checks.push('Sandbox merchant and active USD location verified');
  stage='Create or recover the fixed $5 sandbox checkout';
  const payload=connectionLinkPayload(id,locationId,'https://www.takeachefhome.com/account/square-sandbox');
  payload.order.line_items[0].name='TEST ONLY — TakeaChefHome four professional connections';
  const {payment_link:link}=await post(config,'/v2/online-checkout/payment-links',payload);
  if(!processorId(link?.id)||!processorId(link?.order_id))throw Error();
  orderId=link.order_id;hostedURL=checkoutUrl(link.url,'sandbox');
  stage='Verify checkout retry does not create another order';
  const {payment_link:retry}=await post(config,'/v2/online-checkout/payment-links',payload);
  if(retry?.id!==link.id||retry.order_id!==orderId)throw Error();
  checks.push('Fixed $5 checkout created; same idempotency key returned the same order');
  stage='Read the Square order';
  let {order}=await squareRequest(config,'/v2/orders/'+orderId);
  if(order?.id!==orderId||order.location_id!==locationId||order.reference_id!==id||order.total_money?.amount!==500||order.total_money?.currency!=='USD')throw Error();
  const identity={id,square_order_id:orderId!,square_merchant_id:config.merchant,square_location_id:locationId};
  checks.push('Order ID, reference, location and $5 USD total verified');
  const tenderIds=Array.from(new Set<string>((order.tenders||[]).map((t:any)=>t.payment_id||t.id).filter(processorId)));
  if(tenderIds.length>1)throw Error();
  if(tenderIds.length===1)paymentId=tenderIds[0];
  if(!paymentId&&body.action==='check')return reply({mode:'sandbox',state:'awaiting_payment',id,checks,hostedURL,orderId});
  if(!paymentId){
   stage='Simulate a Square sandbox card payment';
   const {payment}=await post(config,'/v2/payments',{source_id:'cnon:card-nonce-ok',idempotency_key:id+'-p',amount_money:{amount:500,currency:'USD'},location_id:locationId,order_id:orderId,autocomplete:true});
   if(!processorId(payment?.id))throw Error();
   paymentId=payment.id;
  }
  stage='Retrieve payment and reconcile against the exact order';
  let {payment}=await squareRequest(config,'/v2/payments/'+paymentId);
  ({order}=await squareRequest(config,'/v2/orders/'+orderId));
  const evidence=paymentEvidence(identity,payment,order,config);
  if(!['paid','refunded','review'].includes(evidence.state)||payment.status!=='COMPLETED'||payment.amount_money?.amount!==500||payment.amount_money?.currency!=='USD'||payment.total_money?.amount!==500||payment.total_money?.currency!=='USD')throw Error();
  if(evidence.state==='review'&&!(payment.refunded_money?.amount===500||Array.isArray(payment.refund_ids)&&payment.refund_ids.length))throw Error();
  checks.push('Completed sandbox payment reconciled to the order and amount');
  stage='Verify a full sandbox refund';
  const existing=(payment.refund_ids||[]).filter(processorId);
  if(existing.length)refundId=existing[0];
  if(!refundId&&evidence.state!=='refunded'){
   const {refund}=await post(config,'/v2/refunds',{idempotency_key:id+'-r',payment_id:paymentId,amount_money:{amount:500,currency:'USD'},reason:'TakeaChefHome sandbox test only'});
   if(!processorId(refund?.id))throw Error();refundId=refund.id;
  }
  const refunds=refundId?[(await squareRequest(config,'/v2/refunds/'+refundId)).refund]:[];
  ({payment}=await squareRequest(config,'/v2/payments/'+paymentId));
  const final=paymentEvidence(identity,payment,order,config,refunds);
  if(final.state==='refunded'){
   checks.push('Full sandbox refund confirmed; credit evidence revoked');
   return reply({mode:'sandbox',state:'passed',id,checks,orderId,paymentId,refundId,liveCharges:0});
  }
  if(final.state==='review'&&refunds.some(r=>r?.status==='PENDING'||r?.status==='COMPLETED'))return reply({mode:'sandbox',state:'refund_pending',id,checks,orderId,paymentId,refundId,error:'Square has not yet reflected the full refund on the payment. Check this same test again.'});
  throw Error();
 }catch{
  return reply({mode:'sandbox',state:'needs_review',id,stage,checks,hostedURL:stage==='Simulate a Square sandbox card payment'?hostedURL:null,orderId,paymentId,refundId,error:'Square could not verify this step. Keep this test ID and retry or check the same sandbox order. No live payment was made.'},502);
 }
}
