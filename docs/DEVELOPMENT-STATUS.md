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
- Needs migrations 008 and 009 (Super Admin → System → Install database updates).

## Imports, landed costs and warehouse (built 21 Dec 2026; needs migration 009 on staging)

- Super Admin → **Imports & stock**. Shipments can be individual or consolidated, with several suppliers per shipment. Lines can only use supplier-approved products at their agreed supplier price.
- Exchange rates are kept as dated history (GBP per unit). Each cost uses the latest rate on or before the shipment date.
- Costs go into versioned estimate and actual records: freight, insurance, duty, import VAT, clearance, UK transport, handling, packaging and receiving. Each is shared across lines by quantity, weight or value (largest-remainder rounding, so pennies always add up). Recoverable VAT is excluded from landed cost. Approving a version locks it.
- The landed-cost table shows supplier cost, shared expenses and landed cost per unit, with a markup → price → margin calculator (markup = profit ÷ cost; margin = profit ÷ price).
- Receiving needs approved costs. It records received, damaged and missing quantities, blocks over-receiving, and creates one stock lot per line. Each lot has a barcode, an owner (consigned to supplier, or bought by House of Serendip), its unit cost and a discrepancy record.
- QC pass makes stock available. Fail, damaged, missing, withdrawn, found and stock-count actions all write movement records with a reason.
- Confidential: none of this is visible to suppliers or customers (server-checked, staff roles only).

## Customers, orders and wholesale (built 21 Dec 2026; needs migration 009)

- With a database attached, `/basket`, `/checkout` and `/account` become real. Without one they stay the demo.
- Retail customers register instantly. Trade customers apply and see wholesale prices only after approval (Super Admin → Orders & trade).
- The basket is kept on the device. Prices, stock and wholesale minimums are always re-checked on the server.
- Placing an order reserves actual stock, oldest first (FIFO), with row locks so two buyers cannot take the same item. The shop's "N in stock" updates automatically.
- **No online payment.** Orders are placed as "awaiting payment". Only the owner can mark an order paid ("payment received outside the platform").
- Order flow: paid → picking → packed → dispatched (with tracking) → delivered. Cancelling releases the stock.
- Dispatch turns reservations into sales, records the commercial snapshot, and creates supplier earnings for consigned stock.
- Returns either restock the item or mark it damaged, and reverse the supplier earning.
- Customers see their own order history, status, tracking and addresses.

## Finance and settlements (built 21 Dec 2026; owner and finance roles only)

- Super Admin → **Finance**, with a date range. It shows revenue after returns, cost of goods sold, gross profit and margin, business expenses, net profit, units sold, the value of owned stock at cost, and consigned units held. Every figure is read from actual records, never estimated.
- Supplier liabilities come from the earnings ledger. Monthly statements are prepared per supplier and currency, and can never include the same entry twice. They are approved (four-eyes is recorded when one person both prepares and approves), and the payment is recorded with a bank reference. No money is moved by the system.
- Suppliers see their own statements and notifications only.
- A reconciliation panel checks that lot quantities add up, reservations match, nothing is negative and dispatched orders are fully allocated.

## End-to-end test on staging (21 Dec 2026) — passed

The whole chain was checked with clearly labelled TEST data (shipment `gnei-01`, a TEST photo, tracking `TEST-TRACK-001`):

1. Supplier "Gnei" was approved and the agreement signed by both sides. Their product was approved at a £12.00 agreed price.
2. Shipment: 12 bowls, with £30 freight and LKR 4,300 clearance (converted to £10.00 at 430 LKR per £1). Landed cost £15.33 per bowl; costs approved.
3. Receiving: 11 received (1 damaged) and 1 missing. 10 passed QC and the shop showed "10 in stock".
4. Selling price set at £23 retail and £19 trade, then published.
5. A test customer ordered 2: £46.00, awaiting payment. The shop dropped to "8 available", the customer saw the order in My account, and the customer was refused access to Super Admin.
6. The order went paid (recorded) → picking → packed → dispatched.
7. Finance: revenue £46.00, cost of goods £30.66, gross profit £15.34 (33.35%), 8 consigned units held, £24.00 owed to Gnei. Reconciliation passed.
8. Gnei's December statement (£24.00) was prepared and approved. A duplicate statement was refused. No payment was recorded, because none was made.

Fixes made during the test:
- Exchange rates are now entered as "LKR per £1", with sanity limits.
- An empty or unreceived shipment can't be marked received.
- The approval screen shows the agreement currency.
- Real products no longer carry showcase labels.
- MariaDB reserved-word bug fixed.
- Supplier portal offers a sign-out when a staff account is signed in.

Test data left on staging: Gnei, product "Custom Coconut Shell Bowls" (TEST photo), shipment gnei-01, order 0d1bbaa3, December statement, and the owner's three sample expenses. Unpublish or archive before any real launch.

## Website content management (21 Dec 2026)

Super Admin → Website content now has seven sections:
- **Homepage:** text, buttons and two pictures.
- **Our story:** text and picture.
- **Wholesale & partnerships:** wholesale text, picture and trade terms, plus the partnerships text.
- **Help & contact:** questions and answers, plus email, phone, address and hours.
- **Footer & company details:** registered name, number and office.
- **Policies:** delivery, returns, privacy, terms and cookies.
- **Search engines & link previews:** titles and descriptions for each page, and a sharing picture.

How it behaves:
- Optional items stay hidden on the website until they are published.
- Pictures are uploaded straight from the editor.
- New public pages: `/contact` and `/policies/<name>`. Published policies appear in the footer automatically.
- With a database attached, `/wholesale` is the real trade page, linking to the trade account application.
- "Illustrative" wording now appears only beside showcase items.
- The header basket counts the real basket, and the old demo admin tab has been removed.

## Email, accounts and reservations (21 Dec 2026; needs database update 010)

**Email through Resend.**
- Sender and reply-to: info@houseofserendip.com. Hostinger keeps handling incoming mail.
- Sender names: Orders, Accounts, Security, Artisan Support and Notifications.
- Emails sent:
  - email confirmation on registration
  - password reset and password-changed notice
  - order confirmation, payment received, dispatch with tracking, cancelled and expired
  - trade account decision
  - supplier registration, application decision, product decision, and monthly statement (approved or paid)
  - staff notifications for new orders, supplier applications, product submissions and trade applications

**How sending behaves.**
- Nothing is sent until the owner ticks "Send emails through Resend" and `RESEND_API_KEY` is set in Hostinger.
- Until then, every email is recorded as "skipped".
- A failed email never undoes the order or approval that triggered it.
- Limits: 95 emails a day, and at most 5 of the same email to one address per hour.

**Super Admin → Email & settings** holds:
- the settings, plus a "Send a test email" button
- editable templates, with "Restore original"
- delivery history (latest 200)
- the hold period for unpaid orders

**Email confirmation.** Once sending is on, customers must confirm their email before ordering, and suppliers before sending their application. A reset link also confirms the address.

**Unpaid orders.**
- Unpaid orders are released after the hold period (default 72 hours). The stock returns, and the customer gets an email.
- The check runs every 10 minutes, and whenever staff open Orders.
- Paid orders never expire.

**Production catalogue.**
- With a database attached, the site never shows the demo catalogue.
- A new database shows the seven collections with "New pieces arriving soon".
- Super Admin → System → "Set up the seven collections" creates the structure, with no products.

**Business details now on the site.** House of Serendip, founder Thuan Musafer, Glasgow, Scotland, United Kingdom, info@houseofserendip.com. Company registration details remain pending.

## Several suppliers with the same product (21 Dec 2026)

Already supported by the existing design, confirmed by a targeted check (`src/test/multi-supplier.test.ts`, with three fictional suppliers Tim, Jenny and Tom, each selling a "Coconut Shell Bowl" at £12.99, £15.99 and £18.99).

What each supplier product gets:
- **Its own identity:** product ID, SKU (`SUP-…`) and page address (`/shop/coconut-shell-bowl-<id>`).
- **Its own records:**
  - supplier price agreement
  - landed cost
  - retail and wholesale prices
  - stock lots
  - sale allocations and earnings
  - settlement lines

How the rules are enforced:
- Every price, stock and status change is limited to one product, variant or lot.
- Super Admin approves, prices and publishes each product separately.
- Suspending a supplier hides only their products from the shop and blocks ordering them. Reinstating brings them back.
- The maker's brand shows only with their recorded consent.

Added in this change: shop and collection filters for **artisan** (consented brands only), **price** (under £20, £20 to £40, over £40) and **in stock only**, alongside collection, material, search and sorting.

## Sri Lanka operations and assisted artisan onboarding (21 Dec 2026; needs database update 011)

Built, typechecked, 157 automated tests passing (13 new). Not yet checked on staging.

- **Dashboard** `/operations` for two new roles: Sri Lanka Head of Operations and Sri Lanka Operations Officer. Both need an authenticator app (MFA). Available in English, Sinhala and Tamil. The UK owner can also open it for full oversight.
- **Team** (Super Admin → Team & Sri Lanka): the owner invites, suspends and reactivates staff, and changes their roles. Invitations are single-use 72-hour links: the person sets their own password and authenticator. Two delegation switches are off by default: supplier approval and local expense approval by the Head of Operations.
- **Audit log** (Super Admin → Audit log) covers sign-ins, team changes, identity reveals, private file views, Sri Lanka operations and partner payments.
- **Assisted registration** works without email. NIC (old or new format) and date of birth are cross-checked, NIC is normalised, and duplicates are refused across both formats.
- **Identity protection**: NIC, date of birth and address are encrypted (AES-256-GCM). Sign-in uses a keyed lookup (HMAC-SHA256), so the number is never stored in plain text. Ordinary screens show only the last three digits. Only the Head or the owner can reveal an NIC, and every reveal is audited. The NIC is never used as an ID, in URLs, notifications or statements.
- **Verification**, then informed consent, then a **single-use 48-hour activation code**. The artisan chooses their own password and gets 8 printable recovery codes. Passwords containing the NIC or date of birth are refused. Staff never see passwords.
- **Artisan sign-in** with "Email or NIC number" plus password. Customer and admin email sign-in is unchanged.
- **Recovery**: NIC + date of birth only starts it, with a generic answer. It completes in one of three ways: an email link (if a verified email exists), a printed recovery code, or assisted verification by a staff member plus approval by a *different* person (Head or owner). That approval gives a 24-hour single-use code. Every route signs out old sessions and is rate-limited.
- **Supplier applications, agreements and products on behalf of artisans**: weight, materials, dimensions, quantity, proposed price and photos. The UK still approves, prices and publishes. Supplier approval is refused until identity is verified.
- **Collection centres**: receive goods per artisan (expected, received, damaged, missing), inspect (passed/failed), print a goods received note in three languages, and print labels. Sri Lanka stock is kept separately and never appears as UK shop stock.
- **Monthly shipments** use the existing import module, with no second system. They record collection deadline, air or sea, planned dispatch, ETA, forwarder, cartons, weight, packing details, tracking and export documents (PDF/JPEG/PNG, private). Artisans are notified in-app and by email. Sri Lanka staff can dispatch; only the UK can mark a shipment arrived or received.
- **Local expenses** in LKR or GBP, converted at the rate in force on the date, with an optional receipt. A different person must approve each one. Approved expenses post once: to the shipment's landed costs if linked, otherwise to business expenses.
- **Partner remuneration** (owner only, Head can view): management fees, coordination fees and reimbursements are recorded, approved and marked paid with a bank reference. Nothing is calculated or paid automatically.
- **Artisan portal**: outstanding balance (earnings at agreed price minus recorded payments), goods received in Sri Lanka, and a printable statement in three languages (also printable by staff, audited). No retail prices, margins or other suppliers' data.

**Not built (proposal):** product videos. Storing video in the database would be too heavy for Hostinger. If needed later, short clips could go on an unlisted YouTube channel and be linked to the product (no cost).

**Owner action before genuine Sri Lanka onboarding:** add to the privacy notice a paragraph like the draft below. Have it reviewed, with Sinhala and Tamil versions checked by native speakers.

> *Draft:* "When our Sri Lanka operations team helps an artisan register, we record their name, NIC number, date of birth, contact details and address to confirm their identity and prevent duplicate accounts. The NIC number, date of birth and address are encrypted and are seen in full only by authorised senior staff when necessary; every such access is logged. We check identity documents in person and do not keep copies unless needed. Artisans set their own password; our staff never know it. Artisans may ask to see or correct their information at any time by contacting info@houseofserendip.com."

## Master architecture: permissions, workspaces, stock journey (21 Dec 2026; needs database update 012)

Built; 165 automated tests passing (8 new for permissions and receipt integrity); production build clean.

- **Configurable permissions** (`src/lib/permissions.ts`): 17 permissions and 11 job-title presets. The UK titles are UK Operations Manager, Warehouse, Fulfilment, Finance, Customer Service and Website Content Manager. The Sri Lanka titles are Partner & Head, Operations Officer, Artisan Coordinator, Quality Control and Logistics. One person can hold several titles. The owner can fine-tune the exact permissions for each person.
  - Every server function checks permissions on the server, not by role names.
  - The owner always has everything. Settings, the team, settlement payments and partner payments stay owner-only.
  - The Head of Operations can invite, suspend and adjust local officers only, and can never grant UK permissions or management permissions.
  - All staff use an authenticator app (MFA). New role `uk_staff` is for people who have only the permissions they were granted.
- **One workspace design** for Super Admin, Sri Lanka Operations and the artisan portal: a teal sidebar with the SH monogram, collapsible on desktop, a drawer on phones, figure cards, empty states and charts. The storefront header, basket and footer are hidden in these workspaces and on print views. After sign-in, each person goes to their own workspace.
- **Super Admin**:
  - Sections are grouped (Executive, Commercial, UK operations, Finance, Website, Administration), and each person sees only what their permissions allow.
  - **Business overview** shows catalogue, suppliers, UK operations, the Sri Lanka summary, a 6-month sales chart, settlements and partner remuneration.
  - **Sri Lanka oversight** shows the stock journey and partner remuneration management.
  - **Team & permissions** handles job titles and exact permissions per person.
- **Stock journey** (12 stages from the artisan to the customer). Each stage is read from the record that owns it (submission, collection line, import line, UK lot balance), so there is no second stock balance. Only "UK: available" is sellable.
- **Sri Lanka additions**:
  - Collection centres have a contact person, opening hours and instructions.
  - Monthly shipment cycles have a collection centre and instructions. Air cargo is the default.
  - Freight quotations can be uploaded as documents.
  - A goods receipt can never be recorded twice (one operation id per form).
  - Received goods can have a shelf/bin location and an optional photo or document.
  - Product submissions can record colour and lead time, and they record who submitted them.
  - "Approved performance incentive" is a new remuneration type, and the partner sees totals for recorded, approved and paid amounts.
  - The dashboard adds counts for planned shipments and shipments in transit, plus a help page.
- **Artisan workspace** (`/artisan`) has 11 sections: Overview, Profile, Products (with photos), Stock, Shipments, Sales, Earnings, Settlements, Agreements, Messages and Help.
  - The overview shows the public reference (HS-XXXXXXXX, never the NIC), verification, agreement status, product counts, stock in Sri Lanka, in transit and in the UK, units sold, outstanding earnings, approved settlements, payments received, a sales chart and recent notices. All of this is in English, Sinhala and Tamil.
  - Email-based artisans can add their NIC from their profile; NIC sign-in starts after operations verify their identity. NIC sign-in now always requires a verified identity.
- **New in-app notices**: goods received in Sri Lanka, shipment dispatched, goods arrived in the UK, and password changed.

**Staging check, 21 Dec 2026 (update 012 installed, all data labelled TEST):**

- Assisted registration without email: passed.
- The same NIC was refused when entered in the old format: passed.
- NIC shown masked: passed.
- Identity verified, consent recorded, activation code issued and application sent to the UK: passed.
- Collection centre created with contact, hours and instructions: passed.
- Shipment TEST-LK-2027-01 went through collection, inspection, allocation, dispatch, UK landed-cost approval, UK receipt and UK inspection: passed.
- The stock journey moved from 3 dispatched to 11 available with nothing double-counted, and UK availability did not change until the UK inspection: passed.
- Still to do by hand: TEST artisan activation and NIC sign-in. These need a password to be typed, which the owner does. These add to the existing notices for application, product, agreement, settlement, payment and message events.

## Launch controls and policies (21 Dec 2026)

- **Production:** launch controls deployed to houseofserendip.com on 21 Dec 2026 (`development/phase-1` at b68dbaf).
  - All six switches are off.
  - Checked on the live site: public pages return 200, the account page has no sign-up, and the artisan page shows "Supplier registration opens soon".
  - The server enforces closed services as well as the pages. Online payments cannot be switched on.
- **Policy drafts:** five drafts in the Claude Doc "House of Serendip business policies (draft for review)", updated with confirmed business and partner details.
  - Sinhala and Tamil artisan summaries are pending native-speaker review.
  - None is published.

## Partner settlement, delivery and documents (21 Dec 2026; production release)

- **Sri Lankan operations partner:** Lakshan Expo Ceylon International (Pvt) Ltd, PV00344273, Mount Lavinia.
  - Commercial cooperation agreement: **signed** (owner confirmation, 22 Dec 2026).
  - Separate statuses still open in the system:
    - signed copy not yet uploaded under Documents, so the partner record still shows "draft";
    - company not independently verified;
    - bank account not verified.
    Remittances stay blocked until the signed copy is uploaded and marked signed and the bank account is verified.
  - Company and bank account: not independently verified.
  - The owner records each check in Super Admin → Sri Lankan partner & documents. Changing the bank details clears the bank verification.
- **Monthly settlement through the partner:**
  1. Finance prepares one remittance per month: approved artisan settlements, approved partner fees and authorised local expenses (GBP).
  2. The Super Admin approves it.
  3. The owner records the transfer. This needs a signed agreement and a verified bank account, and the amount must equal the approved total exactly.
  4. Settlements then become "remitted", not paid.
  5. The partner (new permission `ops.payouts`) records each artisan payment in LKR with the rate, method, transaction reference and required evidence. It cannot exceed what is still owed.
  6. UK finance (a different person) confirms or rejects each payment. A settlement becomes "paid", and the artisan is told, only when confirmed payments cover it in full.
  7. The owner reconciles the remittance once every settlement in it is paid.
  - Artisans see "Being paid through our Sri Lanka partner" and their confirmed LKR payments on their portal and printed statement.
  - Direct payments cannot be recorded for a settlement that is in a remittance.
- **Checkout:**
  - Delivery charge bands (by total weight and longest item) are set in Super Admin → System. Each product now has a packed weight and size.
  - Basket and checkout show items, delivery and the total to pay.
  - No bands, or a piece without weight or size, means no online order.
  - The £150 trade minimum is checked on the server. Delivery and VAT are excluded until the owner changes the setting.
  - Delivery is to Great Britain only (BT, JE, GY and IM postcodes refused).
- **Documents:** private storage for partner agreements, artisan agreements and completed checklists.
  - Each opening is audited.
  - Uploading a Sri Lankan official document requires confirming the approved letterhead.
  - Only the Super Admin stores the partner agreement.
  - The agreement can be marked signed only against a stored signed copy.
- **Letterhead:** the approved corporate letterhead from the partner agreement, artisan agreement and operations checklist (`src/components/Letterhead.tsx`; logo and fonts in `public/letterhead/`, taken from the approved PDF).
  - It appears on the goods received note, the artisan statement and the remittance statement.
  - The header and the UK / Sri Lanka partner footer repeat on every printed page.
  - Do not restyle it.
- **Tests:** 183 pass, including 14 new ones for delivery, the trade minimum, remittances, payouts, documents and the partner agreement. The build passes.
- **Trade applications:** these now open independently. They need only the privacy notice and trading information plus their own switch. Trade ordering and every other service still need all five policies. The "Apply for a trade account" button opens the application form directly.
- **Production database:** a Hostinger manual backup was taken at 20:30 on 21 Dec 2026 and includes u712135987_hos_live. Update 013 was installed on production at about 21:05 from Super Admin → System, which now reports 13 updates installed and up to date. Checked afterwards:
  - all six launch switches are off;
  - the partner record shows Lakshan Expo Ceylon International (Pvt) Ltd with the agreement in draft and the company and bank not verified;
  - documents and remittances are empty;
  - reconciliation reports that all stock, reservations and sales agree;
  - no delivery bands are set yet.
- **Rollback:** restore the 20:30 backup, and redeploy commit 4ddd927 (code before these releases) or 1c42dd2.
- **Migration 013 check:** applied to a scratch MariaDB 10.11 after 001–012, with sample settlements and partner fees. Every existing value was unchanged. The update is additive: new tables, one status value added, the partner row inserted, nothing dropped or deleted.
- **Owner to do before ordering opens:** enter the delivery bands and each product's packed weight and size.
- **Still pending:**
  - incorporation;
  - ICO fee assessment and registration;
  - VAT status;
  - upload the signed partner agreement (signed 22 Dec 2026), confirm the data protection terms within it, and verify the company and bank account;
  - courier and delivery prices;
  - the basis of the trade minimum and the damage-reporting period;
  - Stripe (separate approval);
  - professional and native-speaker review;
  - approval to publish the policies;
  - a live test of assisted recovery with a second approver;
  - the approved letterhead artwork, if it differs from the current design.

## Working policy (from 21 Dec 2026)

- All approved work targets the live site, https://houseofserendip.com: the production application and database. Push to `development/phase-1` only.
- Staging (`integration/live-platform`, moral-lemonchiffon-crow-01.hostingersite.com) is kept for emergency recovery only. Do not deploy to it, and do not delete it.
- Before each release:
  - run the essential local checks: type check, the affected tests and a build;
  - take a Hostinger backup before any database change;
  - keep the previous commit as the rollback point.
- Never put demonstration records into production. Real payments stay off until separately authorised.

## Separate services: registrations, trade applications, approval, ordering, payments (21 Dec 2026)

| Service | Needs | Control |
| --- | --- | --- |
| Artisan registration | Privacy notice + trading information | Its own switch |
| Customer registration | Privacy notice + trading information | Its own switch |
| Trade (wholesale) applications | Privacy notice + trading information | Its own switch |
| Trade account approval | Always available to staff with "customers" permission | Manual, in Super Admin → Orders → Trade applications |
| Retail ordering | All five policies + trading information | Its own switch |
| Trade ordering | All five policies + trading information, and an approved trade account | Its own switch |
| Online payments (retail and trade) | Separate authorisation and a connected provider | Locked off |

- Closed services show their own message: what still needs publishing, or that the service is not open yet. This replaces the generic "open soon" text.
- Trade applications collect the business name, type, address, phone, and optionally a website and company or charity number. These are stored as a business address record, so no database change was needed. Super Admin lists applications pending first, with these details and whether the email address is confirmed.
- Pending, approved and rejected trade customers can all sign in. Their account page shows a trade section: status, the £150 minimum, payment in full before dispatch, delivery within Great Britain, and whether trade ordering is open.
- Orders from unapproved trade accounts are refused by the server.

## Business acceptance test (22 Dec 2026)

**Method**
- The full business flow was run on a real, throwaway local MariaDB 10.11 database: all 13 updates, then test records only.
- Script: `src/test/acceptance-e2e.test.ts`. Run it with `HOS_E2E_DATABASE_URL=mysql://…/scratch`; the normal test suite skips it.
- Every Super Admin tab (14), Sri Lanka Operations section (13), artisan section (11 × English, Sinhala and Tamil), the public pages and the printed documents were opened at 1280 px and 390 px by a headless browser against the local production build.
- Production received read-only checks only. No test records were added to production.

**Passed (9 stages)**
1. Set-up: collections, delivery tariff, all switches off.
2. Assisted artisan registration, NIC check, consent, activation code and NIC sign-in. The NIC is stored only encrypted.
3. Artisan approval, consignment agreement, product submission and approval at the agreed rate. The artisan's dashboard hides UK pricing.
4. Sri Lanka collection, inspection, goods received note, export shipment and dispatch.
5. UK import: landed cost £11.50 per unit (supplier £10.00 + freight £1.50; recoverable VAT excluded), approved by finance; receiving with damage; UK inspection; pricing (61.67% margin, 160.87% markup); packed size; publish.
6. Retail customer: sign-up, wrong password refused, password reset link works once, Northern Ireland address refused, order £60.00 + £4.95 delivery, owner records payment, fulfilment with tracking, stock updated.
7. Trade customer: application with business details, pending sign-in at retail prices, cannot order, warehouse cannot approve, owner approves, £90 refused under the £150 minimum, £162 order fulfilled.
8. Settlement £110 at the agreed rate; remittance £185 (artisans £110, fee £50, expense £25). The transfer is blocked until the agreement is signed (letterhead confirmed), the bank account is verified and the amount is exact. The settlement then shows "remitted", not paid. Over-payment is refused, the recorder cannot verify their own payment, two LKR instalments complete it, the remittance is reconciled, and the artisan sees both payments.
9. Staff invitation with authenticator code; assisted recovery needing the head's approval; finance summary (revenue £222.00, cost of sales £126.50, gross £95.50, expenses £75.00, net £20.50); stock reconciliation clean; executive and operations dashboards; restricted actions refused for officer, artisan, customer and warehouse; wording complete in English, Sinhala and Tamil.

**Bugs fixed**
- Partner fees were left out of the profit and loss (net profit overstated). Each fee is now recorded once as a "Sri Lanka partner fees" expense when paid, directly or through a remittance. Expense reimbursements are excluded to avoid double counting.
- Basket showed a delivery charge when nothing in it could be bought.
- Settlement statuses "paid", "review" and "approved-demo" had no Sinhala or Tamil wording, so artisans saw raw English.
- On phones, wide tables (Audit log, delivery bands, collection centre, expenses), chart pop-ups and the letterhead header made nine screens scroll sideways. Tables now scroll within their own box. Desktop and print are unchanged.

## Collections and footer (22 Dec 2026)

- **Database update 014 (additive):**
  - adds `collections.parent_id` for subcollections;
  - adds eight collections as "upcoming" (coming soon), with no products, prices or suppliers: Coconut Shell Crafts, Coir & Natural Fibre, Traditional Masks, Brass & Metalwork, Lace & Embroidery, Paper & Stationery, Bags & Accessories, Gifts & Gift Sets.
  - The original seven are unchanged.
  - Until 014 is installed, the code treats every collection as top level.
- **Super Admin → Products & collections:**
  - create, edit, reorder, nest (up to 3 levels), publish, "coming soon", draft, archive, and set a cover picture;
  - shows product and artisan counts per collection;
  - refuses circular nesting, duplicate addresses, and hiding a parent while its subcollections are visible.
- **Storefront:**
  - navigation and footer list top-level collections;
  - a collection page lists its subcollections and includes their published products;
  - subcollection pages have a parent breadcrumb;
  - shop filters accept every database collection and include subcollections;
  - coming-soon wording is generic (the art-specific wording is kept for Hand-Painted Art only);
  - search-engine descriptions no longer say "Development preview";
  - robots.txt allows every collection page;
  - the sitemap and llms.txt list collections from the database.
- **Artisan product form:** lists collections from the database as "Parent › Subcollection". Several artisans can supply the same collection with separate products, prices, stock and earnings (tested).
- **Footer:** separate UK (House of Serendip) and Sri Lanka (Operations Partner: Lakshan Expo Ceylon International (Pvt) Ltd, PV00344273, Mount Lavinia) sections, matching the approved letterhead. The UK section uses the published trading information when it is set.

## Further acceptance checks (22 Dec 2026, local test database)

- **Stage 10, collections:** see above.
- **Stage 11, online artisan self-registration:**
  - application refused until an ID document is uploaded;
  - approval refused until the Sri Lanka team verifies identity;
  - the second artisan's product is approved at its own rate in the same collection.
- **Stage 12, returns:**
  - a return over the sold quantity is refused;
  - a restocked return updates stock, reverses the artisan's earning (−£10.00) and shows as returns in the finance summary;
  - stock adjustments need a reason; stock count and reconciliation are clean;
  - the correction is carried into the next month's settlement.
- **Bug fixed:** re-settling a month that already has a settlement showed a raw database error. It now says that later changes go into the next month's settlement.
- **Not built:** customer refund payments (amount, delivery-charge refund, reference) have no separate record. Returns record the goods; refunds are paid outside the system.

## Installable app (PWA) — 22 Dec 2026

House of Serendip can be installed from the browser on Android, iPhone, iPad and desktop Chrome/Edge. It is the same website, not a separate native app.

- Manifest `/manifest.webmanifest`: standalone display, teal theme, SH monogram icons (192/512, maskable, Apple 180), shortcuts to Shop, My account, Artisan portal, Sri Lanka Operations and Super Admin. Icons live in `public/pwa/`; logic in `src/lib/pwa.ts`.
- Service worker `/sw.js` (served `no-cache`, versioned per deployment): caches **only** public program files, icons, letterhead fonts and the offline page. It never caches pages, account or dashboard data, server requests (`/_serverFn`), uploaded files (`/media`), documents, banking or identity records, sessions or tokens. Non-GET requests are never touched, so nothing can be queued or replayed offline.
- Offline: a trilingual notice (English/Sinhala/Tamil) says orders, stock movements, approvals and payments need a connection; opening any page offline shows the offline page, never a stale dashboard, price or stock level. On reconnection users are asked to refresh.
- Updates: when a new version is deployed, users see "A new version is available — Update"; old caches are deleted.
- Install: Android/desktop show an Install button; iPhone/iPad Safari show Share → Add to Home Screen guidance (mainly on account and workspace pages; dismissible for 30 days).
- MFA, role permissions and session expiry are unchanged — every signed-in action still goes to the live server.
- Verified in Chrome (desktop and phone emulation): installability check passed with no errors, cache contents, offline page with the server stopped, update flow, Sinhala offline notice, no sideways scroll. **Not yet tested on physical Android, iPhone or iPad devices.**

- **Live checks, 22 Dec (owner signed in):** database update 014 installed (14 of 14). All 15 collections live, in the sitemap and in Super Admin. All 14 Super Admin sections opened without changing records; the Audit log failed on the production database ("Illegal mix of collations") and was fixed the same day. Resend test email delivered to the staff-notifications mailbox. Hostinger's automatic deploy has twice failed to download from GitHub ("Failed to clone the repository"); pressing Redeploy with unchanged settings worked both times.

## Customer refunds and demonstration records — 22 Dec 2026 (database update 015)

- **Refunds** (Orders → each paid order → Refunds; Finance → Customer refunds): full or partial refunds, goods and delivery kept separate, optionally linked to a recorded return. Staff request → the owner approves or rejects (reason required) → the owner records the payment made outside the platform: date, method, reference and evidence file (all required, amount must match exactly). The customer is emailed when it is paid ("Refund paid" template). No money is moved by the system; online payments stay off.
- **Duplicates prevented:** one record per submission (operation id); the order is locked while totals are checked; requested + approved + paid refunds can never exceed goods or delivery paid; a return can be covered by one refund; a refund is paid once; a payment method + reference can be used once; full refund refused once part is refunded.
- **Finance:** with update 015, revenue is reduced by goods refunds paid in the period (returns alone no longer reduce it); delivery charged on dispatched orders and delivery refunds are shown separately and included in net profit. Reconciliation fails if any order is refunded beyond what was paid or a paid refund lacks evidence, and lists approved refunds unpaid after 7 days and returns with no refund decision. Every step is in the order history and audit log; evidence opens only for the owner and finance, and each view is audited.
- Returns still move stock and reverse supplier earnings; a refund without a return (goodwill, delivery) does not change supplier earnings.
- **Demonstration records:** Super Admin → System → "Archive demonstration records" (owner only, two-step). Archives every showcase product and supplier: hidden from all public pages, cannot be published, approved or reinstated. Nothing is deleted; previous statuses are kept in the audit log. Production had 17 showcase products and 6 showcase suppliers (all from the original demonstration import).
- Verified locally on a real MariaDB with production's default collation: acceptance stage 13 (refunds, duplicates, reports, reconciliation, evidence access, archive) and all earlier stages pass; regular suite 186 passed.

## Artisan pages and Groera Limited (30 Dec 2026, branch `feature/artisan-pages`; NOT live, needs database update 016)

- **Artisan pages** `/artisans/<slug>`: photo, craft, region, about, what they make, and all their products. Linked from product cards, product pages, collections, the homepage and Our artisans. Examples have pages too, labelled and hidden from search engines.
- **Super Admin → Artisan pages** (owner only): write, add a photo, publish or take down. Text an artisan types in their portal is never shown publicly; the owner can copy it across.
- **Permission:** a real artisan's page needs recorded permission and how it was given. Withdrawing it hides the name, page and photo, and only the owner can publish again. Until 016 is installed no real artisan profile is shown.
- **Fixed:** the artisan, price and stock filters now work inside a collection.
- **Origin:** a real artisan's page must say where the pieces are made; it shows as "Handmade in …" on the page and every product. The header line is "Sri Lankan craft", because some pieces are made in Glasgow.
- **Clothing** collection added by update 016 (coming soon until published).
- **Company:** the footer and letterhead name Groera Limited (SC855494), details in `src/lib/company.ts`.
- **To release:** Hostinger backup, install updates 015 and 016 from System, then check the pages.

## Release

See `docs/PRODUCTION-RELEASE.md` for the production runbook (database, secrets, migrations, backups, rollback and checks). Staging test data stays on staging; production starts from an empty database.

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
