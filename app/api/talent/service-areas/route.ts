import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {normalizeServiceAreas} from '@/lib/service-areas';
import {idOk} from '@/lib/chef-request-workspace';
export const dynamic='force-dynamic';
const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 const u=await verifiedNativeAccount();if(!u)return out({error:'Sign in to manage your service areas.'},401);
 try{const db=getSupabaseAdmin();const result=await db.from('provider_profiles').select('id,card_number,display_name,city,state,status,owner_paused,service_areas').eq('account_id',u.id).order('card_number').limit(30);
 if(result.error)return out({error:'Unable to load service areas.'},503);
 return out({listings:result.data||[]});}catch{return out({error:'Unable to load service areas.'},503);}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your listing page.'},403);
 const u=await verifiedNativeAccount();if(!u)return out({error:'Sign in to manage your service areas.'},401);
 let b:Record<string,unknown>;try{b=await req.json();if(!b||typeof b!=='object'||Array.isArray(b))throw Error()}catch{return out({error:'Invalid request.'},400);}
 const areas=normalizeServiceAreas(b.areas);
 if(!idOk(b.provider_id)||areas===null||b.confirm_public!==true)return out({error:'Enter valid city/state pairs and confirm your coverage.'},400);
 try{const result=await getSupabaseAdmin().rpc('save_provider_service_areas',{p_account:u.id,p_provider:b.provider_id,p_areas:areas});
 if(result.error)return out({error:result.error.code==='42501'?'This listing cannot be changed by your account.':result.error.code==='22023'?'Check your service areas.':'Unable to save service areas.'},result.error.code==='42501'?403:result.error.code==='22023'?400:503);
 return out({ok:true});}catch{return out({error:'Unable to save service areas.'},503);}
}
