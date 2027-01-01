import {getSupabaseAdmin} from '@/lib/supabase-server';
import {notificationTitles,notificationPath,type NotificationLane} from '@/lib/marketplace-notification-copy';
type Claim={id:string;recipient_id:string;kind:string;view_lane:NotificationLane;lease_token:string};
export async function flushMarketplaceNotifications(limit=3){
 if(process.env.VERCEL_ENV!=='production'||!process.env.RESEND_API_KEY||!process.env.TALENT_FROM_EMAIL)return {configured:false,claimed:0,sent:0};
 const db=getSupabaseAdmin();
 try{
  const claim=await db.rpc('claim_marketplace_notifications',{p_limit:limit});
  if(claim.error){console.warn('Marketplace notification claim failed');return {configured:true,claimed:0,sent:0};}
  const rows=(claim.data||[]) as Claim[];
  const sent=await Promise.all(rows.map(async n=>{
   let state='pending',providerId:string|null=null;
   try{
    const {data,error}=await db.auth.admin.getUserById(n.recipient_id);
    if(error)throw Error('Recipient lookup unavailable');
    const u=data.user;
    const banned=(u as {banned_until?:string}|null)?.banned_until;
    const held= n.view_lane==='requests'||n.view_lane==='inbox'?null:await db.from('talent_profiles').select('application_status').eq('account_id',n.recipient_id).maybeSingle();
    if(held?.error)throw Error('Recipient eligibility unavailable');
    if((held?.data&&['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'].includes(held.data.application_status))||!u?.email||!u.email_confirmed_at||(banned&&Date.parse(banned)>Date.now()))state='suppressed';
    else{
     const subject=notificationTitles[n.kind]||'Marketplace activity';
     const href='https://www.takeachefhome.com'+notificationPath(n.view_lane);
     const resp=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'marketplace/'+n.id},body:JSON.stringify({from:process.env.TALENT_FROM_EMAIL,to:[u.email],subject:'TakeaChefHome · '+subject,text:subject+'.\n\nSign in securely to see your marketplace activity: '+href+'\n\nThe Culinary Exchange\nTakeaChefHome.com'}),signal:AbortSignal.timeout(6000)});
     if(resp.ok){const value=await resp.json();if(typeof value.id==='string'){state='sent';providerId=value.id;}else state='pending';}
     else if(resp.status>=400&&resp.status<500&&resp.status!==429&&resp.status!==409)state='failed';
    }
   }catch{state='pending';}
   const saved=await db.from('marketplace_notifications').update({email_status:state,provider_message_id:providerId,sent_at:state==='sent'?new Date().toISOString():null,next_attempt_at:new Date(Date.now()+30*60000).toISOString(),lease_token:null,lease_until:null}).eq('id',n.id).eq('lease_token',n.lease_token);
   if(saved.error)console.warn('Marketplace notification status update failed');
   return state==='sent'?1:0;
  }));
  return {configured:true,claimed:rows.length,sent:sent.reduce<number>((a,b)=>a+b,0)};
 }catch{console.warn('Marketplace notification worker unavailable');return {configured:true,claimed:0,sent:0};}
}
