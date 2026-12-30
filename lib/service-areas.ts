import {STATE_NAMES} from '@/lib/talent-data';
export type ServiceArea={city:string;state:string};
export const MAX_SERVICE_AREAS=25;
export function cleanServiceArea(city:unknown,state:unknown):ServiceArea|null{
 const name=typeof city==='string'?city.trim().replace(/\s+/g,' '):'',region=typeof state==='string'?state.trim().toUpperCase():'';
 return name.length>=2&&name.length<=100&&new RegExp("^\\p{L}[\\p{L} .'-]*$",'u').test(name)&&Object.prototype.hasOwnProperty.call(STATE_NAMES,region)?{city:name,state:region}:null;
}
export function normalizeServiceAreas(value:unknown):ServiceArea[]|null{
 if(!Array.isArray(value)||value.length>MAX_SERVICE_AREAS)return null;
 const result:ServiceArea[]=[],seen=new Set<string>();
 for(const v of value){if(!v||typeof v!=='object'||Array.isArray(v))return null;const a=cleanServiceArea(v.city,v.state);if(!a)return null;const key=a.city.toLowerCase()+':'+a.state;if(seen.has(key))continue;seen.add(key);result.push(a);}
 return result;
}
export const areaLabel=(area:ServiceArea)=>area.city+', '+area.state;
