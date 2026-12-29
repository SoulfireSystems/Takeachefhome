import {NextRequest,NextResponse} from 'next/server';
import {ownerStudio,pruneStudio} from '@/lib/passport-studio-server';
import {EMPTY_STUDIO,cleanStudio,publicTextSafe,PUBLIC_STUDIO_STATUSES,STUDIO_TEXT_FIELDS,Studio} from '@/lib/passport-studio';
import {talentSafetyCodes} from '@/lib/talent-approval';
export const dynamic='force-dynamic';
const out=(x:unknown,status=200)=>NextResponse.json(x,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{const ctx=await ownerStudio();if(!ctx)return out({error:'Sign in with your connected Talent account.'},401);
 const {db,p,photos}=ctx,{data,error}=await db.from('talent_passport_studios').select('draft,published,published_at').eq('talent_profile_id',p.id).maybeSingle();
 if(error)return out({error:'Studio unavailable. Try again.'},503);
 const initial={...EMPTY_STUDIO,name:p.professional_name||'',headline:p.primary_role||''};
 const draft=data?cleanStudio(pruneStudio(data.draft as Studio,photos),photos.portrait,photos.gallery)||initial:initial;
 return out({draft,photos,passport:p.talent_id,city:p.city,state:p.state,published:!!data?.published,publishedAt:data?.published_at||null,eligible:PUBLIC_STUDIO_STATUSES.includes(p.application_status),status:p.application_status});
 }catch{return out({error:'Studio unavailable. Try again.'},503);}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your Passport Studio page.'},403);
 try{const ctx=await ownerStudio();if(!ctx)return out({error:'Sign in with your connected Talent account.'},401);
 const {db,p,photos}=ctx;if(Number(req.headers.get('content-length'))>32000)return out({error:'Studio data is too large.'},413);
 const raw=await req.text();if(raw.length>32000)return out({error:'Studio data is too large.'},413);
 let b;try{b=JSON.parse(raw)}catch{return out({error:'Invalid request.'},400)}
 if(b.action==='unpublish'){const {error}=await db.from('talent_passport_studios').update({published:null,published_at:null,updated_at:new Date().toISOString()}).eq('talent_profile_id',p.id);return error?out({error:'Unable to unpublish.'},503):out({ok:true,published:false});}
 if(!['save','publish'].includes(b.action))return out({error:'Invalid action.'},400);
 const s=cleanStudio(b.studio,photos.portrait,photos.gallery);if(!s)return out({error:'Check your fields and photo selections.'},400);
 if(!publicTextSafe(s)||talentSafetyCodes({professional_name:s.name,bio:STUDIO_TEXT_FIELDS.map(([k])=>s[k]).join('\n')}).length)return out({error:'Remove contact details, links, unsafe content or payment instructions from your public profile.'},422);
 const publish=b.action==='publish';
 if(publish&&(!s.name||!s.headline||b.consent!==true||!PUBLIC_STUDIO_STATUSES.includes(p.application_status)))return out({error:'Complete account work preferences and enter a public name, headline and publication consent first.'},403);
 const created=await db.from('talent_passport_studios').upsert({talent_profile_id:p.id},{onConflict:'talent_profile_id',ignoreDuplicates:true});
 if(created.error)return out({error:'Unable to open Studio record.'},503);
 const patch={draft:s,updated_at:new Date().toISOString(),...(publish?{published:s,published_at:new Date().toISOString()}:{})};
 const {error}=await db.from('talent_passport_studios').update(patch).eq('talent_profile_id',p.id);
 if(error)return out({error:'Unable to save Studio. Try again.'},503);
 return out({ok:true,published:publish?true:undefined});
 }catch{return out({error:'Studio unavailable. Try again.'},503);}
}
