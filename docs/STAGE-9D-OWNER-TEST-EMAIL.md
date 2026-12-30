# Stage 9D — owner-only email preparation (20 December 2026)

This review-only change preserves the public deployment. It is not a launch or a live database integration.

## Email
The new `backend/resend.ts` server-only transport targets Resend's HTTPS email endpoint. It is disabled by default. It permits only fixed test events, a single configured owner test recipient, a fixed sender and test-prefixed content; it does not accept customer addresses, confidential data or HTML. A stable event/reference idempotency key supports safe provider retries within Resend's documented retention window. It is not a durable outbox and is not wired to public routes.

After an isolated protected backend is deployed, the owner can configure:
- `RESEND_API_KEY`: sending-only key restricted to houseofserendip.com, in the protected app's Hostinger environment variables.
- `HOS_EMAIL_TEST_RECIPIENT`: owner-controlled test mailbox.
- `HOS_EMAIL_MODE`: leave unset until the approved test is ready; then `owner-test`.

Never commit or paste the key in chat. Confirm sender domain verification and available free email quota first. The transport has not made a live email request. The owner must explicitly check receipt before enabling any future real transactional emails.

## Hosted database
Read-only hPanel inspection confirmed active PocketBase (0.98 MB); only the default empty users collection was observed. PocketBase settings show batch API and rate limiting enabled. Backup UI exists but shows no backups. Protected staging and provider support for custom transactional hooks, migrations, isolated recovery and security maintenance remain unverified. A read-only question was submitted to the Hostinger account assistant; no completed decision was obtained.

No database collections, records, settings, migrations, payment accounts, DNS or production deployment changed. PocketBase remains a protected-test candidate, not a production-critical approval. The normal store, supplier/admin UI and financial demo are not yet connected to durable live records. Prior Stage 9C schema proposal remains locked against direct writes.

## Acceptance gate
Before live owner testing: confirm a free isolated environment, back up and restore it, validate the proposed schema and roles on the real database, implement and test transactional writes and durable media, protect the admin and supplier routes, exercise reload persistence and two-supplier isolation, verify stock concurrency and reconciliation, then exercise the full supplier → approval → publish → ordering → dispatch → statement journey. No real payments. No public or commercial launch pending separate acceptance.
