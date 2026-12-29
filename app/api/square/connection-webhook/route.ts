import {NextRequest,NextResponse} from 'next/server';
import {processConnectionWebhook,ConnectionCheckoutError} from '@/lib/square-connection-checkout';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
 try{
  const raw=await req.text();if(raw.length>1000000)return NextResponse.json({error:'Too large'},{status:413});
  await processConnectionWebhook(raw,req.headers.get('x-square-hmacsha256-signature'));
  console.info('Square connection webhook: accepted signed delivery');
  return NextResponse.json({received:true});
 }catch(e){const status=e instanceof ConnectionCheckoutError&&e.status<409?e.status:503;console.warn('Square connection webhook: rejected delivery',status);return NextResponse.json({error:'Webhook not processed'},{status});}
}
