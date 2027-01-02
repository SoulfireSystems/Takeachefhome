// Recovery is deliberately limited to unlinked, self-reported short-enrollment drafts.
const shortEnrollmentSources=new Set(['marketplace-studio-join','marketplace-free-join']);
export const RECOVERY_FIELDS='talent_id,source,updated_at,verification_status,provider_status,prep_partner_status,marketplace_listing_status,headshot_url,resume_url,portfolio_urls,certification_document_urls';
export function normalizeRecoveryId(value:unknown):string|null {
 if(typeof value!=='string')return null;
 const id=value.trim().toUpperCase();
 return /^TCH-[A-F0-9]{8}$/.test(id)?id:null;
}
const empty=(v:unknown)=>v===null||v===undefined||v===''||(Array.isArray(v)&&v.length===0);
export function recoverableDraft(profile:Record<string,unknown>,verifiedEmail:string,requestedId:string):boolean{
 return profile.talent_id===requestedId&&profile.email===verifiedEmail&&profile.account_id===null&&
 shortEnrollmentSources.has(String(profile.source))&&['NEW','PROFILE INCOMPLETE','READY FOR REVIEW'].includes(String(profile.application_status))&&
 profile.verification_status==='SELF-REPORTED'&&typeof profile.updated_at==='string'&&
 ['provider_status','prep_partner_status','marketplace_listing_status','headshot_url','resume_url','portfolio_urls','certification_document_urls'].every(k=>empty(profile[k]));
}

