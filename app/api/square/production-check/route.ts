import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {processorId,squareRequest,verifyMerchant,type SquareConfig} from '@/lib/square-connection-core';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const endpoint='https://www.takeachefhome.com/api/square/connection-webhook';
const events=['payment.created','payment.updated','refund.created','refund.updated'];
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Use the owner test page.'},403);
 const u=await verifiedNativeAccount();if(!u?.isMasterAdmin)return reply({error:'Owner sign-in required.'},403);
 const checks:string[]=[];let stage='Check deployed production configuration',squareStatus:number|null=null;
 const token=process.env.TACH_SQUARE_ACCESS_TOKEN,merchant=process.env.TACH_SQUARE_MERCHANT_ID,location=process.env.TACH_SQUARE_LOCATION_ID,key=process.env.TACH_SQUARE_WEBHOOK_SIGNATURE_KEY;
 const checkoutEnabled=process.env.TACH_CONNECTION_CHECKOUT_ENABLED==='true';
 const fail=(error:string,status=502)=>reply({state:'needs_review',stage,checks,error,squareStatus,checkoutEnabled,liveCharges:0},status);
 if(process.env.VERCEL_ENV!=='production'||!token||!processorId(merchant)||!processorId(location)||!key)return fail('Production Square settings are incomplete or not deployed.',503);
 if(checkoutEnabled)return fail('Pause live checkout before running this pre-launch check.',409);
 checks.push('Production settings present; live checkout disabled');
 const config:SquareConfig={mode:'production',token,merchant,location};
 const transport:typeof fetch=async(input,init)=>{squareStatus=null;const response=await fetch(input,init);squareStatus=response.status;return response};
 try{
  stage='Verify production access token and selected location';
  await verifyMerchant(config,transport);
  checks.push('Production token, merchant and active USD location verified directly with Square');
  stage='Find the enabled production webhook subscription';
  const listed=await squareRequest(config,'/v2/webhooks/subscriptions',{},transport);
  const matches=(Array.isArray(listed.subscriptions)?listed.subscriptions:[]).filter((s:any)=>s?.notification_url===endpoint&&s.enabled===true);
  if(matches.length!==1||listed.cursor)return fail('Expected exactly one enabled subscription with the exact website URL. Check the production subscription list, including any additional pages.',409);
  const sub=matches[0];if(!processorId(sub.id))return fail('Square did not return a valid subscription ID.');
  const {subscription}=await squareRequest(config,'/v2/webhooks/subscriptions/'+sub.id,{},transport);
  if(subscription?.id!==sub.id||subscription.notification_url!==endpoint||subscription.enabled!==true)return fail('Subscription details do not match the expected enabled production endpoint.',409);
  if(!events.every(event=>Array.isArray(subscription.event_types)&&subscription.event_types.includes(event)))return fail('Subscribe to all four payment and refund events.',409);
  if(subscription.api_version!=='2026-12-16')return fail('Set the production subscription API version to 2026-12-16.',409);
  checks.push('Enabled production subscription, exact URL, API version and four events verified');
  stage='Compare the stored webhook signature key';
  if(typeof subscription.signature_key==='string'&&subscription.signature_key.length>0){
   if(subscription.signature_key!==key)return fail('The Vercel webhook signature key does not match this production subscription. Copy the existing key again without revealing it.',409);
   checks.push('Stored signature key matches Square subscription');
  }else checks.push('Square did not expose a comparable signature key; signed delivery will verify it');
  stage='Send a synthetic Square production webhook test';
  const result=await squareRequest(config,'/v2/webhooks/subscriptions/'+sub.id+'/test',{method:'POST',body:JSON.stringify({event_type:'payment.created'})},transport);
  const rawCode=result.subscription_test_result?.status_code;
  const code=typeof rawCode==='number'&&Number.isInteger(rawCode)&&rawCode>=100&&rawCode<=599?rawCode:typeof rawCode==='string'&&/^[1-5][0-9]{2}$/.test(rawCode)?Number(rawCode):null;
  if(code===null){
   checks.push('Square accepted the synthetic test API request');
   console.info('Square production preflight: delivery status not included; verify signed webhook log');
   return reply({state:'awaiting_delivery_evidence',stage,checks,notice:'Square returned API success without a usable delivery status. Check the website webhook log for accepted signed delivery; this is not a confirmed delivery failure.',squareStatus,checkoutEnabled,liveCharges:0});
  }
  if(code!==200)return reply({state:'needs_review',stage,checks,error:'Square reported a non-200 delivery status from the website webhook.',deliveryStatus:code,squareStatus,checkoutEnabled,liveCharges:0},502);
  checks.push('Square test event reached the signed webhook endpoint and returned HTTP 200');
  return reply({state:'passed',checks,deliveryStatus:200,checkoutEnabled,liveCharges:0});
 }catch{
  return fail('Square could not complete this step. No payment, order or refund was initiated by this test.');
 }
}
