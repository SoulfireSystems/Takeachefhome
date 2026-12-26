# TakeaChefHome accounts and original Talent Passports

November 16, 2026. Explicit owner direction: public customers, providers and talent must not need a ChatGPT login. This supersedes earlier public Sign in with ChatGPT instructions. Public browsing stays open.

## Identity

The existing Supabase project provides native email/password accounts. Its public URL and publishable key are runtime secrets named `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. No Supabase service-role key is supplied to this Site. The server authorizes only the verified result of `auth.getUser()`, with a confirmed email. Editable metadata controls the display name only. Native user IDs are namespaced `account:`. Old identities and records are preserved; email equality cannot transfer an existing profile, request or conversation. Existing admin email allowlists apply only after Supabase verifies the email. Private owner MCP tools retain their independent platform authentication.

The official Supabase SSR client handles PKCE and session-cookie serialization. Cookies are HttpOnly, Secure and SameSite=Lax. Tokens are never returned to the browser JavaScript or stored in localStorage. `/api/auth` handles same-origin sign-in, signup, refresh, recovery and password updates. Credential actions use bounded bodies and existing per-edge rate limits; passwords are excluded from the safeguards ledger. `/auth/callback` exchanges a one-use code, clears the saved relative destination and redirects without the code. Auth responses and pages are private/no-store and no-referrer. Native account forms live at `/sign-in`, `/join`, `/forgot-password` and `/reset-password`.

Before release, verify email confirmation remains enabled, the exact callback `https://prep-your-shift.ggg398.chatgpt.site/auth/callback` is in Supabase's redirect allowlist, and a production-capable sender is configured. Check signup confirmation and password recovery through the actual mailbox; a read-only mailbox check does not prove delivery. Do not disable confirmation to bypass missing mail setup. Do not generate an owner's password or mark an account confirmed as a test. PKCE email links must open in the browser that initiated the request.

## Original Passport connection

The original Next.js app keeps `public.talent_profiles` and its existing signed `tch_talent_session` cookie. A new additive D1 migration stores explicit ownership mappings, short link attempts and hashed one-use login tickets. It does not copy uploads or contact details or change publication/approval.

From My Account → My profiles, an authenticated native account starts a ten-minute challenge. The original app requires its existing signed Talent session, shows the destination account and asks for consent. The user returns to My Account and confirms the displayed Passport. Unique constraints prevent two native accounts claiming one original Passport. Email matching is never proof. An existing Passport whose original device/session is lost needs a separate verified recovery process; creating a duplicate is not recovery.

To reopen a connected Passport, the Site issues a 90-second ticket whose digest is stored server-side. A top-level POST carries the ticket to the original app. An authenticated server-to-server redemption consumes it atomically and issues the existing Talent cookie for 15 minutes. No ticket appears in a query string. Shared `TACH_PASSPORT_BRIDGE_SECRET` (64 hex characters) signs bounded fixed-host requests, binding method, path, body digest, timestamp and nonce. Signing and verification are restricted to the two existing applications. Do not publish this key, rotate it independently, or accept a client-supplied profile ID as ownership.

Global sign-out clears the original Talent cookie and then the native local session. Unlinked accounts work independently. Linking is hidden behind a signed backchannel health check until both deployed applications have the matching secret and protocol.

The main Next.js homepage temporarily redirects to the approved existing Sites marketplace. `/account` and `/messages` aliases point to its account pages. This redirect changes the address bar to the Sites host; it is not a custom-domain proxy or DNS migration. Only approved UTM fields survive the root redirect. Original Talent and API routes remain available.

## Verification and boundaries

Run `node tests/native-account.mjs` for verified identity, metadata-role rejection, secure cookies, redirect restrictions, same-origin/body/password checks, PKCE recovery and safe output. Run `node tests/passport-link.mjs <original-checkout>` for complete two-application ownership proof, explicit confirmation, isolation, ticket hashing/expiry/replay and short-cookie behavior. Other existing permission, inbox, upload, provider and intake tests must still pass. Fixtures do not constitute a live email or real-user login test.

No migration of existing identities, payment collection, paid entitlements, provider payouts, public credential approval, outbound marketing mail or scheduling changes are included.

## November 19 original-domain integration

See docs/domain-marketplace-connection.md. Exact rewrites are prepared to serve this runtime under the existing TakeaChefHome.com domain. Relative auth callbacks/sign-out responses and exact first-party write origins preserve the address and PKCE cookie path. The earlier root redirect proposal above is superseded by the domain integration; it must not be promoted unchanged. Native mail/callback acceptance is still a release gate.
