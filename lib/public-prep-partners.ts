import 'server-only';
import {getSupabaseAdmin} from '@/lib/supabase-server';
export const publicPrepFields='id,name,city,state,capabilities,methods,facility,capacity,turnaround,allergen_policy,packaging,bio,credentials';
export async function publicPrepPartners(){
 const db=getSupabaseAdmin(),{data,error}=await db.from('prep_exchange_partners').select('id,name,city,state,capabilities,methods,facility,capacity,turnaround,allergen_policy,packaging,bio,credentials,owner_id').eq('status','published').limit(200);
 if(error)throw Error('Directory unavailable');
 const owners=(data||[]).map(p=>p.owner_id);
 const held=owners.length?await db.from('talent_profiles').select('account_id').in('account_id',owners).in('application_status',['REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE']):{data:[],error:null};
 if(held.error)throw Error('Directory unavailable');
 const denied=new Set((held.data||[]).map(p=>p.account_id));
 return (data||[]).filter(p=>!denied.has(p.owner_id)).map(({owner_id,...p})=>p);
}
