# TakeAChefHome — The Culinary Exchange

Transformation of the existing Prep Your Shift working project. The project ID, Sites identity, original CSS, labor database tables, forms, boards, filtering, applications, crew selection, moderation and workflows are retained. No existing production data is removed. No new public deployment is authorized by this change.

## Product lanes
- **Food Service:** `/providers`, `/private-chefs`, `/catering`, `/brunch`, `/weddings`, `/corporate`, `/meal-prep`, `/service/[service]`, `/city/[city]`.
- **Customers:** `/request`, `/post-a-need`, `/customer-dashboard`, `/account`.
- **Providers:** `/list-services`, `/providers/[id]`, `/provider-dashboard`.
- **Talent / Find Crew:** `/talent`, `/jobs`, `/find-crew`. This is the original labor marketplace, rebranded and preserved. Its original shifts, roles, tasks, passports, applications and crew records remain in their original tables. Its API remains `/api/market`.
- **Prep as a service:** `/prep-your-shift`, `/prep-your-shift/capacity`, `/prep-your-shift/order`, `/prep-your-shift/partner`, `/prep-your-shift/orders`, `/prep-your-shift/specs`, `/prep-your-shift/desk`.
- **Unified admin:** `/admin`; protected by the existing server-side admin allowlist. Talent moderation remains available inside its existing admin environment.

## Working additions
- Service category grid and real category search doorways; service/location/guest/budget/cuisine filters. Date travels with requests; self-reported availability is not a live calendar.
- Provider onboarding, private review, published profiles, actual record-based identity numbers, galleries, service areas, menus, pricing, travel, credentials and written availability. Publication does not confer verification.
- Customer requests, moderation, explicit category/market recipient routing, availability responses, quotes, customer-selected booking record, completion, activity-linked reviews and messages.
- Prep orders with line items, quantities, units, cut/portion specifications, recipes, packaging, labels, ingredient ownership, allergens, deadlines, fulfillment, uploads, quotes, acceptance, production, ready and receipt confirmation.
- Saved specs/SOP templates and repeat orders with new deadline required.
- Shared Sites identity with role-aware modes; customer and provider interfaces remain separate.
- R2 file storage binding; owner/participant access for specs/SOPs, published-provider access for gallery images. JPG/PNG/WebP/PDF/TXT/CSV up to 8 MB; gallery accepts images only.
- Append-only schema migration adds ecosystem tables without replacing labor tables. Books confirmed inside customer_requests; services/service areas/menus are typed provider payloads. Later normalization can extend this without creating new identities.

## Inactive and future
Payment checkout, payroll, marketplace fees, SMS/email/push, background checks, identity/insurance/facility verification, live availability calendars, GPS/radius matching and Cold Grid supply are not activated. No fabricated providers, reviews, activity, stats or coverage are seeded. Queries are bounded; server-side pagination and indexed search are needed before very large commercial scale.

## Review without publishing
`node scripts/make-preview.mjs` bundles the actual Exchange and Talent components with a device-local preview gateway. The preview starts empty, creates no real account, sends no live requests and does not grant fake admin permissions. User-entered preview records stay in browser storage. Production API handlers and D1/R2 migrations are packaged separately in the saved, undeployed Site version. This avoids changing the current public Site merely to show the transformed UI.

## Verification
- `node tests/market.mjs`: preserved labor lifecycle, ownership, capacity, privacy, review and cancellation.
- `node tests/exchange.mjs`: provider review, request matching, private contacts, selected-provider authorization, messages, completed-activity reviews, outsourced prep lifecycle, quotes and specs.
- `node tests/files.mjs`: file types and private/public access gates.
- `node scripts/make-preview.mjs` then `node tests/routes.mjs`: 32 rendered routes and separation checks.
- `node node_modules/typescript/bin/tsc --noEmit` and the Sites build helper.

All test data is in-memory. No production accounts or listings are created by tests. Automated browser QA is unavailable in this environment; visual, mobile and hosted end-to-end interaction checks remain for review.

## Outcome-led homepage revision
The primary entry now uses an asymmetric action board with separate food-service, outsourced-prep, Talent and learning pathways. The original complete category directory remains at `/directory`. Browse families expose a limited set of links at a time. A short food-service planner carries service, destination, date, guests and budget into the original private request flow. No API/data-model changes, new supply claims or public deployment accompany this visual revision.

## Directory home preview - November 2, 2026

The supplied F1 city-directory reference is adapted in `app/directory-home.tsx`.
The homepage reuses the existing provider results, self-service customer intake,
provider enrollment, Prep Your Shift orders, Talent/Worker Passport, dashboards,
state/city directory and international routes. The previous homepage component
is retained in `app/exchange-home.tsx` as source, without changing its subproducts.
Search supports provider name/specialty keywords and the existing geographic
and category filters. Each service group has its own short selector.

No Dallas default, placeholder links, sample providers, curated endorsements,
new payment flow, duplicate database or replacement project was introduced.
This change is saved for review, without publishing. Route/render, type,
keyword-matching and customer/provider persistence/permission checks passed.
Browser QA remains unverified because the managed preview URL refused the
browser connection. The isolated conversation preview intercepts network calls
with its browser-local gateway; it cannot send requests to actual providers.
