# TakeAChefHome marketplace releases

The homepage and Talent Network run on the main domain. Each category lives in its own editable Site. The public version is a static release checked into GitHub. A private edit cannot go straight to customers. An outage at a private editing address does not remove the public copy.

## Change a single category

1. Edit only the appropriate file in `marketplace/departments/`. The navigation names and brief card descriptions come from `marketplace/index.json`. Keep the slug stable so customer bookmarks still work.
2. Run `node marketplace/render.mjs catering` with the appropriate slug. Inspect the one generated file under `public/exchange/`. The build reads no other department’s content file. For a private Site use `TACH_BRAND_DIR=/path/to/approved/brand node marketplace/render.mjs catering /path/to/that/site/dist` with the approved wordmark and house assets. The public release uses the existing `/brand/` proxy and native account/intake routes. Keep the Site's existing project identity and owner-only audience.
3. Check `node --test tests/category-guides.test.cjs tests/category-reconnect.test.cjs` and `npm run build` on a preview branch. Verify each new destination with real browser navigation. Submit a request only in an authorized test environment. Do not commit build caches.
4. Release the branch after review. To roll back one department, restore that department's source and static HTML from its prior release, then redeploy. A failed Vercel build leaves the prior deployment in place. Private Site edits made by hand should be brought back to the department source before the next build.

## Who handles each step

| Path | Purpose |
| --- | --- |
| `/` and `/exchange/<slug>/index.html` | Homepage, clickable features, category planners, work choices and offline checklists |
| `/talent`, `/talent/passport`, `/talent/home`, `/talent/board` | Original Talent Network and private Opportunity Board |
| `/talent?view=search`, `/talent?view=post` | Separate shift search and operator posting |
| `/start`, `/my-request`, `/messages`, `/account` | Private requests and account-managed replies |
| `/prep-your-shift/order`, `/prep-your-shift/partner` | Outsourced preparation to specifications |
| `/account?section=marketplace` | Authorized listing and report review |

The named service paths in `next.config.js` reuse the existing marketplace runtime and records. Its scripts have their own URL prefix. The original Talent APIs and the homepage stay local. The public site has a shared deployment and service backend. Category editing is isolated. An outage in accounts or intake can still affect multiple categories.

## Release checks

- The domain must serve both the public page and the actual form, keep the visitor on the marketplace domain and load the service styles and scripts.
- Test the browser signup, confirmation, password reset, session, linked Passport and sign-out with controlled identities. A user must prove ownership and approve a Passport link. Never infer consent from a matching email. Test with exact production callback URLs and keep preview domains outside the production write allowlist.
- Check published inventory by category and city. A private profile, prep application, or saved listing should never be counted as available supply. Require provider consent before review and publication.
- Follow one approved provider and one separate customer through request, quote, reply, selection and cancellation. Use a different account to confirm private records remain private.
- Test employer and worker paths independently from outsourced prep. Verify shift closing and applicant notifications.
- Keep the shop and space reservations closed while supply is unavailable. Price buttons, funded calls and payouts require their own payment, delivery, refund and reconciliation checks.

