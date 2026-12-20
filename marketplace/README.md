# TakeAChefHome — 13 department sites
The existing marketplace front door stays unchanged. Each department has independent source content, three public pages and its own copy of the stylesheet and application script. All generated pages are committed in GitHub, served on the TakeAChefHome domain by Vercel. The main marketplace and Talent retain their current route ownership. No new account system or database is introduced.

## Build and maintain
- `marketplace/index.json`: stable catalog and launch flags.
- `marketplace/departments/<slug>.json`: existing department services, guide information and real marketplace destinations.
- `marketplace/experience-content.json`: departmental landing copy, planner, notes and FAQ.
- `marketplace/brand/`: approved public visual identity assets; no credentials.
- `node marketplace/render.mjs`: regenerate all 13 departments (39 pages). Run `node marketplace/render.mjs catering` to rebuild only one department.
- `node marketplace/render.mjs catering /tmp/catering-site`: standalone export for the existing editable Site, with logo files copied and native destinations pointing to the official domain. Do not change private editor audience settings.
- `node --test tests/category-guides.test.cjs tests/category-reconnect.test.cjs`: verify all pages, calculator arithmetic, native routes and single-department isolation.
- Preview the GitHub branch via Vercel, inspect each page, then merge. Revert one department's source and generated files to rollback that department. The main site and shared backend are still dependencies, so independent file editing is not independent hosting.

## Department routes
| Department | Public overview | Native workflow |
| --- | --- | --- |
| Private Chefs | /exchange/private-chefs/index.html | Quick inquiry / private chef directory |
| Catering | /exchange/catering/index.html | Quick inquiry / caterer directory |
| Meal Prep | /exchange/meal-prep/index.html | Quick inquiry / meal prep directory |
| Food Trucks | /exchange/food-trucks/index.html | Quick inquiry |
| Experiences | /exchange/experiences/index.html | Quick inquiry |
| Cooking Classes | /exchange/classes/index.html | Quick inquiry / instructors |
| Jobs & Shifts | /exchange/jobs/index.html | Talent Network and Passport |
| Prep Your Shift | /exchange/prep-your-shift/index.html | Prep orders, partners and capacity |
| Kitchens & Storage | /exchange/kitchens/index.html | Checklist; reservations closed |
| Chef Gear & Shop | /exchange/shop/index.html | Gear planner; checkout closed |
| Plan Your Service | /exchange/start/index.html | Quick inquiry / full request form |
| Find Crew | /exchange/find-crew/index.html | Employer posting and applicant selection |
| Provider Listings | /exchange/list-services/index.html | Native profile and account |

Every overview also has planner.html and guide.html in its own directory. The planner builds a local text brief; no order, quote or payment is created. Food-service quick forms use the existing /api/quick-inquiry endpoint; it must be published with the common runtime patch before release. Inquiries are saved with explicit consent and a secret private receipt; they are not sent automatically to suppliers, nor do they confirm a booking. The source for the runtime modification and isolated QA test is in runtime-patches/. The runtime itself is hosted separately. Never commit customer records, tokens or environment credentials.

## Operational checks remaining
Test a controlled real visitor's request, receipt, customer account, provider replies, Talent Passport and admin queue in the deployed environment. Verify email delivery, actual supply and availability. Payments, reservations, paid calls, refunds and settlement require separate end-to-end verification before activation.

## Dynamic department release
Each public overview now has a purpose-built discovery search or guided route selector, each planner has a service-format selector plus a downloadable brief, and each guide has service-specific decision support and FAQ search. Nine department directories use `/api/department-discovery?department=<slug>`, a read-only Next.js route that fetches only anonymous data from the existing marketplace runtime. The allowlisted projection in `marketplace/discovery.cjs` excludes private account identifiers, email/address/contact fields, raw photos/URLs, unpublished profiles and filled/closed/past shifts. No new database, mock inventory or change to publication gates. Prep and staffing remain separate workflows; the itemized planners total wages, amounts by unit, or procurement estimates as applicable. Kitchens and Shop remain planning-only. Source: `dynamic-content.json`, `department.js`, `discovery.cjs`, existing renderer and planner. Run `node --test tests/category-guides.test.cjs tests/category-reconnect.test.cjs tests/department-dynamic.test.cjs` before previewing. The read-only feed can show zero records; this is not proof that private drafts or separately stored profiles do not exist.
