# TakeaChefHome.com — one repository, one production domain
December 26, 2026.

**Canonical repository:** SoulfireSystems/Takeachefhome. **Public domain:** www.takeachefhome.com. No independent ChatGPT Sites are production destinations going forward. Prototypes are inputs to this repository, not alternate release targets.

- app/page.tsx is the native front door, based on the approved blue/cream/gold category grid.
- app/talent/join/page.tsx is the short free registration form, reusing the established Supabase talent_profiles table and private session API. app/talent/passport retains the detailed original registration. Existing Talent records are not migrated or recreated.
- marketplace/departments, marketplace/render.mjs and public/exchange contain the existing thirteen department sources and generated public pages.
- marketplace/recovered-exchange-v46 holds recovered source from approved marketplace site revision a5a313f077458825015e2b3a6d1290c535318a2a. Operational hosting metadata and compiler cache were omitted. It is source/reference, not built by the root Next.js application; do not deploy it as a separate site.
- Remaining old marketplace API and page rewrites in next.config.js are temporary migration dependencies. Port their D1-backed data and account/payment constraints to the authoritative production stack before removing them; do not drop existing records. Do not advertise quote checkout or provider quote delivery as operational until independently verified.
- Talent signup and quote submissions must be free for providers. Customers alone pay applicable approved charges. No charges are activated by this change.
- Private data, database exports, credentials and session secrets do not go in GitHub.
- Acceptance: confirm native root, registration persistence, returning user, admin review, two independently authenticated customer/provider accounts, actual request delivery/response, customer-only payment sandbox, and policy links before inviting real users. Local source tests are not transactional proof.
