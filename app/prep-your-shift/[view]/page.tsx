import {verifiedNativeAccount} from '@/lib/native-account';
import {redirect,notFound} from 'next/navigation';
import SiteBrand from '@/components/site-brand';
import PrepWorkspace from '../workspace';
export const dynamic='force-dynamic';
const titles:Record<string,string>={order:'Create a prep order',capacity:'Find a Prep Partner',partner:'Become a Prep Partner',orders:'My prep orders',specs:'My specs & SOPs',desk:'Prep Partner desk',admin:'Prep Partner administration'};
export default async function PrepView({params,searchParams}:{params:Promise<{view:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const {view}=await params;if(!Object.hasOwn(titles,view))notFound();
 if(view!=='capacity'){const a=await verifiedNativeAccount();if(!a){const q=await searchParams;const qs=new URLSearchParams();for(const k of ['partner','spec'])if(typeof q[k]==='string')qs.set(k,q[k]!);redirect('/sign-in?return_to='+encodeURIComponent('/prep-your-shift/'+view+(qs.size?'?'+qs:'')));}if(view==='admin'&&!a.isMasterAdmin)notFound();}
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]"><header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between p-4"><SiteBrand/><a href="/account" className="font-bold">My Account</a></div></header><section className="mx-auto max-w-6xl px-4 py-8"><a href="/prep-your-shift" className="text-sm font-bold text-[#135dff]">← Prep Your Shift™</a><h1 className="mt-3 text-4xl font-black">{titles[view]}</h1><nav aria-label="Prep Your Shift" className="mt-4 flex flex-wrap gap-4 text-sm font-bold underline">{Object.entries(titles).filter(([k])=>k!=='admin'&&k!==view).map(([k,t])=><a key={k} href={'/prep-your-shift/'+k}>{t}</a>)}</nav><PrepWorkspace view={view}/></section></main>;
}
