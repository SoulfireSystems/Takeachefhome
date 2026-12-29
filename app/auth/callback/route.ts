import {cookies} from 'next/headers';
import {nativeAccountClient} from '@/lib/native-account';
import {accountReturnPath} from '@/lib/account-return';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const url=new URL(req.url),code=url.searchParams.get('code'),jar=await cookies(),returnTo=accountReturnPath(jar.get('tach_account_return')?.value);
 const headers={'Cache-Control':'private, no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer'};
 try{if(!code||code.length>2048)throw Error();const client=await nativeAccountClient(),{error}=await client.auth.exchangeCodeForSession(code);if(error)throw Error();
  jar.set('tach_account_return','',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0});
  return new Response(null,{status:303,headers:{...headers,Location:returnTo}});
 }catch{return new Response(null,{status:303,headers:{...headers,Location:'/sign-in?notice=link_expired'}});}
}
