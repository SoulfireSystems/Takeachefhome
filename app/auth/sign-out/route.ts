import {nativeAccountClient} from '@/lib/native-account';
import {cookies} from 'next/headers';
import {TALENT_COOKIE,talentCookieOptions} from '@/lib/talent-session';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 try{const client=await nativeAccountClient();await client.auth.signOut({scope:'local'});}catch{}
 (await cookies()).set(TALENT_COOKIE,'',{...talentCookieOptions(),maxAge:0});
 return new Response(null,{status:303,headers:{Location:'/','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
