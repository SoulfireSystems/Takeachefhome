import {isMarketplaceSubmission,accountCallbackOrigin} from '../../../lib/marketplace-origin';
import {cookies} from 'next/headers';
import {env} from 'cloudflare:workers';
import {boundedJSON,protectSubmission,SubmissionError} from '../../../lib/submission-safety';
import {accountReturnPath,nativeAccountClient} from '../../../lib/native-account';
export const dynamic='force-dynamic';
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer'}});
// Never echo provider errors, which may expose account details or tokens.
function emailDeliveryError(error:{code?:string;status?:number},action:'signup'|'forgot'){
 const rateLimited=error.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(error.code||'');
 if(rateLimited)return out({error:'Account emails are temporarily rate limited. Your information is not the problem. Please wait before requesting another email. Existing accounts can still sign in.',code:'email_rate_limited'},429);
 if(['email_address_not_authorized','email_address_invalid','unexpected_failure','hook_timeout','hook_timeout_after_retry'].includes(error.code||''))return out({error:'We could not send an account email right now. Please try again later.',code:'email_unavailable'},503);
 return action==='signup'?out({error:'We could not create your account right now. Check your details and try again later.'},400):out({error:'We could not request a reset link right now. Please try again later.'},503);
}
export async function GET(){return out({passwordSignIn:true,confirmationRequired:true});}
export async function POST(req:Request){
 if(!isMarketplaceSubmission(req))return out({error:'Use the account form on this website.'},403);
 try{
  const b=await boundedJSON(req,4000),action=String(b.action||''),jar=await cookies(),client=await nativeAccountClient();
  if(action==='refresh'){
   const {data}=await client.auth.getSession();if(!data.session)return out({ok:true,refreshed:false});
   if(!b.force&&(data.session.expires_at||0)>Date.now()/1000+60)return out({ok:true,refreshed:false});
   const {error}=await client.auth.refreshSession();return error?out({error:'Please sign in again.'},401):out({ok:true,refreshed:true});
  }
  if(!env.DB)throw Error('Account access is temporarily unavailable.');
  await protectSubmission(env.DB,req,null,'native-account',action,{},30);
  if(action==='logout'){await client.auth.signOut({scope:'local'});return out({ok:true,next:'/'});}
  if(action==='reset'){
   const {data,error}=await client.auth.getUser();if(error||!data.user?.email_confirmed_at)return out({error:'Open a valid password-reset link or sign in first.'},401);
   if(typeof b.password!=='string'||b.password.length<12||b.password.length>128)return out({error:'Use a password of 12–128 characters.'},400);
   const result=await client.auth.updateUser({password:b.password});if(result.error)return out({error:'We could not update your password. Try a different password or request another reset link.'},400);
   return out({ok:true,next:'/account'});
  }
  const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return out({error:'Enter a valid email address.'},400);
  const returnTo=accountReturnPath(b.returnTo),origin=accountCallbackOrigin(req);
  if(action==='forgot'){
   jar.set('tach_account_return','/reset-password',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:3600});
   const result=await client.auth.resetPasswordForEmail(email,{redirectTo:origin+'/auth/callback'});
   if(result.error)return emailDeliveryError(result.error,'forgot');
   return out({ok:true,message:'If this address has an account, follow the newest password-reset email in the same browser where you requested it. Check your spam folder too.'});
  }
  if(typeof b.password!=='string'||b.password.length>128||(action==='signup'?b.password.length<12:b.password.length<1))return out({error:action==='signup'?'Use a password of 12–128 characters.':'Enter your password.'},400);
  if(action==='login'){
   const result=await client.auth.signInWithPassword({email,password:b.password});
   if(result.error||!result.data.user?.email_confirmed_at)return out({error:'Check your email and password. Confirm your email before signing in.'},401);
   return out({ok:true,next:returnTo});
  }
  if(action==='signup'){
   const name=typeof b.name==='string'?b.name.trim().slice(0,120):'';if(name.length<2)return out({error:'Enter your name.'},400);
   jar.set('tach_account_return',returnTo,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:3600});
   const result=await client.auth.signUp({email,password:b.password,options:{data:{full_name:name},emailRedirectTo:origin+'/auth/callback'}});
   if(result.error)return emailDeliveryError(result.error,'signup');
   if(result.data.session&&result.data.user?.email_confirmed_at)return out({ok:true,next:returnTo});
   return out({ok:true,message:'Confirm your email before signing in. Open the confirmation link in the same browser, then return to TakeaChefHome.'});
  }
  return out({error:'Choose an account action.'},400);
 }catch(e){return out({error:e instanceof SubmissionError?e.message:'Account access is temporarily unavailable. Please try again.'},e instanceof SubmissionError?e.status:503);}
}
