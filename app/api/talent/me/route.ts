import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { getTalentProfileId, TALENT_COOKIE, talentCookieOptions } from '@/lib/talent-session';

import {verifiedNativeAccount} from '@/lib/native-account';
import {membershipStatus,talentSafetyCodes} from '@/lib/talent-approval';
const fields = 'account_id,communications_consent,talent_id,first_name,last_name,professional_name,email,phone,preferred_contact,primary_role,secondary_roles,talent_categories,city,state,zip,travel_radius,overnight_travel,years_experience,work_background,bio,skills,cuisine_specialties,opportunity_types,availability,available_now,earliest_start,compensation_type,compensation_min,compensation_max,transportation,certifications,application_status,verification_status,profile_completion,resume_url,headshot_url,portfolio_urls,created_at';

export async function GET() {
  const id=await getTalentProfileId();
  if(!id) return NextResponse.json({error:'Sign in required',signedIn:false},{status:401});
  const {data,error}=await getSupabaseAdmin().from('talent_profiles').select(fields).eq('id',id).single();
  if(error || !data) return NextResponse.json({error:'Profile unavailable'},{status:404});
  const {account_id,...profile}=data;
  return NextResponse.json({profile:{...profile,account_connected:!!account_id}});
}

export async function PATCH(req:NextRequest) {
  const id=await getTalentProfileId();
  if(!id) return NextResponse.json({error:'Sign in required'},{status:401});
  let body:Record<string,unknown>;
  try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}
  const allowedStrings=['phone','preferred_contact','city','zip','travel_radius','overnight_travel','bio','earliest_start','transportation','professional_name'];
  const allowedArrays=['availability','opportunity_types','skills','certifications','cuisine_specialties'];
  const update:Record<string,unknown>={};
  for(const key of allowedStrings){
    if(key in body && typeof body[key]==='string') update[key]=(body[key] as string).trim().slice(0,key==='bio'?1200:140);
  }
  for(const key of allowedArrays){
    if(Array.isArray(body[key]) && (body[key] as unknown[]).every(v=>typeof v==='string')) update[key]=(body[key] as string[]).slice(0,30).map(v=>v.trim().slice(0,100)).filter(Boolean);
  }
  if(typeof body.available_now==='boolean') update.available_now=body.available_now;
  if(typeof body.state==='string' && /^[A-Z]{2}$/i.test(body.state)) update.state=body.state.toUpperCase();
  if(!Object.keys(update).length)return NextResponse.json({error:'No editable changes supplied'},{status:400});
  if('city' in update && !update.city || 'zip' in update && !update.zip) return NextResponse.json({error:'City and ZIP cannot be empty'},{status:400});
  const safety=talentSafetyCodes(update);
  if(safety.length){console.info('Talent profile edit stopped',safety.join(','));return NextResponse.json({error:'Remove unsafe links, code, or requests for security codes or unusual payments. Your saved profile is unchanged.'},{status:422});}
  const db=getSupabaseAdmin();
  const owner=await verifiedNativeAccount();
  const {data:before,error:lookupError}=await db.from('talent_profiles').select(fields).eq('id',id).single();
  if(lookupError||!before)return NextResponse.json({error:'Unable to load changes'},{status:503});
  if(owner&&before.account_id===owner.id&&before.email.trim().toLowerCase()===owner.email){
    const duplicate=await db.from('talent_profiles').select('id').eq('email',before.email).neq('id',id).limit(1);
    if(duplicate.error)return NextResponse.json({error:'Unable to check membership'},{status:503});
    update.application_status=membershipStatus({...before,...update},true,!!duplicate.data?.length);
    if(['REVIEWING','PAUSED','REJECTED','REMOVED','INACTIVE'].includes(String(update.application_status)))update.available_now=false;
  }
  const write=db.from('talent_profiles').update(update).eq('id',id).eq('application_status',before.application_status);
  const {data,error}=await (before.account_id?write.eq('account_id',before.account_id):write.is('account_id',null)).select(fields).single();
  if(error){console.error('Talent profile update failed',error);return NextResponse.json({error:'Unable to save changes'},{status:500})}
  const {account_id,...profile}=data;
  return NextResponse.json({profile:{...profile,account_connected:!!account_id}});
}

export async function DELETE() {
  const response=NextResponse.json({ok:true});
  response.cookies.set(TALENT_COOKIE,'',{...talentCookieOptions(),maxAge:0});
  return response;
}
