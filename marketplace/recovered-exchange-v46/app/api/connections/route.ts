import {checkoutAvailable,sandboxAvailable,runSandboxTest,QuoteError} from '../../../lib/platform-quotes';
import {isMarketplaceSubmission} from '../../../lib/marketplace-origin';
import {env} from 'cloudflare:workers';
import {getAccountUser} from '../../account-auth';
import {isSiteAdmin} from '../../../lib/site-account';
import {boundedJSON,protectSubmission,SubmissionError} from '../../../lib/submission-safety';
import {ConnectionError,providerName,squareConfig,zohoConfig,sealConfig,openConfig,verifyConnection,squareWebhookURL} from '../../../lib/service-connections';
export const dynamic='force-dynamic';
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
export async function GET(){
 const user=await getAccountUser();if(!isSiteAdmin(user))return out({error:'Owner access required.'},403);
 try{if(!env.DB)throw Error();const db=env.DB,rows=(await db.prepare('SELECT provider,status,checked,summary,updated FROM service_connections ORDER BY provider').all()).results;
 const events=(await db.prepare('SELECT id,state,currency,received FROM square_connection_events ORDER BY received DESC LIMIT 10').all()).results;
 const quoteReviews=(await db.prepare("SELECT id,tier,cents,payment_id,review_reason,updated FROM platform_quote_checkouts WHERE mode='production' AND state='REVIEW' ORDER BY updated DESC LIMIT 25").all()).results;
 const sandboxTests=(await db.prepare("SELECT q.id,q.tier,q.cents,q.state,q.order_id,q.payment_id,q.connection_version,q.updated,(SELECT COUNT(*) FROM square_connection_events e WHERE e.payment_id=q.payment_id AND e.connection_version=q.connection_version AND e.state='COMPLETED') AS signed_events FROM platform_quote_checkouts q WHERE q.mode='sandbox' AND q.owner=? ORDER BY updated DESC LIMIT 12").bind(user!.userId).all()).results;
 const currentSquare=(await db.prepare("SELECT version FROM service_connections WHERE provider='square' AND status='verified'").first<any>());
 const tests=sandboxTests.map((t:any)=>({id:t.id,tier:t.tier,cents:t.cents,state:t.state,order_id:t.order_id,payment_id:t.payment_id,updated:t.updated,signedEvents:t.signed_events,current:t.connection_version===currentSquare?.version}));
 return out({quoteReviews,sandboxTests:tests,sandboxAvailable:await sandboxAvailable(db),storageReady:/^[a-f0-9]{64}$/i.test(String((env as any).TACH_CONNECTIONS_KEY||'')),connections:rows,events,webhookURL:squareWebhookURL,paymentsEnabled:await checkoutAvailable(db),emailDeliveryEnabled:false});}
 catch{return out({error:'We could not open connection settings. Please try again.'},503);}
}
export async function POST(req:Request){
 if(!isMarketplaceSubmission(req))return out({error:'Use your account to change a connection.'},403);
 const user=await getAccountUser();if(!isSiteAdmin(user))return out({error:'Owner access required.'},403);
 try{
  if(!env.DB)throw new ConnectionError('Connection settings are temporarily unavailable.',503);const db=env.DB,b=await boundedJSON(req,10000),provider=providerName.parse(b.provider),stamp=new Date().toISOString();
  // Limit operations without screening or logging credential text.
  await protectSubmission(db,req,user!.userId,'connections',String(b.action),{},30);
  if(b.action==='sandbox-test'){if(provider!=='square')throw new ConnectionError('Choose Square for a Sandbox test.');const test=await runSandboxTest(db,user,b);return out({ok:test.state==='TEST_PASSED',test,message:test.state==='TEST_PASSED'?'Sandbox '+(test.cents/100).toFixed(2)+' link created and separate test payment verified. No real money or customer request was created.':test.state==='TEST_CANCELED'?'Square canceled this Sandbox payment. Start a fresh test.':'Sandbox confirmation pending. Retry the same test.'},test.state==='TEST_PASSED'?200:409);}
  if(b.action==='rotate-sandbox-token'){
   if(provider!=='square')throw new ConnectionError('Choose Square.');
   const row=await db.prepare("SELECT * FROM service_connections WHERE provider='square'").first<any>();if(!row)throw new ConnectionError('Save Square connection details first.');
   const prior=squareConfig.parse(await openConfig('square',row.sealed,(env as any).TACH_CONNECTIONS_KEY));
   if(prior.mode!=='sandbox')throw new ConnectionError('Only a Sandbox token can be rotated here.');
   const parsed=squareConfig.safeParse({...prior,accessToken:b.accessToken});if(!parsed.success)throw new ConnectionError('Enter the new Sandbox access token.');
   const sealed=await sealConfig('square',parsed.data,(env as any).TACH_CONNECTIONS_KEY);
   const result=await db.prepare("UPDATE service_connections SET sealed=?,version=?,status='configured',checked=NULL,summary='New Sandbox token saved; verification required.',updated=? WHERE provider='square' AND version=?").bind(sealed,crypto.randomUUID(),stamp,row.version).run();
   if(!result.meta.changes)throw new ConnectionError('The Square connection changed. Refresh and retry.',409);
   return out({ok:true,message:'New Sandbox access token saved. Verify account next. Other connection details were preserved.'});
  }
  if(b.action==='save'){
   if(provider==='square'&&await db.prepare("SELECT id FROM platform_quote_checkouts WHERE mode='production' AND state IN ('CREATING','OPEN') LIMIT 1").first())throw new ConnectionError('Resolve open production checkouts before replacing the Square merchant connection.',409);
   const parsed=(provider==='square'?squareConfig:zohoConfig).safeParse(b.config);if(!parsed.success)throw new ConnectionError('Complete all connection fields in the expected format.');
   const sealed=await sealConfig(provider,parsed.data,(env as any).TACH_CONNECTIONS_KEY);
   await db.prepare("INSERT INTO service_connections VALUES (?,?,?,'configured',NULL,'Saved; verification required.',?) ON CONFLICT(provider) DO UPDATE SET sealed=excluded.sealed,version=excluded.version,status=excluded.status,checked=NULL,summary=excluded.summary,updated=excluded.updated").bind(provider,sealed,crypto.randomUUID(),stamp).run();
   return out({ok:true,message:'Connection details saved privately. Verify the connection next.'});
  }
  if(b.action!=='verify')throw new ConnectionError('Choose a connection action.');
  const row=await db.prepare('SELECT * FROM service_connections WHERE provider=?').bind(provider).first<any>();if(!row)throw new ConnectionError('Save the connection details first.');
  const c=await openConfig(provider,row.sealed,(env as any).TACH_CONNECTIONS_KEY);let status='verified',summary='';
  try{summary=await verifyConnection(provider,c);}catch(e){status='failed';summary=e instanceof ConnectionError?e.message:'The provider did not verify this connection.';}
  const result=await db.prepare('UPDATE service_connections SET status=?,checked=?,summary=? WHERE provider=? AND version=?').bind(status,stamp,summary,provider,row.version).run();
  if(!result.meta.changes)throw new ConnectionError('Connection details changed during verification. Verify the current settings.',409);
  return out({ok:status==='verified',message:summary},status==='verified'?200:422);
 }catch(e){const status=e instanceof ConnectionError||e instanceof SubmissionError||e instanceof QuoteError?e.status:400;return out({error:e instanceof ConnectionError||e instanceof SubmissionError||e instanceof QuoteError?e.message:'We could not save this connection. Check the fields and try again.'},status);}
}
