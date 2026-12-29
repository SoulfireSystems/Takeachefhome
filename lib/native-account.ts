import 'server-only';
import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';

export async function nativeAccountClient(){
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)throw Error('Account access unavailable');
  const jar=await cookies();
  // Reuse the existing project-wide Supabase SSR session. The server verifies
  // the token with Auth; cookie contents and user-editable metadata aren't proof.
  return createServerClient(url,key,{
   cookieOptions:{httpOnly:true,secure:true,sameSite:'lax',path:'/'},
   auth:{autoRefreshToken:false,detectSessionInUrl:false},
   cookies:{getAll:()=>jar.getAll(),setAll(values){try{for(const {name,value,options} of values)jar.set(name,value,{...options,httpOnly:true,secure:true,sameSite:'lax',path:'/'});}catch{/* Server components cannot set cookies. */}}}
  });
}

export async function verifiedNativeAccount(){
 try{
  const client=await nativeAccountClient();
  const {data,error}=await client.auth.getUser();
  const u=data?.user;if(error||!u?.id||!u.email||!u.email_confirmed_at)return null;
  return {id:u.id,email:u.email.trim().toLowerCase(),name:typeof u.user_metadata?.full_name==='string'?u.user_metadata.full_name.slice(0,120):'',isMasterAdmin:u.app_metadata?.role==='owner'||u.app_metadata?.role==='super_admin'};
 }catch{return null;}
}
