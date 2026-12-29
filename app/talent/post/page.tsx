import {verifiedNativeAccount} from '@/lib/native-account';
import {redirect} from 'next/navigation';
import SiteBrand from '@/components/site-brand';
import OpportunityForm from './opportunity-form';
export const dynamic='force-dynamic';
export const metadata={title:'Post work | TakeaChefHome'};
export default async function PostWork(){const account=await verifiedNativeAccount();if(!account)redirect('/sign-in?return_to=%2Ftalent%2Fpost');return <main className="min-h-screen bg-[#f4eedf] text-[#112443]"><header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between p-4"><SiteBrand/><a href="/account" className="font-bold">My Account</a></div></header><section className="mx-auto max-w-2xl px-4 py-10"><h1 className="font-serif text-4xl font-bold">Post paid work.</h1><p className="mt-3 leading-7">Tell culinary, hospitality and event professionals about an opening. Submissions are reviewed before they appear on the Opportunity Board. No charge is collected by this form.</p><OpportunityForm email={account.email}/></section></main>;}
