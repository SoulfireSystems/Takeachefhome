import {NextRequest,NextResponse} from 'next/server';
import sharp from 'sharp';
import {publicStudio} from '@/lib/passport-studio-server';
import {ownedPhoto,MAX_PHOTO_BYTES} from '@/lib/talent-media';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const miss=()=>new NextResponse(null,{status:404,headers:{'Cache-Control':'no-store'}});
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 try{const ctx=await publicStudio((await params).id);if(!ctx)return miss();
 const {studio,p,db}=ctx,q=req.nextUrl.searchParams,slot=q.get('slot');
 const path=slot==='portrait'?studio.portrait:slot==='cover'?studio.cover:slot==='gallery'&&/^\d{1,2}$/.test(q.get('index')||'')?studio.gallery[Number(q.get('index'))]:'';
 if(!path||!(ownedPhoto(path,p.id,'headshot')||ownedPhoto(path,p.id,'portfolio')))return miss();
 const {data,error}=await db.storage.from('talent-private').download(path);
 if(error||!data||data.size>MAX_PHOTO_BYTES)return miss();
 // Re-encode, do not propagate GPS/EXIF or other private image metadata.
 const image=await sharp(Buffer.from(await data.arrayBuffer()),{limitInputPixels:24000000,animated:false}).rotate().resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
 return new NextResponse(new Uint8Array(image),{headers:{'Content-Type':'image/webp','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});
 }catch{return miss();}
}
