import SiteBrand from '@/components/site-brand';
import MarketplaceReport from './report';

export default function MarketplaceRules(){
 return <main className="min-h-screen bg-[#f4eedf] text-[#112443]">
  <header className="border-b border-[#d4a64f] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4"><SiteBrand/><a href="/providers" className="text-sm font-bold">Browse professionals</a></div></header>
  <article className="mx-auto max-w-3xl px-4 py-10">
   <p className="text-xs font-bold uppercase tracking-widest text-[#135dff]">The Culinary Exchange</p>
   <h1 className="mt-3 font-serif text-4xl font-bold sm:text-5xl">Marketplace Rules</h1>
   <p className="mt-4 leading-7">Find the right service, agree the details and keep your conversations in one place.</p>
   <div className="mt-8 space-y-7 rounded-xl border border-[#173889] bg-[#fffcf5] p-6 leading-7">
    <section><h2 className="text-xl font-bold">Real services. Real people.</h2><p className="mt-2">18+ to transact or work. Accurate listings and credentials only. No fraudulent offers, harassment, discrimination, threats, illegal work, unpaid trials or worker application fees. Workers never pay random operators a deposit, gift-card charge or equipment fee.</p></section>
    <section><h2 className="text-xl font-bold">Connecting with chefs: $5 for up to four</h2><p className="mt-2">Clients pay $5 to connect with up to four different chefs. Four distinct chefs is the cutoff for each $5 connection purchase. To connect with a fifth chef or more, the client must make another $5 purchase, covering up to four additional chefs. There is no automatic renewal. Chefs register, participate and submit quotes free. The connection fee is separate from the chef’s service price and does not guarantee a quote, availability or a booking.</p><p className="mt-2 font-semibold">This connection price applies to private-chef requests. Other categories have their own applicable terms. Professionals and workers do not pay to register or respond. Online purchase and connection limits are not yet active; no connection fee is collected through this page.</p></section>
    <section><h2 className="text-xl font-bold">Review before the work</h2><p className="mt-2">Confirm service scope, quoted price, location, ingredients, allergens, fulfillment and cancellation arrangements before committing. Prep Partners must agree to the preparation stage and production specifications. A request or quote is not an accepted job.</p></section>
    <section><h2 className="text-xl font-bold">Report a problem</h2><p className="mt-2">Report unsafe services, misleading listings, changed pay, fraud or misconduct. We review reports before taking action. A report does not automatically penalize another member, and reporting is not a substitute for legal or emergency help.</p><MarketplaceReport/></section>
   </div>
   <nav className="mt-6 flex flex-wrap gap-4 text-sm font-bold"><a href="/privacy">Privacy policy</a><a href="/terms">Marketplace terms</a><a href="/how-it-works">How it works</a></nav>
  </article>
 </main>;
}
