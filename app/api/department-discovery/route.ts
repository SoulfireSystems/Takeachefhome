import { NextRequest, NextResponse } from 'next/server';
// No cookies, credentials, headers or private account identifiers are forwarded.
const { projectFeed } = require('../../../marketplace/discovery.cjs') as {
 projectFeed: (department:string,data:unknown) => Record<string,unknown>[]
};
import {getPublicProviders,providerFeed} from '@/lib/public-providers';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {publicPrepPartners} from '@/lib/public-prep-partners';
import catalog from '../../../marketplace/dynamic-content.json';
export const dynamic = 'force-dynamic';
export async function GET(req:NextRequest){
 const slug = req.nextUrl.searchParams.get('department') || '';
 const cfg = Object.prototype.hasOwnProperty.call(catalog,slug) ? (catalog as Record<string,{feed?:string;services?:string[];allProviders?:boolean}>)[slug] : undefined;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*'};
 if(!cfg?.feed) return NextResponse.json({error:'Department does not have a public listing feed.'},{status:400,headers});
 try {
   if(cfg.feed==='providers'){const listings=providerFeed(slug,cfg,await getPublicProviders());return NextResponse.json({listings,asOf:new Date().toISOString()},{headers});}
   if(cfg.feed==='shifts'){
     const now=new Date(),db=getSupabaseAdmin();
     const {data,error}=await db.from('talent_opportunities').select('id,opportunity_type,role,company_name,city,state,work_date,start_time,end_time,pay_type,pay_min,pay_max,description,workers_needed').eq('marketplace_lane','general').eq('status','open').eq('talent_board_approved',true).or('expires_at.is.null,expires_at.gt.'+now.toISOString()).or('work_date.is.null,work_date.gte.'+now.toISOString().slice(0,10)).order('created_at',{ascending:false}).limit(100);
     if(error)throw Error('Unavailable');
     const listings=(data||[]).map(o=>({id:o.id,kind:'shift',title:o.role,city:o.city,state:o.state,country:'United States',location:[o.city,o.state].filter(Boolean).join(', '),tags:[o.role,o.opportunity_type],description:String(o.description||'').slice(0,200),date:o.work_date||'Job / contract',rate:o.pay_min,rateMax:o.pay_max,payType:o.pay_type,spots:o.workers_needed||1,url:'/talent/board'}));
     return NextResponse.json({listings,asOf:now.toISOString()},{headers});
   }
   if(cfg.feed==='partners'){const listings=(await publicPrepPartners()).map(p=>({id:p.id,kind:'partner',title:p.name,city:p.city,state:p.state,country:'United States',location:[p.city,p.state].join(', '),tags:p.capabilities,methods:p.methods,specialty:p.turnaround,description:p.bio,url:'/prep-your-shift/capacity'}));return NextResponse.json({listings,asOf:new Date().toISOString()},{headers});}
   const endpoint='exchange';
   const res=await fetch('https://prep-your-shift.ggg398.chatgpt.site/api/'+endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error('Unavailable');
   const data:unknown=await res.json();
   const listings=projectFeed(slug,data);
   return NextResponse.json({listings,asOf:new Date().toISOString()},{headers});
 } catch {
   return NextResponse.json({error:'Directory temporarily unavailable. Try again shortly.'},{status:503,headers});
 }
}
