# TakeAChefHome customer intake and provider conversations

## Public copy standard — November 2, 2026

Customer and provider pages speak to the person's task: what they can find, what to enter, who receives it and what happens next. Implementation notes, database or record terminology, architecture, release versions, verification checklists and configuration belong in developer notes or authenticated admin views. Preserve the blue visual direction and useful culinary personality without describing the build to visitors.

Translate limitations into practical instructions: confirm availability with the provider; return to the private page for replies; save the private link; agree payment directly. Clearly label unavailable services and paid features. Do not hide a restriction, imply a booking is confirmed, claim vetting, invent live inventory or promise notifications to make copy sound polished. Support, privacy, safety and payment responsibilities still need to be understandable to the person using the site.

Unfinished posting-plan settings remain in the authenticated admin presentation. Public posting/payment notices remain explicit that paid promotion is unavailable. This copy pass does not change approved fees, payment gates, record ownership, storage, account linking or notification behavior. The public request footer no longer advertises the owner lead desk; its protected route remains available to administrators.

The original domain's chef/catering pages describe the buyer's plans rather than internal build concepts. Kitchen cards explain what to consider instead of implying city-specific availability; Shop stays clearly unavailable. The legacy staffing page is labeled Jobs & Shifts, while Prep Your Shift links lead to the existing outsourced-preparation product. The full legacy staffing reconciliation remains in its separate finishing job.

## Active marketplace flow — November 1, 2026

Change 1 connects chef, catering and class intake to the existing provider marketplace. Customers and providers arrange their own scope, availability, price and service payment. Normal food requests no longer require the owner to route, quote or confirm them.

1. A visitor saves a private contact draft at `/start` or `/customer-intake`, finishes their requirements and explicitly consents to sharing those requirements with matching providers. An inquiry started from a provider listing retains that provider and the request context without requiring customer sign-in.
2. Submission stores a deterministic, private `customer_requests` record and matching `request_recipients` in the same D1 batch. Only published providers in the relevant service/area receive it. A selected-provider inquiry goes only to that published provider. A request with no matching supply stays saved with an honest empty state.
3. Providers read their inbox, confirm availability or quote, and exchange private messages with the customer. The customer returns through the private request link. No notification email or SMS is sent.
4. Choosing an available or quoting provider shares the customer's contact details with that provider only. It does not take money, reserve a date, verify payment or guarantee fulfillment. Open requests can be cancelled; cancellation after provider selection must be discussed directly.
5. Providers edit, pause, resume or withdraw their own existing listings. Editing preserves the publication state. New profiles save as `DRAFT`: public publication remains gated until the approved fee flow is implemented. No paid listing is unlocked for free.

Original-domain chef/catering/post-a-lead entrances are to use this same intake. The original placeholder lead endpoint must return 410 instead of claiming to have saved an inquiry. The original jobs entrance points to the existing Talent posting flow; kitchen supply stays clearly marked as unavailable until its own step is complete.

### Boundaries and evidence

- Private intake keys authorize customer actions; an unrelated account or an owner session without the correct key cannot send a provider message or select a provider as that customer.
- Requirements are private to the customer and routed providers. Email, phone and exact address are withheld from providers before selection. Public directory responses do not expose customer requests.
- No production fixtures, fake providers, schema replacement, payment charges or external test messages are used.
- `node tests/customer-provider.mjs` exercises actual route handlers against isolated SQLite with two providers, a customer and unrelated actors, including persistence, matching, replies, privacy, selection, validation recovery, cancellation and listing ownership.
- Existing exchange, lead ledger, render, file, marketplace and route regression checks remain in place. Production multi-account verification is a separate check; isolated fixtures do not establish live supply.
- Talent, Prep Your Shift, kitchen listings, Shop and the platform fee flow have separate finishing steps. This change does not claim those flows are complete.

The owner desk and historical quote/payment records below are preserved for prior requests and the remaining prep/crew workflows. They are legacy operations, not a requirement for the new chef/catering/class marketplace flow.

## Entrances

- `/start`: responsive lead-capture entrance, short service menus, four product lanes, international requests, and provider/talent links.
- `/my-request`: private contact draft, submitted request, updates, quote acceptance and hosted checkout links.
- `/lead-desk`: owner-only lead review, filters, attribution, CSV export, follow-up queue, quotes, checkout-link management and processor receipt ledger.
- `/exchange`: the preserved marketplace home. The main home includes the new request entrance.
- Existing provider, Talent, classes, Prep Your Shift and admin routes remain available.

## Legacy owner-managed workflow

1. Visitor chooses food service, outsourced prep, crew support or learning.
2. Name, email and request-related contact consent save a durable contact draft. Marketing consent is separate and optional.
3. Visitor supplies service, location, date or date flexibility, headcount, optional budget and lane-specific scope. No exact venue address is required.
4. Visitor reviews and submits. Server validates and moves the draft into the new-request queue.
5. Owner checks actual availability, records follow-up and moves the request into matching or requests more details.
6. Owner quotes a real provider with all-in USD total, deposit, scope, payment/cancellation/refund terms and expiry date.
7. Visitor accepts the current, unexpired quote from their private link.
8. Owner attaches the actual Square or Stripe invoice link. Visitor pays on the processor's hosted page.
9. Owner checks the processor receipt and records its unique reference. No browser redirect marks money paid. Duplicate references, excess payments and excess refunds are rejected.
10. Owner confirms after acceptance and the required deposit, then records service progress and completion. The remaining balance and verified refunds appear on the visitor's private page.

## Access and data

Sites identity protects the owner desk. `LEAD_ADMIN_EMAILS` and the existing `ADMIN_EMAILS` are server-side allowlists. Public requests use 256-bit bearer access keys. Only their SHA-256 digests are stored. The private link contains its key in the URL fragment, which browsers do not send in HTTP requests. Anyone holding the link can access that request: visitors must keep it private.

D1 stores contact drafts, request details, attribution, consent, quotes, messages, internal notes, follow-up dates and legacy verified payment references. Consenting food/class submissions also create private marketplace request and recipient records. Customer requests are not a public directory. Internal notes and follow-up records are excluded from visitor responses. Owner exports neutralize spreadsheet formula prefixes.

There is no anonymous directory of leads or lookup by email. The most recent private link is stored in the browser session for convenience; D1 remains the authoritative record. Visitors should save their private link for use on another device. Automated email recovery is not connected.

## Legacy payment operations

Configure the real merchant account and create an invoice per request in Square or Stripe. Use the correct deposit and balance amounts. Paste only that processor's secure hosted checkout or invoice URL into the quote. The application does not create payment links, collect cards, charge accounts, initiate refunds, split fees or issue partner payouts. It records manually verified receipts, refunds and remaining balances. Fees are not inferred or automatically deducted. Prep Your Shift retains its own commercial terms and production workflow.

Automatic checkout creation, payment webhooks, marketplace fee splits and provider payouts need a merchant integration, credentials and hosted end-to-end transaction verification. No live charge was performed during this build.

## Legacy follow-up and launch

The owner desk displays follow-ups whose dates are due. Dates do not create notifications outside the site. Automatic email, SMS, push delivery and calendar synchronization are not connected. Legacy prep/crew leads still require owner-desk review. New chef/catering/class requests use provider inboxes and the private customer page.

UTM source, medium and campaign are persisted with lead contacts. Use campaign-tagged links to `/start` in ads and outreach. Counts reflect real saved contacts and submitted records; the desk does not claim total site traffic or advertising conversion rates.

The existing Sites audience and project ID are preserved. Publication does not connect TakeAChefHome.com's DNS or replace its separate deployment.

## Validation

- `node tests/leads.mjs`: in-memory D1 workflow, authorization, privacy, quote, payment and refund checks.
- `node tests/customer-provider.mjs`: independent customer/provider request, conversations and listing controls, using isolated test actors.
- `node tests/leads-render.mjs`: entry-route render checks, category labels, product boundaries and short service menus.
- `node tests/exchange.mjs`: existing marketplace workflow regression checks.
- `node node_modules/typescript/bin/tsc --noEmit`: TypeScript.
- Sites production build via the official helper.

No fabricated providers, testimonials or availability were added. Route-handler tests use ephemeral records. The local managed preview refused the cloud browser connection; production browser verification is recorded with the release. Production payment-provider transactions remain unverified.

## Customer intake update — October 30, 2026

`/customer-intake` is an additional entrance to `/start`; both use the same records and owner desk. The landing page includes a four-step instruction guide. Form progress is saved to D1 when Continue succeeds, with the last completed step restored from the private request page. Changes on an unfinished screen are saved on the next Continue. Contact corrections update the existing draft. Submitted records cannot be overwritten through draft saving. Original campaign attribution survives draft saves and final submission.

Food requests can include occasion, venue type, service style and meal selections. All lanes can specify the first/last service dates and local start time. These fields appear in the review, private request and owner overview. Existing records default safely when new fields are absent. Date ranges are validated. No schema migration is needed because the data remains in the existing JSON record.

## Account update — November 11, 2026

New customer requests use the existing Sites ChatGPT sign-in. `/account` is the shared account entrance for customer requests, conversations, professional profiles and saved contact preferences. The verified owner role opens Administration by default; lead management is embedded here, and marketplace review opens within the same account shell. No second login, admin key, Supabase account or email-code flow was added. The original domain's separate application was inspected for source/deployment provenance and left unchanged.

`site_accounts` persists account settings by the Sites-scoped identity. `lead_accounts` connects requests to that same identity. Account-owned requests cannot be accessed by another member or by possession of an old request key. Existing unowned private links continue working. Their holder can explicitly connect a request to their signed-in account, which revokes bearer-link access and transfers its intake conversation identity. Email-address matching alone never claims a request.

The owner email is taken from the native Site ownership record and configured server-side. The same authorization helper now governs lead, marketplace, workforce and private-file administration. Ordinary users cannot assign themselves roles through profile updates. Existing records, commercial terms, posting decisions and production-domain deployment are preserved.

New tests: `node tests/accounts.mjs` covers account persistence, ownership, preferences, shared owner authorization, private reads without access keys, cross-account denial, old-link claim/revocation, and two-account inbox replies. Existing workflow and storage tests continue to run with isolated data. Browser inspection verified the revised customer landing and account-entry screen. Actual owner OAuth completion and mobile emulation have not been independently verified; the local preview does not supply a hosted signed-in owner identity, and the browser disallowed DevTools.


## November 14, 2026 — Account inquiries and quotes before chat

Existing Site only; no schema, fee, publication, audience, domain or production-record change. The account inbox now includes privately routed food-service inquiries and each provider's own availability/quote response before a chat message exists. The customer gets a separate thread per routed provider; providers cannot see competing quotes or conversations. Inbox summaries use an explicit field allowlist and do not return intake email, telephone, address or private keys. Held and cancelled requests do not produce active account threads; stored records are retained.

Homepage Messages links now go directly to `/account?section=messages`; the sign-in link retains the supported account section. Quote cards show actual scope/total and explain that a quote is not a paid reservation. The existing provider dashboard remains the quote-management destination. Non-finite quote totals are rejected. Ordinary acknowledgment of a number remains allowed by existing submission safeguards. Paid-call, lead-fee and new-listing publication policies are unchanged.

Verification: account handler tests prove inquiry/quote visibility before any chat; unrelated and competitor denial; two-provider response separation; no contact fields in inquiry summaries; held/cancelled thread suppression; invalid infinite quote rejection; normal contact acknowledgment without account restriction. Existing customer/provider, submission safety, intake agent, exchange, market and files tests passed, plus entry-route/quote rendering and TypeScript checks.

Browser: the managed local preview was given its existing migrations in an empty local D1 database. Clearly labeled LOCAL QA fixtures created a provider inquiry and quote against the preview member. Messages displayed the quote before the first message; the member sent one local-only acknowledgment and it survived page reload. The local D1 row was confirmed. A source-rendered 390px quote panel was visually inspected. These are local checks, not production multi-account acceptance or full mobile-device testing. The temporary public QA HTML was removed before packaging.

Remaining acceptance: separately authorized production customer/provider sessions must complete the hosted inquiry/quote/reply journey. No real participant was contacted or charged in this pass. Talent/profile integration, paid publication and other product finishing jobs keep their own requirements.


## November 14, 2026 — Restore the category-first homepage grid

Gregg rejected the repetitive homepage categories and requested his original grid. Recovered reference: SoulfireSystems/Takeachefhome, v1-marketplace-engine, app/page.tsx, whose original six-category array is Private Chef, Catering, Meal Prep, Food Trucks, Experiences and Cooking Classes. This is a structural recovery within the existing Sites app, not a wholesale branch merge or a new site.

The homepage now has one category board: the original six, followed by distinct Jobs & Shifts, outsourced Prep Your Shift, Kitchens & Storage, and Chef Gear & Shop cards. Existing original-domain Kitchens/Shop information pages are marked Coming Soon; no stock, space availability or transactions are implied. Experiences uses the existing private chef inquiry entrance, not ticket checkout.

Removed the sequential Food Services/specialty grid, separate prep promotion, separate crew promotion, separate Classes grid, repeated provider/empty-market signup pitch, repeated Get Started sidebar and repeated footer-style signup panel. All 84 services remain in the existing directory and service pages. One Messages entrance retains version 24's account inbox destination. State/city filters and eight destination routes are preserved.

Layout invariant: keep the category board as the homepage centerpiece; each department is listed once. Do not add another home section enumerating the same departments, duplicate the first service links in dropdowns below them, or turn the directory into sequential marketing panels. Keep detailed specialties inside their directory/category views. The mobile search opens on request so the category grid is immediately visible.

Checks: TypeScript; entry, specialty, class, 200-city and eight-destination route renders; uniqueness of the ten category titles/destinations; directory completeness; no placeholder links; preserved account-handler tests. Local browser review: desktop grid, actual homepage in 390/320 px frames, no horizontal overflow at 320 px, search expand/collapse preserving Coffee + NC/Raleigh, and correct provider-search destination. Kitchens and Chef Gear links were clicked to their actual original-domain Coming Soon pages. Experiences opened existing intake. Temporary responsive QA HTML was removed before packaging. No source, identity, fees, records or messages were changed outside the homepage/presentation scope.
