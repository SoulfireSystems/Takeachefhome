import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {readTalentCookieProfileId} from '@/lib/talent-session';
import {getSupabaseAdmin} from '@/lib/supabase-server';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});

export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use the Talent account setup page.'},403);
 try{
  const owner=await verifiedNativeAccount();
  if(!owner)return out({error:'Confirm your email and sign in before connecting your Passport.'},401);
  const db=getSupabaseAdmin();
  const {data:linked,error:lookupError}=await db.from('talent_profiles').select('id').eq('account_id',owner.id).maybeSingle();
  if(lookupError)return out({error:'Unable to open your Passport. Try again.'},503);
  const id=await readTalentCookieProfileId();
  if(linked?.id){
   if(id&&id!==linked.id)return out({error:'This account already owns a different Passport. Contact support rather than creating another.'},409);
   return out({ok:true,next:'/talent/home'});
  }
  if(!id)return out({error:'Open this page in the browser where your Passport was registered, or contact support to verify ownership.'},409);
  const {data:profile,error}=await db.from('talent_profiles').select('id,email,account_id').eq('id',id).maybeSingle();
  if(error||!profile||profile.account_id||String(profile.email).trim().toLowerCase()!==owner.email)return out({error:'The verified account email does not match this saved Passport, or the Passport is already connected. Contact support.'},409);
  // Never link on email alone: require the signed registration session, verified
  // Supabase account and explicit same-origin activation. Conditional write
  // prevents replacing another owner's link during a concurrent activation.
  const saved=await db.from('talent_profiles').update({account_id:owner.id,updated_at:new Date().toISOString()}).eq('id',profile.id).eq('email',profile.email).is('account_id',null).select('id').maybeSingle();
  if(saved.error||!saved.data)return out({error:'The Passport could not be connected. Return to setup or contact support.'},409);
  return out({ok:true,next:'/talent/home'});
 }catch{return out({error:'Account setup is temporarily unavailable. Your saved Passport is not lost.'},503);}
}
