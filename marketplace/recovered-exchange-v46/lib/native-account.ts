import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {env} from 'cloudflare:workers';
export function accountReturnPath(value:unknown){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\r\n\0]/.test(value))return '/account';
 try{const url=new URL(value,'https://takeachefhome.invalid');if(url.origin!=='https://takeachefhome.invalid')return '/account';if(['/signin-with-chatgpt','/signout-with-chatgpt','/callback'].includes(url.pathname))return '/account';return url.pathname+url.search;}catch{return '/account';}
}
export async function nativeAccountClient(){
 const url=String((env as any).SUPABASE_URL||''),key=String((env as any).SUPABASE_PUBLISHABLE_KEY||'');
 if(!url||!key)throw Error('Account sign-in is temporarily unavailable.');
 const jar=await cookies();
 return createServerClient(url,key,{
  cookieOptions:{httpOnly:true,secure:true,sameSite:'lax',path:'/'},
  auth:{autoRefreshToken:false,detectSessionInUrl:false},
  cookies:{
   getAll:()=>jar.getAll(),
   setAll(values){try{for(const {name,value,options} of values)jar.set(name,value,{...options,httpOnly:true,secure:true,sameSite:'lax',path:'/'});}catch{/* Read-only server renders cannot write cookies; the auth route refreshes them before client API work. */}}
  }
 });
}
export async function verifiedAccountUser(){
 try{const client=await nativeAccountClient(),{data,error}=await client.auth.getUser(),u=data?.user;
  if(error||!u?.id||!u.email||!u.email_confirmed_at)return null;
  const name=typeof u.user_metadata?.full_name==='string'?u.user_metadata.full_name.slice(0,120):u.email;
  // Editable metadata is presentation only. Account ID and verified email come from Auth.
  return {userId:'account:'+u.id,email:u.email,displayName:name,fullName:name,isTalentOwner:u.app_metadata?.role==='owner'};
 }catch{return null;}
}
