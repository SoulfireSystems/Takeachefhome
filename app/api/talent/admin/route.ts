import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';

import {galleryPhotos,ownedPhoto} from '@/lib/talent-media';
import { verifiedNativeAccount } from '@/lib/native-account';
import {talentSafetyCodes,membershipStatus} from '@/lib/talent-approval';
import {canModerateTalent,moderationStatus,REMOVED_TALENT_STATUS} from '@/lib/talent-moderation';
export const dynamic='force-dynamic';
export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  const account=await verifiedNativeAccount();
  if (!account?.isMasterAdmin && (!process.env.TALENT_ADMIN_KEY || token !== process.env.TALENT_ADMIN_KEY)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const city = (searchParams.get('city') || '').trim();
  const role = (searchParams.get('role') || '').trim();
  const opportunity = (searchParams.get('opportunity') || '').trim();
  const available = searchParams.get('available');
  const status = (searchParams.get('status') || '').trim();

  const supabase = getSupabaseAdmin();
  let query = supabase.from('talent_profiles').select('id,headshot_url,portfolio_urls,account_id,talent_id,first_name,last_name,professional_name,email,phone,preferred_contact,primary_role,secondary_roles,talent_categories,city,state,zip,travel_radius,overnight_travel,years_experience,work_background,bio,skills,cuisine_specialties,opportunity_types,availability,available_now,earliest_start,compensation_type,compensation_min,compensation_max,transportation,certifications,verification_status,application_status,profile_completion,source,referral_source,hear_about,created_at').order('created_at', { ascending: false }).limit(500);
  if (city) query = query.ilike('city', `%${city}%`);
  if (role) query = query.or(`primary_role.ilike.%${role}%,secondary_roles.cs.{${role}}`);
  if (opportunity) query = query.contains('opportunity_types', [opportunity]);
  if (available === 'true') query = query.eq('available_now', true);
  if (status) query = query.eq('application_status', status);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: 'Unable to load talent.' }, { status: 500 });
  const linkedIds=Array.from(new Set((data||[]).flatMap(row=>row.account_id?[row.account_id]:[])));
  const batches=await Promise.all(Array.from({length:Math.ceil(linkedIds.length/75)},(_,i)=>supabase.from('provider_profiles').select('id,account_id,status,owner_paused').in('account_id',linkedIds.slice(i*75,(i+1)*75))));
  if(batches.some(b=>b.error))return NextResponse.json({error:'Unable to load listing status.'},{status:503,headers:{'Cache-Control':'private, no-store'}});
  const listings=batches.flatMap(b=>b.data||[]);
  const roster=(accountId:string|null)=>{const own=listings.filter(p=>p.account_id===accountId);return own.some(p=>p.status==='active'&&!p.owner_paused)?'published':own.length?'not published':'no listing';};
  return NextResponse.json({ talent: (data || []).map(({id,headshot_url,portfolio_urls,account_id,...record})=>({...record,account_connected:!!account_id,roster_status:record.application_status==='REMOVED'?'removed':roster(account_id),safety_codes:talentSafetyCodes(record),can_moderate:!!account?.isMasterAdmin&&canModerateTalent({talent_id:record.talent_id,account_id},account.id)&&!['MATCHED','BOOKED'].includes(record.application_status),has_portrait:ownedPhoto(headshot_url,id,'headshot')||typeof headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(headshot_url),brand_portrait:typeof headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(headshot_url)?headshot_url:null,portfolio_count:galleryPhotos(portfolio_urls,id).length})) },{headers:{'Cache-Control':'private, no-store'}});
}

export async function PATCH(req:NextRequest){
  // Only verified account owners may moderate; the old read-only admin key cannot write.
  const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
  if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your Talent Administration page.'},403);
  const owner=await verifiedNativeAccount();
  if(!owner?.isMasterAdmin)return out({error:'Owner sign-in required.'},403);
  let body:{talent_id?:unknown;action?:unknown;expected_status?:unknown};
  try{body=await req.json()}catch{return out({error:'Invalid request.'},400);}
  if(!body||typeof body.talent_id!=='string'||body.talent_id.length>80||typeof body.expected_status!=='string'||!['remove','restore','clear_review'].includes(String(body.action)))return out({error:'Invalid moderation action.'},400);
  const db=getSupabaseAdmin();
  const {data:record,error}=await db.from('talent_profiles').select('id,email,account_id,application_status,first_name,last_name,phone,city,state,zip,primary_role,talent_categories,opportunity_types,availability,communications_consent,professional_name,bio,secondary_roles,skills,certifications,cuisine_specialties,work_background,talent_id,updated_at').eq('talent_id',body.talent_id).maybeSingle();
  if(error||!record)return out({error:'Talent profile unavailable.'},404);
  if(!canModerateTalent(record,owner.id))return out({error:'The owner and founding profile cannot be removed.'},403);
  if(record.application_status!==body.expected_status)return out({error:'The profile changed. Refresh and try again.'},409);
  let status:string|null=moderationStatus(body.action,record.application_status);
  if(body.action==='clear_review'&&record.application_status==='REVIEWING'){
    if(talentSafetyCodes(record).length)return out({error:'The profile still has safety flags. Ask the member to correct their details before clearing review.'},409);
    const dup=await db.from('talent_profiles').select('id').eq('email',record.email).neq('id',record.id).limit(1);
    if(dup.error)return out({error:'Unable to check duplicates.'},503);
    if(dup.data?.length)return out({error:'Duplicate registration requires ownership reconciliation before clearing review.'},409);
    let verified=false;
    if(record.account_id){
      const auth=await db.auth.admin.getUserById(record.account_id);
      if(auth.error)return out({error:'Unable to verify the connected account.'},503);
      verified=!!auth.data.user?.email_confirmed_at&&auth.data.user.email?.trim().toLowerCase()===record.email.trim().toLowerCase();
      if(!verified)return out({error:'Connected email ownership is not verified.'},409);
    }
    status=membershipStatus({...record,application_status:'READY FOR REVIEW'},verified,false);
  }
  if(!status)return out({error:'This profile cannot be changed from its current status.'},409);
  let write=db.from('talent_profiles').update({application_status:status,available_now:false,updated_at:new Date().toISOString()}).eq('id',record.id).eq('application_status',record.application_status);
  write=record.updated_at?write.eq('updated_at',record.updated_at):write.is('updated_at',null);
  write=record.account_id?write.eq('account_id',record.account_id):write.is('account_id',null);
  const saved=await write.select('talent_id,application_status').maybeSingle();
  if(saved.error||!saved.data)return out({error:'Could not change the profile. Refresh and try again.'},409);
  return out({ok:true,...saved.data,removed:status===REMOVED_TALENT_STATUS});
}
