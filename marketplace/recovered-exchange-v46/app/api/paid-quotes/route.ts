import {env} from 'cloudflare:workers';
import {getAccountUser} from '../../account-auth';
import {boundedJSON,protectSubmission,SubmissionError} from '../../../lib/submission-safety';
import {isMarketplaceSubmission} from '../../../lib/marketplace-origin';
import {QuoteError,feeTiers,beginCheckout,checkoutAvailable,checkoutRow,checkCheckout,customerStatus} from '../../../lib/platform-quotes';
export const dynamic='force-dynamic';
const out=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
function error(e:unknown){return out({error:e instanceof QuoteError||e instanceof SubmissionError?e.message:'The request could not be confirmed. Check your details and retry.'},e instanceof QuoteError||e instanceof SubmissionError?e.status:400);}
export async function GET(req:Request){
 try{
  if(!env.DB)return out({available:false},503);
  const db=env.DB,id=new URL(req.url).searchParams.get('id');
  if(!id)return out({available:await checkoutAvailable(db),tiers:feeTiers});
  const u=await getAccountUser();if(!u)return out({error:'Sign in to your account to view the request.'},401);
  const row=await checkoutRow(db,id);if(!row||row.owner!==u.userId||row.mode!=='production')return out({error:'Request not found.'},404);
  return out(customerStatus(row));
 }catch(e){return error(e);}
}
export async function POST(req:Request){
 try{
  if(!isMarketplaceSubmission(req))return out({error:'Use the website.'},403);
  if(!env.DB)return out({error:'Request service unavailable.'},503);
  const u=await getAccountUser();if(!u)return out({error:'Sign in to continue.'},401);
  const b=await boundedJSON(req,16000),db=env.DB;
  if(b.action==='begin')return out(await beginCheckout(db,u,b,req,protectSubmission),201);
  if(b.action!=='check')return out({error:'Unknown action.'},400);
  const row=await checkoutRow(db,String(b.id||''));if(!row||row.owner!==u.userId||row.mode!=='production')return out({error:'Request not found.'},404);
  await protectSubmission(db,req,u.userId,'paid-quote','check',{},30);
  if(row.state==='CREATING')return out(await beginCheckout(db,u,{id:row.id,tier:row.tier,data:JSON.parse(row.data)},req,protectSubmission));
  return out(customerStatus(await checkCheckout(db,row)));
 }catch(e){return error(e);}
}
