# Canonical Square payment notifications

- Square notification URL: `https://www.takeachefhome.com/api/square/webhook` (exact URL; apex redirects to www).
- Owner-only settings: `/admin/payments` redirects to the existing `/account?section=connections`.
- The rewrite retains the existing runtime and its persistent database. The runtime verifies Square HMAC with the canonical URL plus the raw request body. Encryption context remains unchanged to preserve existing encrypted records.
- Runtime source patch: `runtime-patches/canonical-square-webhook.patch` relative to Sites source at `fd5c315184c01d10db0e757e05bf394cf17c74c9`.
- Subscribe to `payment.created` and `payment.updated`, use Sandbox first, and save token and signature key only in owner-only connection settings. No credentials belong in GitHub.
- The GET endpoint exposes only reachability. A POST requires an authenticated Square signature and a verified merchant/location. Successful webhook receipts remain evidence only; checkout and payouts are not activated by this release.
- Fixture checks: `node tests/connections.mjs`; TypeScript `tsc --noEmit`. Actual Square account verification remains required.
