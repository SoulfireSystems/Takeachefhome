// Public read model: only the fields intentionally part of the existing provider card.
import {type ServiceArea,areaLabel} from './service-areas';
import { getSupabaseAdmin } from './supabase-server';
import { visiblePublicRows } from './provider-visibility';

export const services: Record<string,string> = {
 'private-chef':'Private Chef', catering:'Catering', 'meal-prep':'Meal Prep',
 'food-truck':'Food Truck', experience:'Experiences', class:'Cooking Classes', 'event-staffing':'Event Staffing & Hospitality', 'culinary-business':'Culinary & Business Support', 'prep-production':'Prep & Production'
};
export type PublicProvider = {
 id:string; card_number:number|null; card_name:string|null; display_name:string;
 professional_title:string|null; professional_type:string; services:string[];
 city:string; state:string; service_areas:ServiceArea[]; bio:string|null; cuisine_style:string|null;
 starting_price:number|null; years_experience:number|null; profile_image_url:string|null;
 career_highlights:string[]|null; specialties:string[]|null; credentials:string[]|null; markets_worked:string[]|null;
};
const fields='id,card_number,card_name,display_name,professional_title,professional_type,services,city,state,bio,cuisine_style,starting_price,years_experience,profile_image_url,career_highlights,specialties,credentials,markets_worked,service_areas';
export function publicProviderName(p:PublicProvider){return p.card_name||p.display_name;}
export function publicProviderImage(p:PublicProvider){
 const url=p.profile_image_url||'';
 return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)||/^\/brand\/[a-zA-Z0-9_.-]+$/.test(url)||/^https:\/\/www\.takeachefhome\.com\/brand\/[a-zA-Z0-9_.-]+$/.test(url)?url:'';
}
export function publicProviderPrice(p:PublicProvider) {
 const price=p.starting_price != null?'$'+Number(p.starting_price).toLocaleString('en-US'):'Request individual pricing';
 return p.card_number===1&&p.starting_price!=null?price+' or case-by-case':price;
}
// The same moderation removal applies to directory cards, direct profile links
// and the department feed. Keep internal account and Passport identifiers private.
type DirectoryRow=PublicProvider & {account_id:string|null;talent_profile_id:string|null};
async function visibleRows(rows:DirectoryRow[]):Promise<PublicProvider[]>{
 const db=getSupabaseAdmin();
 const accounts=Array.from(new Set(rows.flatMap(p=>p.account_id?[p.account_id]:[])));
 const passports=Array.from(new Set(rows.flatMap(p=>p.talent_profile_id?[p.talent_profile_id]:[])));
 const checks=await Promise.all([
  ...(accounts.length?[db.from('talent_profiles').select('id,account_id').eq('application_status','REMOVED').in('account_id',accounts)]:[]),
  ...(passports.length?[db.from('talent_profiles').select('id,account_id').eq('application_status','REMOVED').in('id',passports)]:[])
 ]);
 if(checks.some(r=>r.error))throw Error('Provider directory unavailable');
 const removed=checks.flatMap(r=>r.data||[]);
 return visiblePublicRows(rows,removed);
}
export async function getPublicProviders(){
 const {data,error}=await getSupabaseAdmin().from('provider_profiles').select(fields+',account_id,talent_profile_id').eq('status','active').eq('owner_paused',false).order('card_number',{ascending:true}).limit(100);
 if(error)throw Error('Provider directory unavailable');
 return visibleRows((data||[]) as unknown as DirectoryRow[]);
}
export async function getPublicProvider(id:string){
 if(!/^[0-9a-f-]{36}$/i.test(id))return null;
 const {data,error}=await getSupabaseAdmin().from('provider_profiles').select(fields+',account_id,talent_profile_id').eq('status','active').eq('owner_paused',false).eq('id',id).maybeSingle();
 if(error)throw Error('Provider directory unavailable');
 if(!data)return null;
 return (await visibleRows([data as unknown as DirectoryRow]))[0]||null;
}
const deptTags:Record<string,string[]>={'private-chef':['Private Chef'],catering:['Catering'],'meal-prep':['Meal Prep'],'food-truck':['Food Truck'],experience:['Experiences'],class:['Classes + Culinary Learning','Cooking Classes'],'event-staffing':['Event Staffing & Hospitality','Hospitality & Event Services']};
export function providerFeed(department:string, config:{services?:string[];allProviders?:boolean}, rows:PublicProvider[]){
 const targets=new Set((config.services||[]).map(s=>s.toLowerCase()));
 const departmentCodes:Record<string,string>={'private-chefs':'private-chef',catering:'catering','meal-prep':'meal-prep','food-trucks':'food-truck',experiences:'experience',classes:'class','event-staffing':'event-staffing'};
 return rows.flatMap(p=>{
  const tags=(p.services||[]).flatMap(s=>deptTags[s]||[services[s]||s]);
  if(!config.allProviders&&!((p.services||[]).includes(departmentCodes[department])||tags.some(tag=>targets.has(tag.toLowerCase()))))return [];
  return [{id:p.id,kind:'provider',title:publicProviderName(p),city:p.city,state:p.state,country:'United States',location:[p.city,p.state].filter(Boolean).join(', '),areas:(p.service_areas||[]).map(areaLabel).join('; '),tags:config.allProviders?tags:tags.filter(t=>targets.has(t.toLowerCase())||t===services[departmentCodes[department]]),description:(p.bio||'').slice(0,240),specialty:p.cuisine_style||p.professional_title||'',photo:'',imageUrl:publicProviderImage(p).startsWith('/brand/')?publicProviderImage(p):'',url:'/providers/'+p.id}];
 });
}

