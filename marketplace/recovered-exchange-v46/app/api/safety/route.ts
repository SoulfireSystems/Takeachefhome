import {env} from 'cloudflare:workers';
import {getAccountUser} from '../../account-auth';
import {isSiteAdmin} from '../../../lib/site-account';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
 if(!isSiteAdmin(await getAccountUser()))return Response.json({error:'Owner access required.'},{status:403,headers});
 try{
  if(!env.DB)throw Error('Unavailable');
  const events=await env.DB.prepare('SELECT id,lane,action,decision,codes,created FROM submission_safety_events ORDER BY created DESC LIMIT 100').all();
  const reviews=await env.DB.prepare('SELECT id,decision,reason,created FROM intake_reviews ORDER BY created DESC LIMIT 100').all();
  const heartbeat=await env.DB.prepare('SELECT checked FROM agent_heartbeats WHERE id=?').bind('intake').first();
  return Response.json({events:events.results.map((e:any)=>({...e,codes:JSON.parse(e.codes)})),reviews:reviews.results,heartbeat,mode:'Automatic submission safeguards',retentionDays:30,limit:100,modelAgentActive:null},{headers});
 }catch{return Response.json({error:'Safety activity is temporarily unavailable. Please try again.'},{status:503,headers});}
}
