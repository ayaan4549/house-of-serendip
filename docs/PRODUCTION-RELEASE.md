# House of Serendip — production release runbook

Nothing in this document has been carried out. Each step needs the owner's release approval.
Genuine payments stay disabled throughout: the platform has no payment integration, and orders are placed "awaiting payment".

## 1. What changes

| | Now | After release |
|---|---|---|
| houseofserendip.com code | `development/phase-1` (showcase, no database) | the same code as `integration/live-platform` |
| Database | none | a **new, empty** Hostinger MySQL database for production only |
| Staging | separate app and database | unchanged; kept as the test and training environment |

**Staging data never moves to production.** Production starts from an empty database. The test supplier, products, shipment, order and statements stay on staging only, so no transfer or clean-up script is needed.

## 2. Before release (owner)

1. **Genuine business details.** Write and publish these in staging Super Admin → Website content, then copy the final wording into production after setup:
   - contact email and/or phone
   - registered company name, number and office (UK website disclosure rules)
   - Privacy notice (required as soon as customer accounts collect personal data)
   - Terms and conditions, Delivery, Returns and refunds, Cookie notice
   - Have the policies reviewed by a qualified adviser. Sinhala and Tamil supplier wording needs review by native speakers.
2. **Decide on the showcase items.** Recommendation: don't import them into production. Only genuine, consented suppliers and real stock should go live.
3. **Generate two new secrets** for production. They must be different from staging's:
   - `HOS_APP_SECRET`: random, at least 20 characters. Never change it after setup.
   - `HOS_SETUP_CODE`: random, at least 16 characters.

## 3. Release steps (with Claude, after approval)

1. **Back up first.** In hPanel → Backups, confirm the latest automatic backup of houseofserendip.com exists, or create one. The current site has no database, so this covers files only.
2. **Create the production database.** In hPanel → Databases, create a new empty MySQL database and user (for example `u712135987_hos_live`). It must not be staging's database or GNEI Kitchen's. This uses the existing hosting plan, with no extra cost.
3. **Connect it to the houseofserendip.com Node app.** Use "Assign existing database", which adds `DATABASE_URL`. Then add `HOS_APP_SECRET` and `HOS_SETUP_CODE`. Do **not** set `HOS_STAGING`. Leave `HOS_PUBLIC_DISCOVERY` unset until search indexing is approved; set it to `true` after that.
4. **Release the code.** Merge `integration/live-platform` into `development/phase-1` through a GitHub pull request, then let Hostinger redeploy from Git. Never upload a zip or switch the deploy source in hPanel, because both wipe the environment variables.
5. **Set up.** Open `https://houseofserendip.com/setup`:
   - Install the 9 database updates. They refuse to run on a database that already holds other tables.
   - Create the owner account with the authenticator app, then sign in at `/admin`.
   - `/setup` locks itself once an owner exists.
6. **Remove `HOS_SETUP_CODE`** from the app's environment variables and redeploy from Git.
7. **Enter the content** from step 2.1 and publish it.
8. **Add genuine suppliers and stock:**
   - Suppliers register and are approved.
   - Then: agreements → approved products → shipment and costs → receiving and quality check → selling prices → publish.

## 4. Checks straight after release (about 10 minutes)

- The homepage, Our story, a collection, Wholesale, Help, Contact and a policy page all load over https.
- Super Admin sign-in requires the authenticator code, and `/setup` reports that it is locked.
- Super Admin → System shows "9 updates installed — up to date". Finance shows the stock check ✅.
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

## 8. Known limitations at launch

- No self-service password reset. The owner helps users who are locked out; email-based reset needs an email service, which would need approval.
- No automatic order emails. New orders appear in Super Admin → Orders & trade.
- Trade customers see trade prices in the basket and at checkout, not on product pages.
- Reserved stock is held until staff cancel the order; reservations don't expire automatically.
- Hostinger's MariaDB 10.5 is past upstream support (accepted risk, Option A).
