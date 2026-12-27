// Basic network membership only: never certifies credentials or publishes a listing.
export const APPROVAL_FIELDS='id,email,account_id,application_status,first_name,last_name,phone,city,state,zip,primary_role,talent_categories,opportunity_types,availability,communications_consent,professional_name,bio';
const holds=new Set(['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE','MATCHED','BOOKED']);
const present=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
const choices=(v:unknown)=>Array.isArray(v)&&v.some(present);
export function membershipStatus(p:Record<string,unknown>, verifiedOwner:boolean, duplicate:boolean):string {
 const current=String(p.application_status||'NEW');
 if(holds.has(current))return current;
 if(!verifiedOwner)return current==='AVAILABLE NOW'||current==='ACTIVE'||current==='APPROVED'?'READY FOR REVIEW':current;
 if(duplicate||[p.first_name,p.last_name,p.professional_name].some(v=>typeof v==='string'&&/(https?:\/\/|<[^>]+>)/i.test(v)))return 'REVIEWING';
 if(![p.first_name,p.last_name,p.phone,p.city,p.zip,p.primary_role].every(present)||typeof p.state!=='string'||!(/^[A-Z]{2}$/i.test(p.state))||!choices(p.talent_categories)||!choices(p.opportunity_types)||!choices(p.availability)||p.communications_consent!==true)return 'PROFILE INCOMPLETE';
 return 'ACTIVE';
}
