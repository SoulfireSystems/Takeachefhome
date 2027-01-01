import {NextRequest,NextResponse} from 'next/server';
import {createHmac} from 'node:crypto';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {APPROVAL_FIELDS,membershipStatus,talentSafetyCodes} from '@/lib/talent-approval';
import {RECOVERY_FIELDS,normalizeRecoveryId,recoverableDraft} from '@/lib/talent-recovery';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const unavailable=()=>out({error:'We could not recover this Passport. Check your Talent ID and the email you verified. If it still does not work, contact support. Do not register again.'},409);
async function readId(req:Request){
 if(Number(req.headers.get('content-length'))>512||!req.body)return null;
 const reader=req.body.getReader();let total=0,body='';const decoder=new TextDecoder();
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512){await reader.cancel();return null;}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();return normalizeRecoveryId(JSON.parse(body)?.talentId);}
 catch{return null;}finally{reader.releaseLock();}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use the Talent account setup page.'},403);
 try{
  const owner=await verifiedNativeAccount();if(!owner)return out({error:'Sign in with your verified email before recovering your Passport.'},401);
  const db=getSupabaseAdmin(),secret=process.env.TALENT_ADMIN_KEY;
  if(!secret)return out({error:'Recovery is temporarily unavailable. Your Passport is saved.'},503);
  const rate=await db.rpc('account_rate_limit',{p_key:'talent-recover:'+createHmac('sha256',secret).update('talent-recover|'+owner.id).digest('hex'),p_seconds:3600,p_limit:5});
  if(rate.error)return out({error:'Recovery is temporarily unavailable. Your Passport is saved.'},503);
  if(rate.data!==true)return out({error:'Too many recovery attempts. Wait before trying again.'},429);
  const requestedId=await readId(req);if(!requestedId)return out({error:'Enter the Talent ID shown on your registration confirmation.'},400);
  // A verified email is necessary but never sufficient: require the original
  // Talent ID and exactly one eligible, unlinked, self-reported short draft.
  // Do not reveal whether a different email or Talent ID exists.
  const already=await db.from('talent_profiles').select('id').eq('account_id',owner.id).limit(1);
  if(already.error)return out({error:'Recovery is temporarily unavailable.'},503);
  if(already.data?.length)return unavailable();
  const emailPattern=owner.email.replace(/[\\%_]/g,'\\$&');
  const candidates=await db.from('talent_profiles').select(APPROVAL_FIELDS+','+RECOVERY_FIELDS).ilike('email',emailPattern).limit(2);
  if(candidates.error)return out({error:'Recovery is temporarily unavailable.'},503);
  const profile=candidates.data?.length===1?candidates.data[0] as unknown as Record<string,unknown>:null;
  if(!profile||!recoverableDraft(profile,owner.email,requestedId)||talentSafetyCodes(profile).length)return unavailable();
  const status=membershipStatus(profile,true,false);
  // Preserve the original record and reject concurrent updates/linking.
  const saved=await db.from('talent_profiles').update({account_id:owner.id,application_status:status,updated_at:new Date().toISOString()}).eq('id',String(profile.id)).eq('talent_id',requestedId).eq('email',owner.email).eq('source','marketplace-studio-join').is('account_id',null).eq('application_status',String(profile.application_status)).eq('updated_at',String(profile.updated_at)).select('id').maybeSingle();
  if(saved.error||!saved.data)return unavailable();
  return out({ok:true,next:'/talent/home'});
 }catch{return out({error:'Recovery is temporarily unavailable. Your saved Passport is not lost.'},503);}
}
