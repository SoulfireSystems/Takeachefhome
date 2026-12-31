import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {talentSafetyCodes} from '@/lib/talent-approval';
import {createHmac} from 'node:crypto';
export const dynamic='force-dynamic';
const result=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const text=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const time=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return result({error:'Use the opening form on this website.'},403);
 const account=await verifiedNativeAccount();if(!account)return result({error:'Sign in to post an opening.'},401);
 try{
  if(!req.body||Number(req.headers.get('content-length'))>8192)return result({error:'Request too large.'},413);
  const reader=req.body.getReader(),decoder=new TextDecoder();let size=0,raw='';try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return result({error:'Request too large.'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}
  const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))return result({error:'Invalid request.'},400);
  const role=text(b.role,100),company=text(b.company_name,140),city=text(b.city,100),state=text(b.state,2).toUpperCase(),description=text(b.description,2000),contact=text(b.contact_name,100),type=text(b.opportunity_type,10),payType=text(b.pay_type,10),pay=Number(b.pay),workDate=text(b.work_date,10),deadline=text(b.expires_at,10),start=text(b.start_time,5),end=text(b.end_time,5),workers=Number(b.workers_needed),today=new Date().toISOString().slice(0,10);
  if(!role||!company||!city||!/^[A-Z]{2}$/.test(state)||description.length<30||!contact||!['job','shift'].includes(type)||!['hourly','daily','flat','salary'].includes(payType)||!Number.isInteger(pay)||pay<1||pay>100000||b.terms!=='accepted')return result({error:'Complete all opening details, paid rate and terms.'},400);
  if(type==='job'&&(!date(deadline)||deadline<today)||type==='shift'&&(!date(workDate)||workDate<today||!time(start)||!time(end)||start===end||!Number.isInteger(workers)||workers<1||workers>100))return result({error:'Choose valid future dates, shift times and crew size.'},400);
  if(talentSafetyCodes({professional_name:company,first_name:contact,primary_role:role,bio:description,city}).length)return result({error:'Remove unsafe links, code, or requests for credentials or unusual payments.'},422);
  const db=getSupabaseAdmin();const {data:member,error:memberError}=await db.from('talent_profiles').select('application_status').eq('account_id',account.id).maybeSingle();if(memberError||member&&['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'].includes(member.application_status))return result({error:'Account unavailable.'},403);const secret=process.env.TALENT_ADMIN_KEY;if(!secret)return result({error:'Opening submission is temporarily unavailable.'},503);
  const key='opportunity-post:'+createHmac('sha256',secret).update(account.id).digest('hex');
  const rate=await db.rpc('account_rate_limit',{p_key:key,p_seconds:3600,p_limit:5});if(rate.error)return result({error:'Opening submission is temporarily unavailable.'},503);if(rate.data!==true)return result({error:'Too many openings submitted. Please wait before posting another.'},429);
  const {data,error}=await db.from('talent_opportunities').insert({employer_account_id:account.id,role,company_name:company,city,state,description,contact_name:contact,contact_email:account.email,opportunity_type:type,pay_type:payType,pay_min:pay,pay_max:pay,hourly_rate:payType==='hourly'?pay:null,marketplace_lane:'general',status:'pending_review',talent_board_approved:false,poster_terms_accepted:true,work_date:type==='shift'?workDate:null,start_time:type==='shift'?start:null,end_time:type==='shift'?end:null,workers_needed:type==='shift'?workers:null,expires_at:type==='job'?deadline+'T23:59:59.999Z':null}).select('id').single();
  if(error||!data)return result({error:'Unable to save opening. Try again shortly.'},503);return result({ok:true,id:data.id,status:'pending_review'},201);
 }catch{return result({error:'Invalid or unavailable opening submission.'},400);}
}
