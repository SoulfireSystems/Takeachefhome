import { NextRequest, NextResponse } from 'next/server';
// No cookies, credentials, headers or private account identifiers are forwarded.
const { projectFeed } = require('../../../marketplace/discovery.cjs') as {
 projectFeed: (department:string,data:unknown) => Record<string,unknown>[]
};
import {getPublicProviders,providerFeed} from '@/lib/public-providers';
import catalog from '../../../marketplace/dynamic-content.json';
export const dynamic = 'force-dynamic';
export async function GET(req:NextRequest){
 const slug = req.nextUrl.searchParams.get('department') || '';
 const cfg = Object.prototype.hasOwnProperty.call(catalog,slug) ? (catalog as Record<string,{feed?:string;services?:string[];allProviders?:boolean}>)[slug] : undefined;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*'};
 if(!cfg?.feed) return NextResponse.json({error:'Department does not have a public listing feed.'},{status:400,headers});
 try {
   if(cfg.feed==='providers'){const listings=providerFeed(slug,cfg,await getPublicProviders());return NextResponse.json({listings,asOf:new Date().toISOString()},{headers});}
   const endpoint=cfg.feed==='shifts'?'market':'exchange';
   const res=await fetch('https://prep-your-shift.ggg398.chatgpt.site/api/'+endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error('Unavailable');
   const data:unknown=await res.json();
   const listings=projectFeed(slug,data);
   return NextResponse.json({listings,asOf:new Date().toISOString()},{headers});
 } catch {
   return NextResponse.json({error:'Directory temporarily unavailable. Try again shortly.'},{status:503,headers});
 }
}
