export const STUDIO_THEMES = {
 signature:{label:'Signature Blue',background:'#102344',accent:'#135dff'},
 heritage:{label:'Soul & Heritage',background:'#42291e',accent:'#A35F2C'},
 midnight:{label:'Midnight Luxury',background:'#171717',accent:'#876622'},
 market:{label:'Fresh Market',background:'#183D31',accent:'#38724A'},
 street:{label:'Street Culture',background:'#352044',accent:'#9C4631'}
} as const;
export const STUDIO_LAYOUTS=['editorial','portfolio','professional'] as const;
export type Studio = {name:string;headline:string;tagline:string;story:string;career:string;skills:string;services:string;education:string;availability:string;theme:keyof typeof STUDIO_THEMES;layout:typeof STUDIO_LAYOUTS[number];portrait:string;cover:string;gallery:string[]};
export const EMPTY_STUDIO:Studio={name:'',headline:'',tagline:'',story:'',career:'',skills:'',services:'',education:'',availability:'',theme:'signature',layout:'editorial',portrait:'',cover:'',gallery:[]};
export const STUDIO_TEXT_FIELDS=[['name','Public professional name',100],['headline','Headline',140],['tagline','Personal motto',180],['story','My story',2000],['career','Career highlights and experience',1800],['skills','Skills, cuisines and specialties',900],['services','Services and projects',1200],['education','Education and self-reported credentials',1200],['availability','Availability and service areas',600]] as const;
export const PUBLIC_STUDIO_STATUSES=['ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED'];
export function passportSlug(v:unknown):v is string{return typeof v==='string'&&/^TCH-[0-9a-f]{8}$/i.test(v);}
export function cleanStudio(raw:unknown,portrait:string,gallery:string[]):Studio|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,s={...EMPTY_STUDIO};
 for(const [key,,max] of STUDIO_TEXT_FIELDS){const v=r[key];if(typeof v!=='string'||v.trim().length>max)return null;s[key]=v.trim();}
 if(!Object.prototype.hasOwnProperty.call(STUDIO_THEMES,r.theme as string)||!STUDIO_LAYOUTS.includes(r.layout as Studio['layout']))return null;
 s.theme=r.theme as Studio['theme'];s.layout=r.layout as Studio['layout'];
 if(typeof r.portrait!=='string'||(r.portrait!==''&&r.portrait!==portrait)||typeof r.cover!=='string'||(r.cover!==''&&!gallery.includes(r.cover))||!Array.isArray(r.gallery)||r.gallery.length>12||!r.gallery.every(x=>typeof x==='string'&&gallery.includes(x)))return null;
 s.portrait=r.portrait;s.cover=r.cover;s.gallery=Array.from(new Set(r.gallery as string[]));
 return s;
}
export function publicTextSafe(s:Studio):boolean{
 const text=STUDIO_TEXT_FIELDS.map(([k])=>s[k]).join('\n').normalize('NFKC');
 return !/(?:https?:\/\/|www\.|<[^>]+>|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b|(?:javascript|data|vbscript)\s*:)/i.test(text);
}
