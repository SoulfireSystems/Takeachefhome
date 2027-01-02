import SiteBrand from '@/components/site-brand';
import {cookies} from 'next/headers';
import {TALENT_COOKIE} from '@/lib/talent-session';
import {getSupabaseAdmin} from '@/lib/supabase-server';
import {verifiedNativeAccount} from '@/lib/native-account';
import {readTalentCookieProfileId} from '@/lib/talent-session';
import ActivateForm from './activate-form';
import RecoverForm from './recover-form';
export const dynamic='force-dynamic';
export const metadata={title:'Finish your Talent account | TakeaChefHome',robots:{index:false,follow:false}};
export default async function ActivateTalent(){
 const account=await verifiedNativeAccount(),id=await readTalentCookieProfileId(),jar=await cookies();
 const autoToken=jar.get('tach_talent_auto')?.value;
 const autoConnect=!!account&&!!id&&!!autoToken&&autoToken===jar.get(TALENT_COOKIE)?.value;
 let profile:{talent_id:string;email:string;first_name:string;last_name:string;account_id:string|null}|null=null;
 try{
  if(account){const {data}=await getSupabaseAdmin().from('talent_profiles').select('talent_id,email,first_name,last_name,account_id').eq('account_id',account.id).maybeSingle();profile=data;}
  if(!profile&&id){const {data}=await getSupabaseAdmin().from('talent_profiles').select('talent_id,email,first_name,last_name,account_id').eq('id',id).maybeSingle();profile=data;}
  if(profile?.account_id&&profile.account_id!==account?.id)profile=null;
  if(account&&profile&&profile.email.trim().toLowerCase()!==account.email)profile=null;
 }catch{}
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]"><header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto max-w-3xl px-4 py-4"><SiteBrand talent/></div></header>
 <section className="mx-auto max-w-lg px-4 py-10">
 <h1 className="font-serif text-4xl font-bold">Finish your Talent account</h1>
 {profile?<><p className="mt-3">Your Talent Passport is saved. <strong>{profile.talent_id}</strong></p><p className="mt-2">Create or sign in to your free TakeaChefHome account to keep your Passport accessible from any device.</p><ActivateForm email={profile.email} name={[profile.first_name,profile.last_name].join(' ')} verified={!!account} alreadyLinked={!!profile.account_id} autoConnect={autoConnect}/></>:<>{account?<RecoverForm/>:<><p className="mt-4 leading-7">Already saved your Talent Passport but did not finish setting your password? If you already set a password, sign in with the email you originally registered. Otherwise, create your free login account using that same email. After email confirmation, return here with your Talent ID to recover the saved registration. Do not register for another Passport.</p><div className="mt-5 flex flex-col gap-3"><a href="/join?return_to=%2Ftalent%2Factivate" className="rounded bg-[#135dff] px-5 py-3 text-center font-bold text-white">Create my login account</a><a href="/sign-in?return_to=%2Ftalent%2Factivate" className="rounded border border-[#173889] px-5 py-3 text-center font-bold">I already have a password — sign in</a></div><p className="mt-4 text-sm"><a href="/forgot-password" className="font-bold underline">Forgot your existing password?</a> A password reset only works for an account that has already been created. If you are still on your original registration browser, open it there to finish setup directly.</p></>}</>}
 <p className="mt-5 text-sm"><a className="font-bold underline" href="/talent/home">Open my Talent Home</a> · <a className="underline" href="/rules">Contact support / account request</a></p>
 </section></main>;
}

