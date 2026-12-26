# Private payment and email connection setup

November 15, 2026. Existing Site and owner account only. Open `/account?section=connections` from My Account → Payments + email.

## What this release implements

Authorized admins can save a dedicated Square merchant configuration or Zoho mailbox configuration and run an authenticated, read-only provider check. Anonymous visitors and ordinary members cannot read or write the configuration. Same-origin writes and shared per-account operation limits are enforced. Replacing a configuration invalidates its previous check; a stale in-flight check cannot verify newer credentials.

Credentials are sealed with AES-256-GCM and a fresh 12-byte IV, bound to this Site and provider. The encryption key lives only in the secret runtime variable `TACH_CONNECTIONS_KEY` (64 hexadecimal characters). It is never committed, returned by a status API, or stored alongside the encrypted configuration. Preserve this key across deployments; replacing it requires a deliberate credential migration. Status responses contain no credentials, ciphertext, sender email, raw provider error body or access token.

## Square

The owner supplies a dedicated app's access token, location ID, merchant ID, webhook signing key, and sandbox/production selection. Start with the Sandbox choice. Verification retrieves only the selected location and confirms its active status and merchant. It creates no payment link, charge, refund, subscription or payout.

The exact subscription URL is `https://prep-your-shift.ggg398.chatgpt.site/api/square/webhook`. Subscribe to `payment.created` and `payment.updated` in the matching app environment. The server validates HMAC-SHA-256 over the configured notification URL plus the unmodified body, with a 64 KiB streaming limit. It accepts only supported payment events for the saved merchant/location and a currently verified configuration. Event IDs prevent duplicate records. Records contain a small payment-event projection; raw events and card/customer details are not stored. Configuration changes during ingestion cannot create a receipt under a new configuration.

A signed receipt is evidence, not an entitlement. This release does not match receipts to a payer/request, approve paid publication, release follow-up credits, confirm a booking, mark a legacy invoice paid, collect platform fees or move provider funds. Approved product-specific checkout and payment-to-entitlement tests remain necessary before enabling paid access.

## Zoho

The owner supplies a Mail OAuth client ID, client secret, refresh token, mailbox account ID, sender address and US/EU region. Verification refreshes an access token against the fixed regional Zoho Accounts host, reads the account list and confirms the selected mailbox owns the sender address. The verification token needs `ZohoMail.accounts.READ`. Automatic sending would additionally require the appropriate Mail message-create grant and a tested, consent-aware delivery workflow.

This release performs no message send, address verification email, inbox import or background notification. An account check does not prove deliverability. The page explicitly reports that automatic email delivery remains disabled. The existing in-app inbox continues to carry communications.

## Evidence and remaining acceptance

`node tests/connections.mjs` uses a temporary SQLite database and mocked network responses. It checks admin/origin denial, encryption and provider binding, tamper rejection, non-return of secrets, fixed external hosts, read-only account checks, wrong merchant/sender rejection, stale check behavior, signed receipt validation, duplicate suppression and absence of entitlement changes. Existing account, intake agent, rendering and route checks passed after this change. Browser preview verified that an ordinary signed-in member sees “This section is private” and has no Payments + email navigation. The owner's live connection form and real merchant/mailbox checks require the owner's credentials and have not been verified.

The existing hourly intake automation remains disabled; this release does not pause unrelated tasks or change its schedule. Large-traffic capacity remains unmeasured. No original-domain deployment, DNS, fee policy, existing record, member role or shared identity was changed.

Official API references: https://developer.squareup.com/docs/webhooks/step3validate ; https://developer.squareup.com/reference/square/locations-api/retrieve-location ; https://www.zoho.com/mail/help/api/using-oauth-2.html ; https://www.zoho.com/mail/help/api/get-all-users-accounts.html
