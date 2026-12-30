import {NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {flushMarketplaceNotifications} from '@/lib/marketplace-notification-worker';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;
 const header=req.headers.get('authorization')||'';
 const expected=secret?'Bearer '+secret:'';
 if(!secret||Buffer.byteLength(header)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(header),Buffer.from(expected)))return NextResponse.json({error:'Unauthorized'},{status:401});
 const result=await flushMarketplaceNotifications(20);
 return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
}
