import {createHmac,timingSafeEqual} from 'node:crypto';

export type SquareConfig={mode:'production'|'sandbox';token:string;merchant:string;location:string};
export type CheckoutIdentity={id:string;square_order_id:string;square_merchant_id:string;square_location_id:string};
export const feeCents=500;
export const processorId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,192}$/.test(v);
export function checkoutUrl(value:unknown,mode:SquareConfig['mode']){
 if(typeof value!=='string')throw Error('Invalid checkout URL');
 const url=new URL(value);
 const allowed=mode==='sandbox'?['square.link','sandbox.square.link','checkout.square.site','sandbox.checkout.square.site','squareupsandbox.com']:['square.link','checkout.square.site','squareup.com'];
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!allowed.includes(url.hostname))throw Error('Invalid checkout URL');
 return url.href;
}
export function connectionLinkPayload(id:string,location:string,redirect:string){
 return {idempotency_key:id,order:{location_id:location,reference_id:id,line_items:[{name:'TakeaChefHome — four professional connections',quantity:'1',base_price_money:{amount:feeCents,currency:'USD'}}]},checkout_options:{allow_tipping:false,enable_coupon:false,enable_loyalty:false,ask_for_shipping_address:false,redirect_url:redirect}};
}
export function validSquareSignature(raw:string,signature:string|null,key:string,url:string){
 if(!signature||!key||!url)return false;
 const expected=createHmac('sha256',key).update(url+raw).digest();
 const received=Buffer.from(signature,'base64');
 return received.length===expected.length&&timingSafeEqual(received,expected);
}
export async function squareRequest(config:SquareConfig,path:string,options:RequestInit={},transport:typeof fetch=fetch){
 if(!/^\/v2\/[A-Za-z0-9/_-]+$/.test(path))throw Error('Invalid Square path');
 const host=config.mode==='sandbox'?'https://connect.squareupsandbox.com':'https://connect.squareup.com';
 const response=await transport(host+path,{...options,headers:{Authorization:'Bearer '+config.token,'Square-Version':'2026-12-16','Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Square request unsuccessful');
 const result=await response.json();if(!result||result.errors?.length)throw Error('Square request unsuccessful');
 return result;
}
export async function verifyMerchant(config:SquareConfig,transport:typeof fetch=fetch){
 if(!processorId(config.merchant)||!processorId(config.location))throw Error('Invalid merchant settings');
 const {location}=await squareRequest(config,'/v2/locations/'+config.location,{},transport);
 if(location?.id!==config.location||location.merchant_id!==config.merchant||location.status!=='ACTIVE'||location.currency!=='USD')throw Error('Square merchant or location mismatch');
}
const usd=(money:{amount?:number;currency?:string}|undefined,n:number)=>money?.amount===n&&money?.currency==='USD';
export type Evidence={state:'paid'|'review'|'refunded'|'pending'|'mismatch';reason:string|null};
export function paymentEvidence(row:CheckoutIdentity,payment:any,order:any,config:SquareConfig,refunds:any[]=[]):Evidence{
 const mismatch={state:'mismatch',reason:null} as const;
 if(row.square_merchant_id!==config.merchant||row.square_location_id!==config.location||!processorId(payment?.id)||payment.order_id!==row.square_order_id||payment.location_id!==config.location||order?.id!==row.square_order_id||order.location_id!==config.location||order.reference_id!==row.id)return mismatch;
 if(payment.status!=='COMPLETED')return {state:'pending',reason:null};
 if(!usd(payment.amount_money,feeCents)||!usd(payment.total_money,feeCents)||!usd(order.total_money,feeCents))return {state:'review',reason:'Payment or order total does not match $5 USD.'};
 if(payment.refunded_money&&(!Number.isSafeInteger(payment.refunded_money.amount)||payment.refunded_money.amount<0||payment.refunded_money.currency!=='USD'))return {state:'review',reason:'Unexpected refund evidence.'};
 if(payment.refunded_money?.amount>=feeCents)return {state:'refunded',reason:'Square confirms a full refund.'};
 if(payment.refunded_money?.amount>0)return {state:'review',reason:'Square reports a partial refund.'};
 if(refunds.some(r=>r?.payment_id===payment.id&&r.location_id===config.location&&(r.status==='PENDING'||r.status==='COMPLETED')))return {state:'review',reason:'Square reports a pending or completed refund.'};
 return {state:'paid',reason:null};
}
