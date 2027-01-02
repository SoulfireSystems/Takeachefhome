import 'server-only';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {galleryPhotos,ownedPhoto} from '@/lib/talent-media';
import {cleanStudio,passportSlug,PUBLIC_STUDIO_STATUSES,Studio} from '@/lib/passport-studio';
import {founderGallery} from '@/lib/founder-gallery';
export const studioFields='id,talent_id,account_id,email,application_status,professional_name,primary_role,city,state,headshot_url,portfolio_urls';
export function photoChoices(p:{id:string;talent_id:string;headshot_url:unknown;portfolio_urls:unknown}){
 return {portrait:ownedPhoto(p.headshot_url,p.id,'headshot')?p.headshot_url:typeof p.headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(p.headshot_url)?p.headshot_url:'',gallery:[...galleryPhotos(p.portfolio_urls,p.id),...founderGallery(p.talent_id)].slice(0,12)};
}
export async function ownerStudio(){
 const user=await verifiedNativeAccount();if(!user)return null;
 const db=getSupabaseAdmin(),{data:p,error}=await db.from('talent_profiles').select(studioFields).eq('account_id',user.id).maybeSingle();
 if(error)throw Error('Profile unavailable');
 if(!p||p.email.trim().toLowerCase()!==user.email||p.application_status==='REMOVED')return null;
 return {db,p,photos:photoChoices(p)};
}
export function pruneStudio(s:Studio,photos:{portrait:string;gallery:string[]}):Studio{
 return {...s,portrait:s.portrait===photos.portrait?s.portrait:'',cover:photos.gallery.includes(s.cover)?s.cover:'',gallery:Array.isArray(s.gallery)?s.gallery.filter(x=>photos.gallery.includes(x)):[]};
}
export async function publicStudio(id:string){
 if(!passportSlug(id))return null;
 const db=getSupabaseAdmin(),{data:p,error}=await db.from('talent_profiles').select(studioFields).eq('talent_id',id.toUpperCase()).maybeSingle();
 if(error||!p||!p.account_id||!PUBLIC_STUDIO_STATUSES.includes(p.application_status))return null;
 const {data:row,error:e}=await db.from('talent_passport_studios').select('published').eq('talent_profile_id',p.id).maybeSingle();
 if(e||!row?.published)return null;
 const photos=photoChoices(p),saved=row.published as Studio;
 // Photos must still belong to this Passport; removed/replaced images disappear.
 const studio=cleanStudio(pruneStudio(saved,photos),photos.portrait,photos.gallery);
 if(!studio||!studio.name||!studio.headline)return null;
 return {studio,p,db};
}
