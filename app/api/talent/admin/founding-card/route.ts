import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
export const dynamic='force-dynamic';
const out=(b:unknown,s=200)=>NextResponse.json(b,{status:s,headers:{'Cache-Control':'private, no-store'}});
async function owner(){
 const u=await verifiedNativeAccount();if(!u?.isMasterAdmin)return null;
 const {data,error}=await getSupabaseAdmin().auth.admin.getUserById(u.id);
 return !error&&data.user?.app_metadata?.role==='owner'&&data.user.email_confirmed_at?u:null;
}
export async function GET(){
 const u=await owner();if(!u)return out({error:'Owner sign-in required.'},403);
 const r=await getSupabaseAdmin().from('provider_profiles').select('id,card_number,display_name,account_id,status').eq('card_number',1).maybeSingle();
 if(r.error||!r.data)return out({error:'The Founding Card could not be found.'},404);
 return out({name:r.data.display_name,linked:r.data.account_id===u.id,claimable:!r.data.account_id&&r.data.status==='active'});
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your owner dashboard.'},403);
 const u=await owner();if(!u)return out({error:'Owner sign-in required.'},403);
 let body;try{body=await req.json()}catch{return out({error:'Invalid confirmation.'},400);}
 if(body?.confirm!=='connect-founding-card-001')return out({error:'Confirm ownership of Founding Card #001.'},400);
 const r=await getSupabaseAdmin().from('provider_profiles').update({account_id:u.id,updated_at:new Date().toISOString()}).eq('card_number',1).eq('status','active').is('account_id',null).select('id').maybeSingle();
 if(r.error||!r.data)return out({error:'Card already connected or unavailable. Refresh and contact support if needed.'},409);
 return out({ok:true});
}
