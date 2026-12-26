import Exchange from '../exchange';
import {requireAccountUser} from '../account-auth';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{path:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {path}=await params;
 if(['start','request','post-a-lead'].includes(path[0])){const q=await searchParams,params=new URLSearchParams();for(const k of ['service','provider','city','state','country'])if(typeof q[k]==='string')params.set(k,q[k] as string);redirect('/paid-request'+(params.size?'?'+params:''));}
 if(path[0]==='admin')redirect('/account?section=marketplace');
 if(path[0]==='lead-desk')redirect('/account');
 if(path[0]==='account'){
  const query=await searchParams,section=typeof query.section==='string'&&['admin','requests','messages','profiles','settings','marketplace','safety','connections'].includes(query.section)?query.section:'';
  await requireAccountUser('/account'+(section?'?section='+section:''));
 }
 return <Exchange initialPath={'/'+path.join('/')}/>;
}
