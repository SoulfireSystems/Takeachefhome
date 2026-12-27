import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';

import {galleryPhotos,ownedPhoto} from '@/lib/talent-media';
import { verifiedNativeAccount } from '@/lib/native-account';
export const dynamic='force-dynamic';
export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  const account=await verifiedNativeAccount();
  if (!account?.isMasterAdmin && (!process.env.TALENT_ADMIN_KEY || token !== process.env.TALENT_ADMIN_KEY)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const city = (searchParams.get('city') || '').trim();
  const role = (searchParams.get('role') || '').trim();
  const opportunity = (searchParams.get('opportunity') || '').trim();
  const available = searchParams.get('available');
  const status = (searchParams.get('status') || '').trim();

  const supabase = getSupabaseAdmin();
  let query = supabase.from('talent_profiles').select('id,headshot_url,portfolio_urls,account_id,talent_id,first_name,last_name,professional_name,email,phone,preferred_contact,primary_role,secondary_roles,talent_categories,city,state,zip,travel_radius,overnight_travel,years_experience,work_background,bio,skills,cuisine_specialties,opportunity_types,availability,available_now,earliest_start,compensation_type,compensation_min,compensation_max,transportation,certifications,verification_status,application_status,profile_completion,source,referral_source,hear_about,created_at').order('created_at', { ascending: false }).limit(500);
  if (city) query = query.ilike('city', `%${city}%`);
  if (role) query = query.or(`primary_role.ilike.%${role}%,secondary_roles.cs.{${role}}`);
  if (opportunity) query = query.contains('opportunity_types', [opportunity]);
  if (available === 'true') query = query.eq('available_now', true);
  if (status) query = query.eq('application_status', status);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: 'Unable to load talent.' }, { status: 500 });
  return NextResponse.json({ talent: (data || []).map(({id,headshot_url,portfolio_urls,account_id,...record})=>({...record,account_connected:!!account_id,has_portrait:ownedPhoto(headshot_url,id,'headshot')||typeof headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(headshot_url),brand_portrait:typeof headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(headshot_url)?headshot_url:null,portfolio_count:galleryPhotos(portfolio_urls,id).length})) },{headers:{'Cache-Control':'private, no-store'}});
}
