# House of Serendip — production release runbook

Nothing in this document has been carried out on production. Each step needs the owner's release approval.

**Released 21 Dec 2026, 14:36 (commit 4ddd927, owner-approved):**
- houseofserendip.com runs `development/phase-1` = `integration/live-platform` at 4ddd927.
- A new, empty production database (`u712135987_hos_live`) has **12 of 12** updates installed and contains only the account roles, the owner account and the seven empty collections. No staging records were transferred.
- Production settings in Hostinger: `DATABASE_URL`, `HOS_APP_SECRET`, `RESEND_API_KEY` (production key) and `HOS_PUBLIC_DISCOVERY=true`. `HOS_SETUP_CODE` was removed after setup, and `/setup` reports that setup is complete.
- Resend sending is on, and the test email to info@houseofserendip.com was sent at 14:46.
- The launch lock is active: registration, trade applications, supplier registration and ordering stay closed until the policies and trading information are published. There is no payment integration.
- Search engines may list the public pages; private pages are disallowed in robots.txt.
- Staging (moral-lemonchiffon-crow-01.hostingersite.com) keeps its own database and all TEST records, for future development.

## 1. What changes

| | Now | After release |
|---|---|---|
| houseofserendip.com code | `development/phase-1` (showcase, no database) | the same code as `integration/live-platform` |
| Database | none | a **new, empty** Hostinger MySQL database for production only |
| Staging | separate app and database | unchanged; kept as the test and training environment |

**Staging data never moves to production.** Production starts from an empty database. The test supplier, products, shipment, order and statements stay on staging only, so no transfer or clean-up script is needed.

## 2. Before release (owner)

1. **Genuine business details.** Already built in: House of Serendip, founder Thuan Musafer, based in Glasgow, Scotland, United Kingdom, info@houseofserendip.com, https://houseofserendip.com. Still **pending confirmation** (left blank, never invented):
   - The proposed company is House of Serendip UK Ltd, with **incorporation pending**. Until the owner confirms incorporation:
     - Trading information shows the trading name "House of Serendip" and a business address supplied by the owner.
     - No company number is shown, and the company is not described as incorporated.
   - Privacy notice (required as soon as customer accounts collect personal data). The artisan identity section is ready in `docs/PRIVACY-NOTICE-ARTISAN-IDENTITY.md`.
   - Terms and conditions, Delivery, Returns and refunds, Cookie notice
   - Have the policies reviewed by a qualified adviser. Sinhala and Tamil supplier wording needs review by native speakers.
2. **No demonstration data in production** (owner decision, 21 Dec 2026): no showcase products, suppliers, orders, expenses, stock or settlements. Never press "Import showcase" on production. With a database attached the site never falls back to the demo catalogue; it shows the seven collections with "New pieces arriving soon" until genuine products are published.
3. **Generate two new secrets** for production. They must be different from staging's:
   - `HOS_APP_SECRET`: random, at least 20 characters. Never change it after setup.
   - `HOS_SETUP_CODE`: random, at least 16 characters.

## 3. Release steps (with Claude, after approval)

1. **Back up first.** In hPanel → Backups, confirm the latest automatic backup of houseofserendip.com exists, or create one. The current site has no database, so this covers files only.
2. **Create the production database.** In hPanel → Databases, create a new empty MySQL database and user (for example `u712135987_hos_live`). It must not be staging's database or GNEI Kitchen's. This uses the existing hosting plan, with no extra cost.
3. **Connect it to the houseofserendip.com Node app.** Use "Assign existing database", which adds `DATABASE_URL`. Then add `HOS_APP_SECRET`, `HOS_SETUP_CODE` and **`RESEND_API_KEY`** (the owner enters it; it is never put in GitHub or chat). Do **not** set `HOS_STAGING`. Leave `HOS_PUBLIC_DISCOVERY` unset until search indexing is approved; set it to `true` after that.
4. **Release the code.** Merge `integration/live-platform` into `development/phase-1` through a GitHub pull request, then let Hostinger redeploy from Git. Never upload a zip or switch the deploy source in hPanel, because both wipe the environment variables.
5. **Set up.** Open `https://houseofserendip.com/setup`:
   - Install the 12 database updates. They create the tables and the account roles only, with no demonstration records. They refuse to run on a database that already holds other tables.
   - Create the owner account with the authenticator app, then sign in at `/admin`.
   - `/setup` locks itself once an owner exists.
6. **Remove `HOS_SETUP_CODE`** from the app's environment variables and redeploy from Git.
7. **Super Admin → System → "Set up the seven collections".** This creates the collection structure only, with no products.
8. **Super Admin → Email & settings:**
   - Check the sender (info@houseofserendip.com), reply-to, staff-notification address, sender names, website address (https://houseofserendip.com) and the unpaid-order hold period (default 72 hours).
   - Tick "Send emails through Resend", save, then press **Send a test email**. It should arrive in the info@ mailbox, and Delivery history shows "✅ sent".
9. **Publish the policies** (privacy notice first, since accounts collect personal data) in Website content.
10. **Add genuine suppliers and stock:**
   - Suppliers register and are approved.
   - Then: agreements → approved products → shipment and costs → receiving and quality check → selling prices → publish.

## 3a. Launch lock (owner condition, 21 Dec 2026)

On the live site, **new customer accounts, trade applications, supplier registration and ordering stay closed** until all of these are published in Website content:
- Privacy notice
- Terms and conditions
- Delivery policy
- Returns and refunds policy
- Trading information: registered or trading name, and address

The check is enforced on the server. Visitors see "opens soon", and existing staff sign-in is unaffected. The lock lifts automatically once all six are published. Private staging is exempt, for testing.

## 3a-2. Launch controls (built 21 Dec 2026 on `integration/live-platform`, commit 081eb20; not yet on production)

Each service now needs BOTH the published policies (privacy, terms, delivery, returns, **cookie policy**, trading name and address) AND its own owner switch in Super Admin → System → Launch controls:
- artisan registration (self and assisted)
- customer registration
- wholesale applications
- retail ordering
- wholesale ordering

Every switch starts off. Online payments cannot be switched on: no provider is connected, and that needs a separate approval. Policy drafts are in the "House of Serendip business policies (draft for review)" document. Releasing this to production needs owner approval.

## 3b. Staging email safety

- Give staging its own **restricted Resend key** (Resend → API keys → "Sending access", limited to houseofserendip.com), separate from production's key.
- Staging only emails addresses on `HOS_EMAIL_ALLOWLIST`: a comma-separated list of full addresses or `@domain` entries, defaulting to `@houseofserendip.com`. Every other recipient is recorded as "skipped", so test runs never reach real customers or suppliers.

## 4. Checks straight after release (about 10 minutes)

- The homepage, Our story, a collection, Wholesale, Help, Contact and a policy page all load over https.
- Super Admin sign-in requires the authenticator code, and `/setup` reports that it is locked.
- Super Admin → System shows "12 updates installed — up to date". Finance shows the stock check ✅.
- Collections show "New pieces arriving soon", with no showcase items anywhere.
- Test email delivered. A test customer registration (your own +test address) receives the confirmation email, and "Forgot your password?" sends a reset link.
- A logged-out visitor opening `/admin` sees the sign-in form only.
- hPanel → Runtime logs show no errors.

## 5. Backups

- Product photos and website pictures are stored inside the database, so a database backup covers everything except the code, which is in GitHub.
- Check that hPanel → Backups includes **databases** in the automatic backups.
- Weekly, and before every database update: hPanel → Databases → phpMyAdmin → Export (SQL), saved off the server.
- Test a restore into a spare empty database once a quarter.

## 6. Rollback

- **Code:** revert the merge pull request on `development/phase-1`, and Hostinger redeploys the previous version.
  - The showcase site needs no database, so it works immediately.
  - Remove `DATABASE_URL` from the app if the showcase should ignore the database.
- **Database:** updates are forward-only and only add tables and columns. To undo after go-live, restore the last export into a new empty database and reassign it. The `.down.sql` files in `docs/database/migrations/` exist, but must only be run with the owner's approval, because they delete data.
- **A single bad content change:** Super Admin → Website content → Unpublish restores the built-in text instantly. Every change is kept in the content history.

## 7. Security summary

- Staff accounts (owner, staff, warehouse, finance) need password plus authenticator code. Supplier and customer accounts use a password.
- Sessions:
  - `__Host-` secure cookies
  - 30-minute idle and 8-hour absolute limits
  - failed sign-in throttling
  - every action recorded in the audit log
- Database credentials live only in Hostinger environment variables. The build checks that no database code reaches the browser.
- Every supplier query is limited to the supplier's own organisation. Suppliers never see selling prices, landed costs, margins, customers or other suppliers.
- Online payments are not connected. Enabling them later needs a separate approval, provider and security review.

## 3c. Sri Lanka operations (database update 011)

- Install update 011 on staging first (Super Admin → Updates). It only adds tables and columns, and its down file reverses it.
- On staging, run one clearly labelled TEST walkthrough: assisted registration without email, NIC sign-in, a recovery, receiving and inspecting goods, adding them to a shipment, dispatch, and UK receiving.
- In production, the owner invites the Head of Operations and Officer from Super Admin → Team after release. Genuine artisan onboarding waits until the privacy notice includes the identity paragraph (see DEVELOPMENT-STATUS.md).

## 3d. Permissions and workspaces (database update 012)

- Install update 012 on staging after 011. It is additive only; its down file reverses it.
- Existing staff keep their current access, because role defaults apply until the owner customises them.
- In production, invite staff with job titles from Super Admin → Team & permissions.

## 8. Known limitations at launch

- Product videos are not supported (photos only).
- Super Admin can edit, publish, unpublish and archive the seven collections. Creating new collections and subcollections (for example Coconut Shell Crafts under Woven & Home) is a post-launch enhancement.

- Emails are in English, including those to suppliers. Sinhala and Tamil versions need native-speaker review first.
- Resend free plan: 100 emails a day and 3,000 a month. Super Admin stops at 95 a day and shows the count; sending pauses at the limit, and nothing is ever charged.
- Trade customers see trade prices in the basket and at checkout, not on product pages.
- Hostinger's MariaDB 10.5 is past upstream support (accepted risk, Option A).
