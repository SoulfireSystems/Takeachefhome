import { NextRequest, NextResponse } from 'next/server';
import {cookies} from 'next/headers';
import {nativeAccountClient} from '@/lib/native-account';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { TALENT_COOKIE, newTalentSession, talentCookieOptions } from '@/lib/talent-session';

import { verifyTalentTurnstile,turnstileAllowedHosts } from '@/lib/talent-turnstile';
import {talentSafetyCodes,validTalentEmail} from '@/lib/talent-approval';
import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {STATE_NAMES,TALENT_CATEGORIES,OPPORTUNITY_TYPES,AVAILABILITY_CHOICES} from '@/lib/talent-data';

import {staffingCampaign} from '@/lib/staffing-campaigns';
const allowedStatuses = new Set(['NEW','PROFILE INCOMPLETE','READY FOR REVIEW','REVIEWING','APPROVED','ACTIVE','AVAILABLE NOW','MATCHED','BOOKED','INACTIVE','PAUSED','REJECTED']);
const clean = (v: unknown, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const strings = (v: unknown, maxItems = 30) => Array.isArray(v) ? v.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean).slice(0,maxItems) : [];
const num = (v: unknown) => v === '' || v === null || v === undefined ? null : Number.isFinite(Number(v)) ? Number(v) : null;

const maxBody=48*1024;
async function readSubmission(req:NextRequest){
 if(Number(req.headers.get('content-length'))>maxBody)return null;
 if(!req.body)throw Error('Missing request');
 const reader=req.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBody){await reader.cancel();return null;}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
 const result=JSON.parse(new TextDecoder().decode(bytes));
 if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Invalid request');
 return result;
}
export async function POST(req: NextRequest) {
  try {
    const body = await readSubmission(req);
    if(!body)return NextResponse.json({error:'Registration is too large. Shorten your text and try again.'},{status:413});
    const first_name = clean(body.first_name, 80);
    const last_name = clean(body.last_name, 80);
    const email = clean(body.email, 180).toLowerCase();
    const phone = clean(body.phone, 40);
    const city = clean(body.city, 100);
    const state = clean(body.state, 2).toUpperCase();
    const zip = clean(body.zip, 15);
    const account_type = clean(body.account_type, 30);
    const roles = Array.from(new Set(strings(body.roles, 120)));
    const categories = strings(body.talent_categories, 15);
    const opportunity_types = strings(body.opportunity_types, 15);
    const availability = Array.from(new Set(strings(body.availability, 15)));
    const compensation_type = strings(body.compensation_type, 10);

    const short=body.source==='marketplace-studio-join';
    const accountSignup=short&&body.account_signup===true;
    if(accountSignup&&req.headers.get('origin')!==new URL(req.url).origin)return NextResponse.json({error:'Use the registration form on this website.'},{status:403});
    if(accountSignup&&(typeof body.password!=='string'||body.password.length<12||body.password.length>128))return NextResponse.json({error:'Choose a password of 12–128 characters.'},{status:400});
    const categoryIds=new Set<string>(TALENT_CATEGORIES.map(c=>c.id));
    const allowedRoles=new Set<string>(TALENT_CATEGORIES.filter(c=>categories.includes(c.id)).flatMap(c=>[...c.roles]));
    const validShort=Object.prototype.hasOwnProperty.call(STATE_NAMES,state)&&categories.every(c=>categoryIds.has(c))&&roles.every(r=>allowedRoles.has(r))&&opportunity_types.every(o=>OPPORTUNITY_TYPES.some(([n])=>n===o))&&availability.every(a=>(AVAILABILITY_CHOICES as readonly string[]).includes(a))&&(!zip||/^\d{5}(-\d{4})?$/.test(zip));
    if (!first_name || !last_name || !validTalentEmail(email) || !city || state.length !== 2 || !roles.length || !categories.length || body.communications_consent!==true || (short?!validShort:(!phone||!zip||!opportunity_types.length||!availability.length))) {
      return NextResponse.json({ error: 'Please complete all required fields before joining the network.' }, { status: 400 });
    }

    const allowedHosts=turnstileAllowedHosts();
    const verification = await verifyTalentTurnstile(body.turnstileToken, process.env.TURNSTILE_SECRET_KEY, allowedHosts);
    if (verification !== 'verified') {
      console.info('Talent submission stopped',verification);
      return NextResponse.json({
        error: verification === 'unavailable'
          ? 'Registration security is temporarily unavailable. Please try again shortly.'
          : 'Please complete a new security check and try again.'
      }, { status: verification === 'unavailable' ? 503 : 403 });
    }

    const safety=talentSafetyCodes({first_name,last_name,professional_name:clean(body.professional_name,140),bio:clean(body.bio,1200),city,primary_role:roles[0],secondary_roles:roles.slice(1),skills:strings(body.skills,50),certifications:strings(body.certifications,20),cuisine_specialties:strings(body.cuisine_specialties,30),work_background:strings(body.work_background)});
    if(safety.length){
      console.info('Talent submission stopped',safety.join(','));
      return NextResponse.json({error:'Please remove unsafe links, code, or requests for security codes or unusual payments, then submit again. If you think this is a mistake, contact support.'},{status:422});
    }
    const work_background = strings(body.work_background);
    if (account_type === 'Solo professional' || account_type === 'Business / team') work_background.unshift(account_type);

    const completionChecks = [
      roles.length > 0, categories.length > 0, city && state && zip, body.years_experience, work_background.length > 0,
      clean(body.bio).length >= 20, strings(body.skills).length > 0, opportunity_types.length > 0, availability.length > 0,
      compensation_type.length > 0, body.transportation, first_name && last_name && email && phone,
      strings(body.certifications).length > 0, Boolean(body.has_resume), Boolean(body.has_headshot), Boolean(body.has_portfolio)
    ];
    const profile_completion = Math.round((completionChecks.filter(Boolean).length / completionChecks.length) * 100);
    const application_status = short&&(!phone||!zip||!opportunity_types.length||!availability.length)?'PROFILE INCOMPLETE':profile_completion >= 70 ? 'READY FOR REVIEW' : 'PROFILE INCOMPLETE';

    const supabase = getSupabaseAdmin();
    // Edge-provided IP only, never a client-supplied identity field. Hash with a server secret; no raw IP in the counter.
    const ip=req.headers.get('x-vercel-forwarded-for')?.trim(),rateSecret=process.env.TALENT_ADMIN_KEY;
    if(process.env.VERCEL_ENV==='production'&&(!ip||!isIP(ip)||!rateSecret))return NextResponse.json({error:'Registration security is temporarily unavailable. Please try again shortly.'},{status:503});
    if(process.env.VERCEL_ENV==='production'&&ip&&isIP(ip)&&rateSecret){
      const rateKey='talent-register:'+createHmac('sha256',rateSecret).update('talent-register|'+ip).digest('hex');
      const rate=await supabase.rpc('account_rate_limit',{p_key:rateKey,p_seconds:3600,p_limit:30});
      if(rate.error)return NextResponse.json({error:'Registration security is temporarily unavailable. Please try again shortly.'},{status:503});
      if(rate.data!==true){console.info('Talent submission stopped RATE_LIMIT');return NextResponse.json({error:'Too many registrations from this connection. Please wait before trying again.'},{status:429,headers:{'Retry-After':'3600'}});}
    }
    if(accountSignup&&ip&&isIP(ip)&&rateSecret){
      const accountRate=await supabase.rpc('account_rate_limit',{p_key:'native-auth:'+createHmac('sha256',rateSecret).update('native-auth|'+ip+'|signup').digest('hex'),p_seconds:3600,p_limit:10});
      if(accountRate.error)return NextResponse.json({error:'Account setup is temporarily unavailable. Please try again shortly.'},{status:503});
      if(accountRate.data!==true)return NextResponse.json({error:'Too many account attempts. Please wait before trying again.'},{status:429});
    }
    const {data:existing,error:lookupError}=await supabase.from('talent_profiles').select('id').eq('email',email).limit(1);
    if(lookupError) return NextResponse.json({error:'We could not save your profile right now. Please try again.'},{status:503});
    if(existing?.length) return NextResponse.json({error:'This registration could not be created. If you already have a Talent Passport, finish your existing account setup from the link below.'},{status:409});
    const { data, error } = await supabase.from('talent_profiles').insert({
      first_name, last_name,
      professional_name: clean(body.professional_name, 140) || null,
      email, phone,
      preferred_contact: clean(body.preferred_contact, 20) || 'text',
      primary_role: roles[0],
      secondary_roles: roles.slice(1),
      talent_categories: categories,
      city, state, zip,
      travel_radius: clean(body.travel_radius, 40),
      overnight_travel: clean(body.overnight_travel, 20),
      years_experience: clean(body.years_experience, 30),
      work_background,
      bio: clean(body.bio, 1200) || null,
      skills: strings(body.skills, 50),
      cuisine_specialties: strings(body.cuisine_specialties, 30),
      opportunity_types,
      availability,
      available_now: Boolean(body.available_now),
      earliest_start: clean(body.earliest_start, 40),
      compensation_type,
      compensation_min: num(body.compensation_min),
      compensation_max: num(body.compensation_max),
      transportation: clean(body.transportation, 40) || null,
      certifications: strings(body.certifications, 20),
      verification_status: 'SELF-REPORTED',
      application_status: allowedStatuses.has(application_status) ? application_status : 'NEW',
      profile_completion,
      source: clean(body.source, 80) || 'talent-site',
      referral_source: short?staffingCampaign(body.referral_source):clean(body.referral_source, 100) || null,
      hear_about: clean(body.hear_about, 80) || null,
      communications_consent: Boolean(body.communications_consent),
      marketing_consent: Boolean(body.marketing_consent),
    }).select('id,talent_id,profile_completion,referral_code').single();

    if (error) {
      console.error('Talent insert failed', error.code||'unknown');
      return NextResponse.json({ error: 'We could not save your profile right now. Please try again.' }, { status: 500 });
    }

    const session=newTalentSession(data.id);
    // The Passport is saved first. An email provider failure does not discard it.
    // The password is passed only to Supabase Auth; never inserted or logged.
    let accountSetup:'legacy'|'confirm-email'|'needs-setup'|'ready'='legacy';
    if(accountSignup){
      accountSetup='needs-setup';
      try{
        const jar=await cookies(),client=await nativeAccountClient();
        jar.set('tach_account_return','/talent/activate',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:86400});
        const result=await client.auth.signUp({email,password:body.password,options:{data:{full_name:[first_name,last_name].join(' ')},emailRedirectTo:new URL('/auth/callback',req.url).href}});
        if(!result.error&&result.data.user&&result.data.user.identities?.length!==0){
          accountSetup=result.data.session&&result.data.user.email_confirmed_at?'ready':'confirm-email';
        }
      }catch{/* Existing draft remains available for secure account setup. */}
    }
    const response=NextResponse.json({ok:true,...data,accountSetup},{status:201,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
    response.cookies.set(TALENT_COOKIE,session,talentCookieOptions());
    if(accountSetup==='confirm-email'||accountSetup==='ready')response.cookies.set('tach_talent_auto',session,{...talentCookieOptions(),maxAge:86400});
    return response;
  } catch (error) {
    console.error('Talent API error');
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
  }
}
