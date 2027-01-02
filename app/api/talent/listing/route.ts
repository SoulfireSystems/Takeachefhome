import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {isMarketplaceService} from '@/lib/marketplace-services';
import {suggestedMarketplaceServices} from '@/lib/chef-request-workspace';
import {marketplaceListingEligible,APPROVAL_FIELDS,talentSafetyCodes} from '@/lib/talent-approval';
export const dynamic='force-dynamic';
const out=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const listingFields='id,card_number,display_name,professional_title,services,city,state,bio,status,owner_paused';
export async function GET(){
 const u=await verifiedNativeAccount();if(!u)return out({error:'Sign in with your connected account to manage your listing.'},401);
 const db=getSupabaseAdmin();
 try{
  const t=await db.from('talent_profiles').select(APPROVAL_FIELDS).eq('account_id',u.id).maybeSingle();
  if(t.error)return out({error:'Unable to load your Passport.'},503);
  if(!t.data||t.data.email.trim().toLowerCase()!==u.email)return out({error:'Connect your Talent Passport to this verified account first.'},403);
  const p=t.data;
  const [listing,legacy,duplicates]=await Promise.all([
   db.from('provider_profiles').select(listingFields).eq('talent_profile_id',p.id).eq('account_id',u.id).maybeSingle(),
   db.from('provider_profiles').select('id,card_number,status,owner_paused').eq('account_id',u.id).is('talent_profile_id',null).limit(5),
   db.from('talent_profiles').select('id').eq('email',p.email).neq('id',p.id).limit(1)
  ]);
  if(listing.error||legacy.error||duplicates.error)return out({error:'Unable to load your listing.'},503);
  const eligible=marketplaceListingEligible(p,true,!!duplicates.data?.length);
  return out({listing:listing.data,legacy:legacy.data||[],eligible,suggestedServices:suggestedMarketplaceServices(p.talent_categories,[p.primary_role,...(Array.isArray(p.secondary_roles)?p.secondary_roles:[])]),passport:{name:p.professional_name||[p.first_name,p.last_name].filter(Boolean).join(' '),title:p.primary_role,city:p.city,state:p.state,bio:p.bio||''},status:p.application_status});
 }catch{return out({error:'Unable to open listing management.'},503)}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your Talent listing page.'},403);
 const u=await verifiedNativeAccount();if(!u)return out({error:'Sign in with a verified account.'},401);
 let b:Record<string,unknown>;try{b=await req.json();if(!b||typeof b!=='object'||Array.isArray(b))throw Error()}catch{return out({error:'Invalid request.'},400)}
 const action=b.action;if(action!=='save'&&action!=='publish'&&action!=='pause')return out({error:'Invalid listing action.'},400);
 if(action==='publish'&&b.confirm_public!==true)return out({error:'Confirm that these details may appear publicly.'},400);
 const val=(key:string)=>typeof b[key]==='string'?(b[key] as string).trim():'';
 const name=val('name'),title=val('title'),city=val('city'),state=val('state').toUpperCase(),bio=val('bio');
 const services=Array.isArray(b.services)?Array.from(new Set(b.services)):[]; 
 if(action!=='pause'&&(!services.length||!services.every(isMarketplaceService)||name.length<2||name.length>100||title.length<2||title.length>100||city.length<2||city.length>100||!(/^[A-Z]{2}$/.test(state))||bio.length<20||bio.length>1200))return out({error:'Enter a public name, role, city, state, service categories and a description of at least 20 characters.'},400);
 if(action!=='pause'&&[name,title,bio,city].some(x=>/(?:https?:\/\/|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b|<[^>]+>)/i.test(x)))return out({error:'Keep contact information and links out of public listing fields. Use the platform inbox instead.'},400);
 if(action!=='pause'&&talentSafetyCodes({professional_name:name,primary_role:title,bio,city}).length)return out({error:'Remove unsafe content or requests for security codes or unusual payments before saving.'},422);
 try{
  const db=getSupabaseAdmin();
  if(action!=='pause'){
   const p=await db.from('talent_profiles').select(APPROVAL_FIELDS).eq('account_id',u.id).maybeSingle();
   if(p.error)return out({error:'Unable to check Passport eligibility.'},503);
   if(!p.data||p.data.email.trim().toLowerCase()!==u.email)return out({error:'Connect your verified Passport before saving a listing.'},403);
   const dup=await db.from('talent_profiles').select('id').eq('email',p.data.email).neq('id',p.data.id).limit(1);
   if(dup.error)return out({error:'Unable to verify registration.'},503);
   if(!marketplaceListingEligible(p.data,true,!!dup.data?.length))return out({error:'Your basic Passport is not ready or is under review. Check your account details or contact support.'},403);
  }
  const {data,error}=await db.rpc('save_talent_listing',{p_account:u.id,p_email:u.email,p_action:action,p_name:name,p_title:title,p_city:city,p_state:state,p_bio:bio,p_services:action==='pause'?[]:services});
  if(error){if(error.code==='23505')return out({error:'An existing provider record needs ownership reconciliation. Do not create another profile; contact marketplace support or use the owner Founding Card claim if applicable.'},409);if(error.code==='42501')return out({error:'Your listing is not eligible. Confirm your basic Passport details or contact support if under review.'},403);if(error.code==='22023')return out({error:'Check listing details and try again.'},400);return out({error:'Unable to save the listing. Refresh before retrying.'},503)}
  return out({ok:true,id:data});
 }catch{return out({error:'Unable to save your listing.'},503)}
}

