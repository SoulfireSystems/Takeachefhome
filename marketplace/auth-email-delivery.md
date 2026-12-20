# Public authentication mail

2026-12-20: Supabase Auth logs confirmed four HTTP 429 `over_email_send_rate_limit` responses from signup and recovery. The public form had converted the provider response into a generic error. The runtime patch preserves email verification and native sessions; it maps email rate limits to 429 with useful customer-facing feedback and never echoes provider secrets. Existing accounts, owner permissions and payment settings are untouched.

Runtime source base: `ef1044ef4aa905fc861eebe4baba4e22783d0053`; updated runtime `e55dca091f39989a8a8ff1b170b514b5f028a5f0`.

Test: `node tests/native-account.mjs` plus TypeScript build. Fixtures cover both signup and recovery error handling. No live account or email sent in tests.

**Release blocker:** configure a production SMTP sender through Supabase Authentication settings (see https://supabase.com/docs/guides/auth/auth-smtp). Preserve email confirmation. Check site URL and allowed redirect `https://www.takeachefhome.com/auth/callback`. Securely configure provider settings and a permitted verified From address, then set a suitable rate limit and run real signup, confirmation, login and reset smoke tests with a controlled mailbox. Do not store credentials in GitHub or circumvent email verification. SMTP is not activated by the source patch.
