import {flushMarketplaceNotifications} from '@/lib/marketplace-notification-worker';
import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
export const dynamic='force-dynamic';
const reply=(x:unknown,status=200)=>NextResponse.json(x,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);
export async function GET(){
 const a=await verifiedNativeAccount();if(!a)return reply({error:'Sign in to manage your openings.'},401);
 const db=getSupabaseAdmin();
 const {data:profile,error:pe}=await db.from('talent_profiles').select('application_status').eq('account_id',a.id).maybeSingle();
 if(pe||profile&&['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'].includes(profile.application_status))return reply({error:'Account unavailable.'},403);
 const {data:openings,error}=await db.from('talent_opportunities').select('id,role,opportunity_type,company_name,city,state,work_date,status,workers_needed,created_at,expires_at').eq('employer_account_id',a.id).eq('marketplace_lane','general').order('created_at',{ascending:false}).limit(100);
 if(error)return reply({error:'Unable to load openings.'},503);
 const ids=(openings||[]).map(o=>o.id);
 if(!ids.length)return reply({openings:[],applications:[]});
 const {data:apps,error:ae}=await db.from('talent_board_interests').select('id,opportunity_id,talent_profile_id,status,note,created_at').in('opportunity_id',ids).in('status',['interested','reviewed','shortlisted','declined','selected']).order('created_at',{ascending:false}).limit(500);
 if(ae)return reply({error:'Unable to load applicants.'},503);
 const pids=Array.from(new Set((apps||[]).map(x=>x.talent_profile_id)));
 const profiles=pids.length?await db.from('talent_profiles').select('id,account_id,first_name,last_name,primary_role,city,state,application_status').in('id',pids):{data:[],error:null};
 if(profiles.error)return reply({error:'Unable to load applicant profiles.'},503);
 const people=new Map((profiles.data||[]).map(p=>[p.id,p]));
 const applications=await Promise.all((apps||[]).map(async x=>{
  const p=people.get(x.talent_profile_id);
  if(!p||!p.account_id||['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'].includes(p.application_status))return null;
  let contact:string|null=null;
  if(x.status==='selected'){const {data}=await db.auth.admin.getUserById(p.account_id);if(data?.user?.email_confirmed_at)contact=data.user.email||null;}
  return {id:x.id,opportunity_id:x.opportunity_id,status:x.status,note:x.note,created_at:x.created_at,name:p.first_name+' '+p.last_name,role:p.primary_role,city:p.city,state:p.state,contact};
 }));
 return reply({openings:openings||[],applications:applications.filter(Boolean)});
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Use this website to manage openings.'},403);
 const a=await verifiedNativeAccount();if(!a)return reply({error:'Sign in first.'},401);
 try{
  const raw=await req.text();if(raw.length>2048)return reply({error:'Request too large.'},413);
  const b=JSON.parse(raw);if(!uuid(b?.opening)||!['reviewed','shortlisted','declined','selected','close','cancel'].includes(b.action)||(!['close','cancel'].includes(b.action)&&!uuid(b.interest)))return reply({error:'Invalid action.'},400);
  const {data,error}=await getSupabaseAdmin().rpc('employer_opening_action',{p_actor:a.id,p_opening:b.opening,p_action:b.action,p_interest:b.interest||null});
  if(error)return reply({error:error.code==='42501'?'Opening unavailable.':error.code==='22023'?error.message:'Unable to update opening.'},error.code==='42501'?403:error.code==='22023'?409:503);
  await flushMarketplaceNotifications();return reply({ok:true,status:data});
 }catch{return reply({error:'Invalid action.'},400);}
}
