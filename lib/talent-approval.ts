// Basic network membership only: never certifies credentials or publishes a listing.
export const APPROVAL_FIELDS='id,email,account_id,application_status,first_name,last_name,phone,city,state,zip,primary_role,talent_categories,opportunity_types,availability,communications_consent,professional_name,bio,secondary_roles,skills,certifications,cuisine_specialties,work_background';
const holds=new Set(['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE','MATCHED','BOOKED']);
const present=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
const choices=(v:unknown)=>Array.isArray(v)&&v.some(present);
export function membershipStatus(p:Record<string,unknown>, verifiedOwner:boolean, duplicate:boolean):string {
 const current=String(p.application_status||'NEW');
 if(holds.has(current))return current;
 if(!verifiedOwner)return current==='AVAILABLE NOW'||current==='ACTIVE'||current==='APPROVED'?'READY FOR REVIEW':current;
 if(duplicate||talentSafetyCodes(p).length)return 'REVIEWING';
 if(![p.first_name,p.last_name,p.phone,p.city,p.zip,p.primary_role].every(present)||typeof p.state!=='string'||!(/^[A-Z]{2}$/i.test(p.state))||!choices(p.talent_categories)||!choices(p.opportunity_types)||!choices(p.availability)||p.communications_consent!==true)return 'PROFILE INCOMPLETE';
 return 'ACTIVE';
}

// Public service listings are independent of job/shift preferences.
const listingStatuses=new Set(['NEW','PROFILE INCOMPLETE','READY FOR REVIEW','ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED']);
export function marketplaceListingEligible(p:Record<string,unknown>,verifiedOwner:boolean,duplicate:boolean):boolean{
 return verifiedOwner&&!duplicate&&listingStatuses.has(String(p.application_status||''))&&talentSafetyCodes(p).length===0&&[p.first_name,p.last_name,p.city,p.primary_role].every(present)&&typeof p.state==='string'&&/^[A-Z]{2}$/i.test(p.state)&&choices(p.talent_categories)&&p.communications_consent===true;
}
// Deterministic submission safety; this is not identity verification or a fraud finding.
// Apply the existing marketplace safety template to the native Talent entry point.
// Do not use names, demographic traits, nationality, disability, location, provider,
// optional credentials, completeness or email domain as evidence of fraud.
const normalized=(v:string)=>v.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,'').toLowerCase();
export function talentSafetyCodes(p:Record<string,unknown>):string[]{
 const codes=new Set<string>();
 const names=[p.first_name,p.last_name,p.professional_name].filter((v):v is string=>typeof v==='string').map(normalized);
 if(names.some(v=>/(?:https?:\/\/|www\.|<[^>]+>)/i.test(v)))codes.add('NAME_CONTAINS_LINK_OR_MARKUP');
 const selected=[p.first_name,p.last_name,p.professional_name,p.bio,p.primary_role,p.secondary_roles,p.city,p.skills,p.certifications,p.cuisine_specialties,p.work_background];
 const text=selected.flatMap(v=>typeof v==='string'?[v]:Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[]).map(normalized).join('\n');
 if(/(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/html|application\/javascript)|<\s*(?:script|iframe|object|embed)\b/.test(text))codes.add('UNSAFE_CONTENT');
 if(/\b(?:send|share|provide|enter|confirm|verify)\b[^.!?\n]{0,65}\b(?:your )?(?:password|one[ -]?time (?:code|password)|otp|recovery (?:code|phrase)|seed phrase)\b/.test(text))codes.add('CREDENTIAL_REQUEST');
 if(/\b(?:pay|buy|purchase|send|payment (?:by|via|with))\b[^.!?\n]{0,45}\b(?:gift cards?|crypto(?:currency)?|bitcoin)\b/.test(text))codes.add('UNUSUAL_PAYMENT');
 if(/\b(?:overpay|overpayment|extra (?:check|cheque|money))\b[^.!?\n]{0,100}\b(?:refund|send|wire|return)\b/.test(text))codes.add('OVERPAYMENT');
 const links=text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/g)||[];
 if(links.length>8)codes.add('LINK_FLOOD');
 for(const link of links){try{const u=new URL(link.startsWith('www.')?'https://'+link:link);if(u.username||u.password||u.protocol!=='https:')codes.add('UNSAFE_LINK');if(/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|\[|172\.(?:1[6-9]|2\d|3[01])\.)/.test(u.hostname))codes.add('PRIVATE_NETWORK_LINK');}catch{codes.add('UNSAFE_LINK');}}
 return Array.from(codes);
}
export const validTalentEmail=(email:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
