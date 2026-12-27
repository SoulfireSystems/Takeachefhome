import {NextRequest,NextResponse} from 'next/server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {imageType,ownedPhoto,galleryPhotos,MAX_PHOTOS,MAX_PHOTO_BYTES,photoMime} from '@/lib/talent-media';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const out=(v:unknown,status=200)=>NextResponse.json(v,{status,headers});
const fields='id,talent_id,account_id,headshot_url,portfolio_urls,application_status';
export async function GET(req:NextRequest){
 const owner=await verifiedNativeAccount();if(!owner)return out({error:'Sign in to see Passport photos.'},401);
 const db=getSupabaseAdmin(),q=new URL(req.url).searchParams,target=q.get('talentId');
 if(target&&!owner.isMasterAdmin)return out({error:'Not authorized.'},403);
 const query=db.from('talent_profiles').select(fields);
 const {data:p,error}=await (target?query.eq('talent_id',target):query.eq('account_id',owner.id)).maybeSingle();
 if(error||!p||(!target&&p.application_status==='REMOVED'))return out({error:'Passport unavailable.'},404);
 const gallery=galleryPhotos(p.portfolio_urls,p.id),portrait=ownedPhoto(p.headshot_url,p.id,'headshot'),brandPortrait=typeof p.headshot_url==='string'&&/^\/brand\/[a-zA-Z0-9_.-]+$/.test(p.headshot_url);
 const kind=q.get('kind');
 if(!kind)return out({portrait:portrait||brandPortrait,brandPortrait:brandPortrait?p.headshot_url:null,count:gallery.length,max:MAX_PHOTOS});
 const index=Number(q.get('index')||'0'),path=kind==='headshot'&&portrait?p.headshot_url:kind==='portfolio'&&Number.isInteger(index)&&index>=0?gallery[index]:null;
 if(!path)return out({error:'Photo unavailable.'},404);
 const {data:blob,error:downloadError}=await db.storage.from('talent-private').download(path);
 if(downloadError||!blob)return out({error:'Photo unavailable.'},404);
 const type=photoMime[path.split('.').pop()!.toLowerCase()];
 return new NextResponse(blob,{headers:{...headers,'Content-Type':type,'Content-Disposition':'inline'}});
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==new URL(req.url).origin)return out({error:'Use your Talent Passport page.'},403);
 const owner=await verifiedNativeAccount();if(!owner)return out({error:'Verify your email and sign in first.'},401);
 const db=getSupabaseAdmin();
 const {data:p,error}=await db.from('talent_profiles').select(fields).eq('account_id',owner.id).maybeSingle();
 if(error||!p||p.application_status==='REMOVED')return out({error:'Connect your Talent Passport first.'},403);
 let form:FormData;try{form=await req.formData();}catch{return out({error:'Invalid photo upload.'},400);}
 const kind=form.get('kind'),file=form.get('file');
 if((kind!=='headshot'&&kind!=='portfolio')||!(file instanceof File)||file.size<12||file.size>MAX_PHOTO_BYTES)return out({error:'Choose a JPG, PNG or WEBP image up to 4 MB.'},400);
 const bytes=new Uint8Array(await file.arrayBuffer()),type=imageType(bytes);
 if(!type||type!==file.type)return out({error:'Choose a valid JPG, PNG or WEBP image.'},400);
 const all=p.portfolio_urls||[],gallery=galleryPhotos(all,p.id);
 if(kind==='portfolio'&&gallery.length>=MAX_PHOTOS)return out({error:'Your portfolio already has 12 photos.'},409);
 const ext=type==='image/jpeg'?'jpg':type==='image/png'?'png':'webp',path=p.id+'/'+kind+'/'+crypto.randomUUID()+'.'+ext;
 const bucket=db.storage.from('talent-private'),uploaded=await bucket.upload(path,bytes,{contentType:type,upsert:false});
 if(uploaded.error)return out({error:'Photo upload failed. Try again.'},503);
 const patch=kind==='headshot'?{headshot_url:path}:{portfolio_urls:[...all,path]};
 let write=db.from('talent_profiles').update(patch).eq('id',p.id).eq('account_id',owner.id).neq('application_status','REMOVED');
 // Compare against current metadata to avoid dropping concurrent uploads.
 if(kind==='headshot')write=p.headshot_url?write.eq('headshot_url',p.headshot_url):write.is('headshot_url',null);
 else write=p.portfolio_urls===null?write.is('portfolio_urls',null):write.eq('portfolio_urls','{'+all.map((v:string)=>'"'+v.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"').join(',')+'}');
 const saved=await write.select('id').maybeSingle();
 if(saved.error||!saved.data){await bucket.remove([path]);return out({error:'Photo could not be saved. Refresh and try again.'},409);}
 // Old portrait may still be referenced elsewhere; retain it rather than risk deleting shared data.
 return out({ok:true},201);
}
