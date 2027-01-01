import {flushMarketplaceNotifications} from '@/lib/marketplace-notification-worker';
import { NextRequest,NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import {verifiedNativeAccount} from '@/lib/native-account';
import { getTalentProfileId } from '@/lib/talent-session';

const listingFields='id,opportunity_type,role,company_name,city,state,work_date,start_time,end_time,pay_type,pay_min,pay_max,description,employment_type,workers_needed,venue_area,requirements,expires_at,marketplace_lane,urgency,hourly_rate,created_at,status';

async function talentId(){return await getTalentProfileId();}

export async function GET(req:NextRequest){
  const id=await talentId();
  if(!id)return NextResponse.json({error:'Please access the board from your Talent Home.'},{status:401});
  const supabase=getSupabaseAdmin();
  const now=new Date().toISOString();
  const {searchParams}=new URL(req.url);
  let query=supabase.from('talent_opportunities').select(listingFields)
   .eq('talent_board_approved',true).eq('status','open')
   .or(`expires_at.is.null,expires_at.gt.${now}`).or(`work_date.is.null,work_date.gte.${now.slice(0,10)}`)
   .order('created_at',{ascending:false}).limit(100);
  const state=searchParams.get('state')?.trim().toUpperCase()||'';
  const kind=searchParams.get('type')?.trim()||'';
  if(state&&/^[A-Z]{2}$/.test(state))query=query.eq('state',state);
  if(kind&&kind.length<=60)query=query.eq('opportunity_type',kind);
  const [{data:listings,error}, {data:interests,error:interestError}]=await Promise.all([
    query,
    supabase.from('talent_board_interests').select('opportunity_id,status,created_at').eq('talent_profile_id',id).order('created_at',{ascending:false}).limit(200)
  ]);
  if(error||interestError)return NextResponse.json({error:'Unable to load your opportunities right now.'},{status:500});
  const historyIds=(interests||[]).filter(i=>['interested','reviewed','shortlisted','selected','declined'].includes(i.status)).map(i=>i.opportunity_id);
  const history=historyIds.length?await supabase.from('talent_opportunities').select(listingFields).in('id',historyIds):{data:[],error:null};
  if(history.error)return NextResponse.json({error:'Unable to load application history.'},{status:503});
  const account=await verifiedNativeAccount();
  const selected=(interests||[]).filter(i=>i.status==='selected').map(i=>i.opportunity_id);
  const own=account?await supabase.from('talent_profiles').select('id').eq('id',id).eq('account_id',account.id).maybeSingle():{data:null};
  const contacts=selected.length&&own.data?await supabase.from('talent_opportunities').select('id,contact_email').in('id',selected).not('employer_account_id','is',null):{data:[]};
  const contactMap=new Map((contacts.data||[]).map(x=>[x.id,x.contact_email]));
  const merged=new Map((listings||[]).map(x=>[x.id,{...x,employer_contact:null as string|null}]));
  for(const x of history.data||[]){if(state&&x.state!==state||kind&&x.opportunity_type!==kind)continue;merged.set(x.id,{...x,employer_contact:contactMap.get(x.id)||null});}
  return NextResponse.json({opportunities:Array.from(merged.values()),interests:interests||[]},{headers:{'Cache-Control':'no-store'}});
}

export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return NextResponse.json({error:'Use the Opportunity Board on this website.'},{status:403});
 const account=await verifiedNativeAccount();if(!account)return NextResponse.json({error:'Sign in and connect your Talent Passport first.'},{status:401});
 try{
  const raw=await req.text();if(raw.length>4096)return NextResponse.json({error:'Request too large.'},{status:413});
  const body=JSON.parse(raw);
  if(typeof body?.opportunity_id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.opportunity_id)||!['save','interest','withdraw'].includes(body.action))return NextResponse.json({error:'Invalid board action.'},{status:400});
  const {data,error}=await getSupabaseAdmin().rpc('worker_opening_action',{p_actor:account.id,p_opening:body.opportunity_id,p_action:body.action,p_note:typeof body.note==='string'?body.note.trim().slice(0,400):''});
  if(error)return NextResponse.json({error:error.code==='42501'?'Connect an eligible Talent Passport or choose another opening.':error.code==='22023'?error.message:'Unable to update your application.'},{status:error.code==='42501'?403:error.code==='22023'?409:503});
  if(body.action!=='save')await flushMarketplaceNotifications();return NextResponse.json({ok:true,status:data});
 }catch{return NextResponse.json({error:'Invalid application request.'},{status:400});}
}
