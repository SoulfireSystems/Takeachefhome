import {Studio,STUDIO_THEMES} from '@/lib/passport-studio';
type Props={studio:Studio;passport:string;location:string;portrait?:string;cover?:string;gallery:string[];requestLink?:string};
export default function PassportStudioCard({studio:s,passport,location,portrait,cover,gallery,requestLink}:Props){
 const t=STUDIO_THEMES[s.theme]||STUDIO_THEMES.signature;
 const sections=[['My story',s.story],['Career highlights',s.career],['Skills & specialties',s.skills],['Services & projects',s.services],['Education & self-reported credentials',s.education],['Availability & markets',s.availability]].filter(([,v])=>v);
 const pictures=gallery.length>0&&<section className="mt-7"><h2 className="font-serif text-2xl font-bold">Portfolio</h2><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{gallery.map((url,i)=><img key={i} src={url} alt={'Portfolio work '+(i+1)} loading="lazy" className="aspect-square w-full rounded-lg object-cover"/>)}</div></section>;
 return <article className="overflow-hidden rounded-2xl border border-[#d4a64f] bg-[#fffcf5] text-[#112443] shadow-sm">
 <div style={{backgroundColor:t.background}} className="text-white"><div className="flex flex-wrap justify-between gap-2 px-5 py-3 text-xs font-bold tracking-wider"><span>THE CULINARY EXCHANGE</span><span>Talent Passport · {passport}</span></div>
 {cover&&<img src={cover} alt="Portfolio cover" className="h-44 w-full object-cover sm:h-64"/>}
 <div className="flex flex-wrap items-center gap-5 p-6">{portrait&&<img src={portrait} alt="Professional portrait" className="h-28 w-28 rounded-xl border-2 border-white object-cover"/>}<div className="min-w-0 flex-1"><h1 className="break-words font-serif text-3xl font-black sm:text-4xl">{s.name||'Your professional name'}</h1><p className="mt-2 text-lg">{s.headline||'Your professional headline'}</p><p className="mt-1 text-sm text-slate-200">{location}</p>{s.tagline&&<p className="mt-3 italic">{s.tagline}</p>}</div></div>
 <div style={{backgroundColor:t.accent}} className="h-2"/></div>
 <div className="p-5 sm:p-7">{requestLink&&<a href={requestLink} className="inline-block rounded-lg bg-[#135dff] px-5 py-3 font-bold text-white">View services & request a quote</a>}
 {s.layout==='portfolio'&&pictures}<div className={s.layout==='professional'?'grid gap-5 sm:grid-cols-2':'space-y-6'}>{sections.map(([label,v])=><section key={label} className="mt-4 min-w-0"><h2 className="font-serif text-xl font-bold">{label}</h2><p className="mt-2 whitespace-pre-wrap break-words leading-7">{v}</p></section>)}</div>{s.layout!=='portfolio'&&pictures}
 <p className="mt-7 border-t border-[#d4a64f] pt-4 text-xs text-slate-600">Profile information and work samples are supplied by the professional. A Talent Passport is not a credential or availability guarantee.</p></div></article>;
}
