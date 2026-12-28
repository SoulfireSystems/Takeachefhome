import 'server-only';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {checkoutUrl,connectionLinkPayload,paymentEvidence,processorId,squareRequest,verifyMerchant,validSquareSignature,type SquareConfig} from '@/lib/square-connection-core';
const webhookUrl='https://www.takeachefhome.com/api/square/connection-webhook';
const prodConfig=():SquareConfig|null=>{
 const token=process.env.TACH_SQUARE_ACCESS_TOKEN,merchant=process.env.TACH_SQUARE_MERCHANT_ID,location=process.env.TACH_SQUARE_LOCATION_ID;
 if(process.env.VERCEL_ENV!=='production'||!token||!processorId(merchant)||!processorId(location)||!process.env.TACH_SQUARE_WEBHOOK_SIGNATURE_KEY)return null;
 return {mode:'production',token,merchant,location};
};
export const connectionCheckoutEnabled=()=>process.env.TACH_CONNECTION_CHECKOUT_ENABLED==='true'&&!!prodConfig();
export const canReconcile=()=>!!prodConfig();
const db=()=>getSupabaseAdmin();
const ledger='chef_connection_purchases';
type Purchase={id:string;request_id:string;status:string;square_order_id:string|null;square_payment_id:string|null;square_merchant_id:string|null;square_location_id:string|null;square_checkout_url:string|null;square_link_id:string|null};
export class ConnectionCheckoutError extends Error{constructor(message:string,public status=409){super(message);}}
const mustConfig=()=>{const c=prodConfig();if(!c)throw new ConnectionCheckoutError('Checkout verification is not configured.',503);return c;};
async function readPurchase(id:string):Promise<Purchase|null>{
 const q=await db().from(ledger).select('id,request_id,status,square_order_id,square_payment_id,square_merchant_id,square_location_id,square_checkout_url,square_link_id').eq('id',id).maybeSingle();
 if(q.error)throw Error('Unable to read receipt');return q.data;
}
async function ownedPurchase(customer:string,id:string){
 const row=await readPurchase(id);if(!row||!row.square_merchant_id)throw new ConnectionCheckoutError('Purchase not found.',404);
 const q=await db().from('chef_connection_requests').select('id').eq('id',row.request_id).eq('customer_id',customer).maybeSingle();
 if(q.error)throw Error('Unable to read receipt');if(!q.data)throw new ConnectionCheckoutError('Purchase not found.',404);return row;
}
export async function beginConnectionCheckout(customer:string,request:string){
 if(!connectionCheckoutEnabled())throw new ConnectionCheckoutError('Checkout is not open yet.',503);
 const config=mustConfig();await verifyMerchant(config);
 const supabase=db(),reservation=await supabase.rpc('reserve_marketplace_checkout',{p_customer:customer,p_request:request,p_merchant:config.merchant,p_location:config.location});
 if(reservation.error){if(reservation.error.code==='42501')throw new ConnectionCheckoutError('Request not found.',404);if(reservation.error.code==='22023')throw new ConnectionCheckoutError('Use your remaining credits, choose an available professional, or contact support about an existing payment.');throw Error('Unable to reserve checkout');}
 const row=(Array.isArray(reservation.data)?reservation.data[0]:reservation.data) as Purchase;
 if(!row?.id)throw Error('Unable to reserve checkout');
 if(row.square_order_id){
  // Existing links must be reconciled before retrying. Never offer another payment for a completed order.
  const result=await reconcilePurchase(row);
  if(result.status!=='pending')return {purchaseId:row.id,state:result.status,url:null};
  return {purchaseId:row.id,state:'pending',url:checkoutUrl(row.square_checkout_url,config.mode)};
 }
 const payload=connectionLinkPayload(row.id,config.location,'https://www.takeachefhome.com/marketplace-requests?purchase='+row.id);
 const result=await squareRequest(config,'/v2/online-checkout/payment-links',{method:'POST',body:JSON.stringify(payload)});
 const link=result.payment_link;
 if(!processorId(link?.id)||!processorId(link?.order_id))throw Error('Invalid checkout response');
 const url=checkoutUrl(link.url,config.mode);
 const saved=await supabase.from(ledger).update({square_order_id:link.order_id,square_link_id:link.id,square_checkout_url:url}).eq('id',row.id).eq('status','pending').is('square_order_id',null);
 if(saved.error)throw Error('Unable to save link');
 const latest=await readPurchase(row.id);
 if(!latest||latest.square_order_id!==link.order_id||latest.square_link_id!==link.id)throw Error('Checkout link not confirmed');
 if(latest.status!=='pending')return {purchaseId:row.id,state:latest.status,url:null};
 return {purchaseId:row.id,state:'pending',url};
}
async function reconcilePurchase(row:Purchase,hintedPayment?:string,hintedRefund?:string){
 const config=mustConfig();
 if(!row.square_order_id)return {status:row.status,requestId:row.request_id};
 if(row.square_merchant_id!==config.merchant||row.square_location_id!==config.location)throw new ConnectionCheckoutError('Payment requires support review.');
 await verifyMerchant(config);
 const {order}=await squareRequest(config,'/v2/orders/'+row.square_order_id);
 const tenderIds=Array.from(new Set<string>((order?.tenders||[]).map((t:any)=>t.payment_id||t.id).filter(processorId)));
 if(tenderIds.length>1)throw new ConnectionCheckoutError('Multiple payments require support review.');
 const paymentId=hintedPayment||row.square_payment_id||tenderIds[0];
 if(!processorId(paymentId))return {status:row.status,requestId:row.request_id};
 if(row.square_payment_id&&row.square_payment_id!==paymentId)throw new ConnectionCheckoutError('Payment requires support review.');
 const {payment}=await squareRequest(config,'/v2/payments/'+paymentId);
 if(payment?.id!==paymentId)throw Error('Payment identity mismatch');
 const refundIds=Array.from(new Set<string>([...(payment.refund_ids||[]),...(hintedRefund?[hintedRefund]:[])].filter(processorId)));
 if(refundIds.length>30)throw new ConnectionCheckoutError('Refund history requires support review.');
 const refunds=await Promise.all(refundIds.map(async id=>(await squareRequest(config,'/v2/refunds/'+id)).refund));
 const evidence=paymentEvidence({id:row.id,square_order_id:row.square_order_id,square_merchant_id:config.merchant,square_location_id:config.location},payment,order,config,refunds);
 if(evidence.state==='mismatch')throw new ConnectionCheckoutError('Receipt could not be matched to this purchase.');
 if(evidence.state==='pending')return {status:row.status,requestId:row.request_id};
 const saved=await db().rpc('record_marketplace_payment',{p_purchase:row.id,p_order:row.square_order_id,p_payment:paymentId,p_state:evidence.state,p_reason:evidence.reason});
 if(saved.error||!['paid','review','refunded'].includes(saved.data))throw Error('Could not record receipt');
 return {status:saved.data as string,requestId:row.request_id};
}
export async function confirmConnectionCheckout(customer:string,purchase:string){
 return reconcilePurchase(await ownedPurchase(customer,purchase));
}
export async function processConnectionWebhook(raw:string,signature:string|null){
 const config=mustConfig();
 if(!validSquareSignature(raw,signature,process.env.TACH_SQUARE_WEBHOOK_SIGNATURE_KEY||'',webhookUrl))throw new ConnectionCheckoutError('Invalid signature.',403);
 let event:any;try{event=JSON.parse(raw)}catch{throw new ConnectionCheckoutError('Invalid event.',400)}
 if(event.merchant_id!==config.merchant)return;
 const obj=event.data?.object;
 let paymentId:string|undefined,orderId:string|undefined,refundId:string|undefined;
 if(['payment.created','payment.updated'].includes(event.type)){
  if(!processorId(obj?.payment?.id)||!processorId(obj?.payment?.order_id))return;
  paymentId=obj.payment.id;orderId=obj.payment.order_id;
 }else if(['refund.created','refund.updated'].includes(event.type)){
  if(!processorId(obj?.refund?.id)||!processorId(obj?.refund?.payment_id))return;
  refundId=obj.refund.id;paymentId=obj.refund.payment_id;
  const {payment}=await squareRequest(config,'/v2/payments/'+paymentId);if(!processorId(payment?.order_id))return;orderId=payment.order_id;
 }else return;
 const q=await db().from(ledger).select('id').eq('square_order_id',orderId).eq('square_merchant_id',config.merchant).maybeSingle();
 if(q.error)throw Error('Unable to find receipt');if(!q.data)return;
 const row=await readPurchase(q.data.id);if(row)await reconcilePurchase(row,paymentId,refundId);
}
