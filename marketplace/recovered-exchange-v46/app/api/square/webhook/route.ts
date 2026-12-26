import {reconcileCheckout,QuoteError} from '../../../../lib/platform-quotes';
import {env} from 'cloudflare:workers';
import {ConnectionError,openConfig,squareConfig,squareEvent,rawWebhook,verifySquareSignature} from '../../../../lib/service-connections';
export const dynamic='force-dynamic';
const out=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
// Public reachability only. Never disclose merchant details or payment state.
export function GET(){return out({service:'TakeaChefHome Square webhook',method:'POST'});}
export async function POST(req:Request){
 try{
  if(!env.DB)return out({error:'Connection unavailable.'},503);const db=env.DB,row=await db.prepare("SELECT * FROM service_connections WHERE provider='square'").first<any>();
  if(!row||row.status!=='verified')return out({error:'Connection verification required.'},503);
  const c=squareConfig.parse(await openConfig('square',row.sealed,(env as any).TACH_CONNECTIONS_KEY)),raw=await rawWebhook(req);
  if(!await verifySquareSignature(raw,req.headers.get('x-square-hmacsha256-signature')||'',c.signatureKey))return out({error:'Invalid event signature.'},401);
  const parsed=squareEvent.safeParse(JSON.parse(raw));if(!parsed.success)return out({accepted:false,reason:'Unsupported event.'});const event=parsed.data,p=event.data.object.payment;
  if(event.merchant_id!==c.merchantId||p.location_id!==c.locationId)return out({accepted:false,reason:'Different merchant or location.'});
  // A signed receipt is evidence only until a bound quote checkout is independently verified.
  const inserted=await db.prepare('INSERT OR IGNORE INTO square_connection_events (id,connection_version,payment_id,order_id,state,cents,currency,received) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM service_connections WHERE provider=? AND version=? AND status=?)').bind(event.event_id,row.version,p.id,p.order_id||'',p.status,p.amount_money.amount,p.amount_money.currency,new Date().toISOString(),'square',row.version,'verified').run();
  const prior=await db.prepare('SELECT id FROM square_connection_events WHERE id=?').bind(event.event_id).first();
  if(!prior)return out({error:'Connection changed during event processing.'},503);
  const reconciled=p.status==='COMPLETED'&&p.order_id?await reconcileCheckout(db,p.order_id,p.id,row.version):false;
  return out({accepted:true,duplicate:!inserted.meta.changes,quoteReconciled:reconciled,entitlementChanged:c.mode==='production'&&reconciled});
 }catch(e){return out({error:e instanceof ConnectionError||e instanceof QuoteError?e.message:'Invalid or unavailable payment event.'},e instanceof ConnectionError||e instanceof QuoteError?e.status:400);}
}
