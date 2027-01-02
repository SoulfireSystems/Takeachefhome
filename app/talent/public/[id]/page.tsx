import {notFound} from 'next/navigation';
import SiteBrand from '@/components/site-brand';
import PassportStudioCard from '@/components/passport-studio-card';
import {founderGalleryLabel} from '@/lib/founder-gallery';
import {publicStudio} from '@/lib/passport-studio-server';
export const dynamic='force-dynamic';
export const metadata={title:'Talent Passport | TakeaChefHome',robots:{index:false,follow:true}};
export default async function PublicPassport({params}:{params:Promise<{id:string}>}){
 const {id}=await params,ctx=await publicStudio(id);if(!ctx)notFound();
 const {db,p,studio}=ctx;
 const {data:listings}=await db.from('provider_profiles').select('id').eq('account_id',p.account_id).eq('status','active').eq('owner_paused',false).limit(1);
 const base='/api/talent/public-photo/'+encodeURIComponent(p.talent_id);
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]"><header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 p-4"><SiteBrand talent/><a className="font-bold text-[#135dff]" href="/providers">The Roster</a></div></header><div className="mx-auto max-w-4xl px-4 py-8"><PassportStudioCard studio={studio} passport={p.talent_id} location={[p.city,p.state].filter(Boolean).join(', ')} portrait={studio.portrait?studio.portrait.startsWith('/brand/')?studio.portrait:base+'?slot=portrait':undefined} cover={studio.cover?(founderGalleryLabel(p.talent_id,studio.cover)?studio.cover:base+'?slot=cover'):undefined} gallery={studio.gallery.map((path,i)=>founderGalleryLabel(p.talent_id,path)?path:base+'?slot=gallery&index='+i)} requestLink={listings?.[0]?'/providers/'+listings[0].id:undefined}/><div className="mt-5 flex flex-wrap gap-4 text-sm font-bold"><a href="/talent/join" className="text-[#135dff] underline">Create your own Talent Passport — free</a><a href="/rules" className="underline">Marketplace rules</a></div></div></main>;
}
