# House of Serendip — development status

_Single status document. Updated 20 December 2026._

## Branches

| Branch | Purpose |
|---|---|
| `development/phase-1` | Auto-deploys to houseofserendip.com (live, demo storefront). Do not push unfinished work here. |
| `integration/live-platform` | Active development: real database, logins, admin-managed content. Deploy to private staging only. |
| `review/*` | Codex history, now merged into `integration/live-platform`. Kept, not deleted. |

## Working now (on `integration/live-platform`)

- Codex's backend (Stages 9B–9E) and PR #3 (performance/SEO) merged in.
- Hostinger MySQL/MariaDB connection (server-only, pool of 3, parameterised queries, transactions).
- `/setup` page: checks configuration, installs migrations 001–006 (90 tables) into an empty database, creates the first owner with authenticator-app two-step sign-in. Refuses any database that already contains other tables.
- Real staff sign-in at `/admin`: scrypt passwords, hashed sessions (30 min idle, 8 h maximum), two-step codes for staff roles, lockout after repeated failures, audit log.
- Website content management: every Homepage and Our Story text block can be drafted, published and unpublished from Super Admin → Website content, with version checks and history. Published text appears on the public site within ~15 seconds. If the database is unavailable the site falls back to the built-in text.
- Staging password gate now switches on only when `HOS_STAGING=1` and reads the public host forwarded by Hostinger's proxy (likely cause of the earlier "not configured" message).
- With no database configured, the site behaves exactly as the live site does today.

Tests: 117/117 app tests, 29/29 backend tests, type check and production build pass. Browser bundle checked for database code and secrets: none.

## Products & collections (verified on staging 20 Dec 2026)

- Super Admin → Products & collections: import the showcase once, then create and edit products (title, summary, description, materials, dimensions, colours, collection, supplier, featured, one-of-a-kind).
- Retail and wholesale prices: each change retires the previous price and keeps it in history.
- Photos stored in the database (JPEG/PNG/WebP checked by content, under 4 MB), served at `/media/<id>`, so they survive redeploys and are included in database backups.
- Publish, unpublish and archive. Publishing requires an approved supplier, a retail price and a photo. Collections can be edited and their status changed.
- The storefront (homepage, shop, collections, product pages, makers) reads the published catalogue from the database. The 17 imported items stay labelled as showcase examples.
- Super Admin → System (owner): install database updates with one click (forward-only; never deletes data).
- Verified: migration 007 installed on Hostinger MariaDB, showcase imported, price change visible on the public product page, then reverted.

## Suppliers and supplier portal (built 20 Dec 2026; staging check pending)

- `/artisan` is the real supplier portal whenever a database is attached (English, Sinhala, Tamil; wording flagged for native review). Without a database it still shows the original demonstration.
- Suppliers register and sign in (password, no authenticator needed), manage their profile, upload identity/business documents (stored privately, viewable only by staff), send their application, read and accept agreements, submit products with private photos, and see agreed prices, stock, sales, shipments, earnings, settlements, notifications and messages.
- Super Admin → Suppliers: review applications and documents; approve, request information, reject, suspend or reinstate (with reasons shown to the supplier); issue commercial agreements (House of Serendip accepts on issue, the supplier then accepts); approve product submissions at an agreed supplier price, ask for changes or reject; two-way messages.
- Approved products then get their selling price and are published under Products & collections. Only staff can approve suppliers, products and prices.
- Suspended suppliers' products disappear from the shop. A genuine supplier's brand appears on product pages only with their recorded consent.
- Isolation: every supplier query is limited to the signed-in supplier's own organisation; the supplier dashboard never reads selling prices, landed costs, expenses, margins, orders or customer records. Covered by `src/test/supplier-isolation.test.ts`.
- Needs migration 008 (Super Admin → System → Install database updates).

## Not yet connected (still sample data)

Imports, landed costing, pricing, warehouse, customers, orders, wholesale, finance and settlements, supplier portal, customer accounts and basket. These modules appear under “Business modules (being connected)” and save nothing.

Next in order: stock, imports and landed costs → orders, customers and wholesale → finance and settlements. Payments stay disabled.

## Environment variables (names only — values are entered in Hostinger, never in Git or chat)

| Name | What it is |
|---|---|
| `DATABASE_URL` | Added automatically by Hostinger when a MySQL database is connected to the app (preferred) |
| `HOS_DB_HOST`, `HOS_DB_PORT`, `HOS_DB_NAME`, `HOS_DB_USER`, `HOS_DB_PASSWORD` | Alternative to `DATABASE_URL` |
| `HOS_APP_SECRET` | Random letters and numbers, at least 20 characters. Encrypts two-step sign-in secrets. Never change it after setup. |
| `HOS_SETUP_CODE` | Random text, at least 16 characters. Only used on `/setup`. |
| `HOS_STAGING`, `HOS_STAGING_HOST`, `HOS_STAGING_PASSWORD` | Private staging only (`HOS_STAGING=1`). Never set on the live site. |
| `HOS_PUBLIC_DISCOVERY` | Live site only, when search indexing is approved. |

## Private staging (live and verified 20 Dec 2026)

- URL: https://moral-lemonchiffon-crow-01.hostingersite.com (password gate: username `owner`)
- Deploys automatically from GitHub on every push to `integration/live-platform` (now the repository's default branch; the live site stays on `development/phase-1`).
- Database: Hostinger MySQL `u712135987_hos_staging`, connected through `DATABASE_URL`. Migrations 001–006 installed; owner account with authenticator sign-in created.
- Verified on staging: sign-in with two-step code, draft → publish → public page → page reload → unpublish restores original text.
- Warning: uploading a zip or switching deploy source in hPanel wipes the app's environment variables. Use GitHub pushes only.

## Deploying to private staging (first-time steps)

1. hPanel → Databases → create a new, empty MySQL database and user for House of Serendip (not GNEI Kitchen's).
2. Connect it to the staging app (hPanel adds `DATABASE_URL`), then add `HOS_APP_SECRET`, `HOS_SETUP_CODE` and the staging variables.
3. Redeploy the staging app from `integration/live-platform`.
4. Open `https://<staging host>/setup`, install the tables, create the owner, then sign in at `/admin`.

## Rollback

The live site is untouched by this branch. On staging, redeploy the previous branch. Migrations are forward-only; to start staging again from scratch, delete and recreate the empty staging database (owner approval required).

## Known risks

- MariaDB 10.5 on Hostinger is past upstream support; one database user per database, so access rules are enforced in server code (owner-approved, Option A).
- `/admin` and `/artisan` on the live site still show the open demonstration until the integrated release is approved.
- Real-database verification (migrations on Hostinger MariaDB, sign-in, publishing) happens on private staging. It could not be run locally.
