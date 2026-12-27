export const MAX_PHOTOS=12;
export const MAX_PHOTO_BYTES=4*1024*1024;
export const photoMime:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
export function imageType(bytes:Uint8Array):string|null{
 if(bytes.length<12)return null;
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return 'image/png';
 if(String.fromCharCode(bytes[0],bytes[1],bytes[2],bytes[3])==='RIFF'&&String.fromCharCode(bytes[8],bytes[9],bytes[10],bytes[11])==='WEBP')return 'image/webp';
 return null;
}
export function ownedPhoto(path:unknown,id:string,kind:'headshot'|'portfolio'):path is string{
 return typeof path==='string'&&path.startsWith(id+'/'+kind+'/')&&/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/i.test(path.slice((id+'/'+kind+'/').length));
}
export function galleryPhotos(paths:unknown,id:string):string[]{return Array.isArray(paths)?paths.filter(p=>ownedPhoto(p,id,'portfolio')):[];}
