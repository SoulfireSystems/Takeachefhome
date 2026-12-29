import {verifiedNativeAccount} from '@/lib/native-account';
import {redirect} from 'next/navigation';
import BoardAdmin from './board-admin-client';
export const dynamic='force-dynamic';
export const metadata={title:'Opportunity Administration | TakeaChefHome',robots:{index:false,follow:false}};
export default async function Page(){const account=await verifiedNativeAccount();if(!account)redirect('/sign-in?return_to=%2Ftalent%2Fboard-admin');if(!account.isMasterAdmin)redirect('/account');return <BoardAdmin/>;}
