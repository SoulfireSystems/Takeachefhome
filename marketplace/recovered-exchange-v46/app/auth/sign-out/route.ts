import {nativeAccountClient} from '../../../lib/native-account';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 try{const client=await nativeAccountClient();await client.auth.signOut({scope:'local'});}catch{}
 return new Response(null,{status:303,headers:{Location:'/','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
