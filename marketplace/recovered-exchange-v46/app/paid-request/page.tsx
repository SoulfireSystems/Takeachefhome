import PaidRequest from './paid-request';
import {getAccountUser} from '../account-auth';
import {env} from 'cloudflare:workers';
import {checkoutAvailable} from '../../lib/platform-quotes';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,user=await getAccountUser(),available=env.DB?await checkoutAvailable(env.DB):false;
 const get=(n:string)=>typeof q[n]==='string'?q[n] as string:'';
 return <PaidRequest available={available} signedIn={!!user} initialId={get('id')} initialService={get('service')} initialProvider={get('provider')} initialCity={get('city')} initialState={get('state')} initialCountry={get('country')}/>;
}
