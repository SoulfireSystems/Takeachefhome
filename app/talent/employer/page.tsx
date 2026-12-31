import {verifiedNativeAccount} from '@/lib/native-account';
import {redirect} from 'next/navigation';
import SiteBrand from '@/components/site-brand';
import EmployerWorkspace from './workspace';
export const dynamic='force-dynamic';
export const metadata={title:'My jobs and shifts | TakeaChefHome'};
export default async function EmployerPage(){
 if(!await verifiedNativeAccount())redirect('/sign-in?return_to=%2Ftalent%2Femployer');
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]"><header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between p-4"><SiteBrand/><a href="/account" className="font-bold">My Account</a></div></header><section className="mx-auto max-w-5xl px-4 py-10"><h1 className="text-4xl font-bold">My jobs &amp; shifts</h1><p className="mt-3 max-w-2xl leading-7">Manage your openings, review applicants and choose your team. Contact selected applicants directly to confirm the work and pay arrangements.</p><EmployerWorkspace/></section></main>;
}
