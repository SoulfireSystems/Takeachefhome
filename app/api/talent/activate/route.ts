import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {readTalentCookieProfileId} from '@/lib/talent-session';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {APPROVAL_FIELDS,membershipStatus} from '@/lib/talent-approval';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});

export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use the Talent account setup page.'},403);
 try{
  const owner=await verifiedNativeAccount();
  if(!owner)return out({error:'Confirm your email and sign in before connecting your Passport.'},401);
  const db=getSupabaseAdmin();
  const {data:linked,error:lookupError}=await db.from('talent_profiles').select(APPROVAL_FIELDS).eq('account_id',owner.id).maybeSingle();
  if(lookupError)return out({error:'Unable to open your Passport. Try again.'},503);
  const id=await readTalentCookieProfileId();
  if(linked?.id){
   if(linked.application_status==='REMOVED')return out({error:'This Passport is unavailable. Contact support for assistance.'},403);
   if(id&&id!==linked.id)return out({error:'This account already owns a different Passport. Contact support rather than creating another.'},409);
   const duplicate=await db.from('talent_profiles').select('id').eq('email',linked.email).neq('id',linked.id).limit(1);
   if(duplicate.error)return out({error:'Unable to check your registration. Try again.'},503);
   const status=membershipStatus(linked,true,!!duplicate.data?.length);
   if(status!==linked.application_status){
    const updated=await db.from('talent_profiles').update({application_status:status,...(status==='REVIEWING'?{available_now:false}:{}),updated_at:new Date().toISOString()}).eq('id',linked.id).eq('account_id',owner.id).eq('application_status',linked.application_status).select('id').maybeSingle();
    if(updated.error||!updated.data)return out({error:'Unable to refresh your membership. Try again.'},409);
   }
   return out({ok:true,next:'/talent/home'});
  }
  if(!id)return out({error:'Open this page in the browser where your Passport was registered, or contact support to verify ownership.'},409);
  const {data:profile,error}=await db.from('talent_profiles').select(APPROVAL_FIELDS).eq('id',id).maybeSingle();
  if(error||!profile||profile.application_status==='REMOVED'||profile.account_id||String(profile.email).trim().toLowerCase()!==owner.email)return out({error:'The verified account email does not match this saved Passport, or the Passport is already connected. Contact support.'},409);
  // Never link on email alone: require the signed registration session, verified
  // Supabase account and explicit same-origin activation. Conditional write
  // prevents replacing another owner's link during a concurrent activation.
  const duplicate=await db.from('talent_profiles').select('id').eq('email',profile.email).neq('id',profile.id).limit(1);
  if(duplicate.error)return out({error:'Unable to check your registration. Try again.'},503);
  const status=membershipStatus(profile,true,!!duplicate.data?.length);
  const saved=await db.from('talent_profiles').update({account_id:owner.id,application_status:status,...(status==='REVIEWING'?{available_now:false}:{}),updated_at:new Date().toISOString()}).eq('id',profile.id).eq('email',profile.email).is('account_id',null).eq('application_status',profile.application_status).select('id').maybeSingle();
  if(saved.error||!saved.data)return out({error:'The Passport could not be connected. Return to setup or contact support.'},409);
  return out({ok:true,next:'/talent/home'});
 }catch{return out({error:'Account setup is temporarily unavailable. Your saved Passport is not lost.'},503);}
}
