import {verifiedNativeAccount} from '@/lib/native-account';
import {redirect} from 'next/navigation';
import SiteBrand from '@/components/site-brand';
import SquareSandboxTest from './sandbox-test';
export const dynamic='force-dynamic';
export default async function SquareSandbox(){
 const user=await verifiedNativeAccount();
 if(!user)redirect('/sign-in?return_to=%2Faccount%2Fsquare-sandbox');
 if(!user.isMasterAdmin)return <main className="p-8"><h1 className="text-2xl font-bold">Owner access required</h1><a href="/account" className="underline">Return to My Account</a></main>;
 return <main className="min-h-screen bg-[#F7F5F0] text-[#112443]"><header className="border-b border-slate-300 bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between p-4"><SiteBrand/><a href="/account" className="font-bold">My Account</a></div></header><section className="mx-auto max-w-3xl px-4 py-8"><h1 className="text-3xl font-black">Payments &amp; connection checks</h1><p className="mt-3 leading-7">Owner only. Check the existing live connection or use the sandbox to test the $5 connection fee. Neither option creates real charges or activates checkout.</p><SquareSandboxTest/></section></main>
}