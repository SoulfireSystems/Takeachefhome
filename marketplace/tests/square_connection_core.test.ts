import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
// @ts-ignore Node 24 strip-types runs this explicit .ts import; Next.js does not bundle this test.
import {checkoutUrl,connectionLinkPayload,paymentEvidence,validSquareSignature,squareRequest,verifyMerchant,type SquareConfig} from '../../lib/square-connection-core.ts';
const config:SquareConfig={mode:'production',token:'fixture-only',merchant:'merchant1',location:'location1'};
const row={id:'11111111-1111-4111-8111-111111111111',square_order_id:'order1',square_location_id:config.location,square_merchant_id:config.merchant};
const money={amount:500,currency:'USD'},order={id:'order1',location_id:'location1',reference_id:row.id,total_money:money};
const payment={id:'payment1',order_id:'order1',location_id:'location1',status:'COMPLETED',amount_money:money,total_money:money};
assert.equal(connectionLinkPayload(row.id,config.location,'https://www.takeachefhome.com/marketplace-requests').order.line_items[0].base_price_money.amount,500);
assert.equal(paymentEvidence(row,payment,order,config).state,'paid');
for(const modified of [{status:'APPROVED'},{status:'FAILED'},{status:'PENDING'}])assert.equal(paymentEvidence(row,{...payment,...modified},order,config).state,'pending');
for(const modified of [{order_id:'other'},{location_id:'other'}])assert.equal(paymentEvidence(row,{...payment,...modified},order,config).state,'mismatch');
assert.equal(paymentEvidence(row,payment,{...order,reference_id:'another'},config).state,'mismatch');
assert.equal(paymentEvidence(row,payment,order,{...config,merchant:'other'}).state,'mismatch');
for(const modified of [{amount_money:{amount:499,currency:'USD'}},{total_money:{amount:600,currency:'USD'}},{total_money:{amount:500,currency:'CAD'}},{refunded_money:{amount:1,currency:'USD'}}])assert.equal(paymentEvidence(row,{...payment,...modified},order,config).state,'review');
assert.equal(paymentEvidence(row,{...payment,refunded_money:money},order,config).state,'refunded');
assert.equal(paymentEvidence(row,payment,order,config,[{payment_id:'payment1',location_id:'location1',status:'PENDING'}]).state,'review');
assert.equal(paymentEvidence(row,payment,order,config,[{payment_id:'payment1',location_id:'location1',status:'FAILED'}]).state,'paid');
const url='https://www.takeachefhome.com/api/square/connection-webhook',raw='{"type":"payment.updated"}',key='fixture-key';
const sig=createHmac('sha256',key).update(url+raw).digest('base64');
assert(validSquareSignature(raw,sig,key,url));assert(!validSquareSignature(raw+' ',sig,key,url));assert(!validSquareSignature(raw,sig,key,url+'x'));assert(!validSquareSignature(raw,'bad',key,url));
assert.equal(checkoutUrl('https://square.link/u/test','production'),'https://square.link/u/test');
for(const bad of ['https://square.link.evil.test/u/test','http://square.link/u/test','https://evil.test@checkout.square.site/u/test','https://checkout.square.site:8080/x'])assert.throws(()=>checkoutUrl(bad,'production'));
async function run(){
 const calls:string[]=[];
 const mock:typeof fetch=async (input,init)=>{calls.push(String(input));assert.equal(init?.redirect,'error');return new Response(JSON.stringify({location:{id:'location1',merchant_id:'merchant1',status:'ACTIVE',currency:'USD'}}),{status:200})};
 await verifyMerchant(config,mock);
 await verifyMerchant({...config,mode:'sandbox'},mock);
 assert.deepEqual(calls,['https://connect.squareup.com/v2/locations/location1','https://connect.squareupsandbox.com/v2/locations/location1']);
 await assert.rejects(()=>verifyMerchant({...config,merchant:'wrong'},mock));
 await assert.rejects(()=>squareRequest(config,'https://example.invalid',{},mock));
 console.log('PASS: fixed $5, merchant/order/payment identity, pending/failed, wrong amount/currency, full/partial/pending refund, tampered webhook, unsafe links, separate sandbox host');
}
run().catch(e=>{console.error(e);process.exitCode=1});
