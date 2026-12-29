# Marketplace consolidation — 2026-12-29

Authoritative code: SoulfireSystems/Takeachefhome, main; Vercel production www.takeachefhome.com. Existing Supabase Auth users and Talent profiles remain unchanged. No new site, account, processor, or paid service.

This release ports the recovered native Supabase authentication flow (sign-in, signup, forgot/reset, callback, logout, refresh) from the legacy Cloudflare app to the root Next.js app. It uses the same cookie options and existing atomic account rate limit procedure; production login is limited per trusted Vercel edge IP. The default /account landing page reads the verified Auth identity and linked Talent Passport directly; owner-only links use verified app_metadata. Native request workspace and Talent Admin are directly reachable. Existing legacy account section URLs and API routes remain available during D1 data reconciliation; this release does not pretend the archived D1 data has already migrated. No payment gate change.

Next cutover: reconcile D1 tables, historical account identities/lead ownership, threads, reports, payments, and file objects with existing Supabase tables and IDs; preserve historical records and validate role/ownership, then remove each legacy rewrite after acceptance. Do not delete or turn off the old source until migration is verified. Revert this PR if the existing login/session flow regresses.
