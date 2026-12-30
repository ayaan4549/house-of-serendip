# House of Serendip — Single-Platform E-Commerce Blueprint
Date: 2026-12-19 | Status: architectural product direction; **not** permission to activate live commerce.

## Executive product decision
Build **one integrated, modular e-commerce application** in the existing recovered React/TanStack Start/Nitro repository, deployed to the existing Hostinger Node.js staging site. No separate throwaway showcase, duplicated frontends, incompatible rebuilds, or premature framework migration. Implement iteratively against a single data model with realistic integrations and safe demo-mode until explicit release approvals. Prefer boring, maintained libraries and documented adapters; no automatic new paid services.

**Existing development branch:** `development/phase-1`. **Staging:** https://venerable-deeppink-termite-14.hostingersite.com/. Existing PHP/HTML site retained; official domain untouched.

## Business model and audiences
- UK-first with Europe-ready localization and fulfilment, not a UK-only product.
- Sri Lankan artists and makers from **all** districts, ethnicities, religions and communities; respect authentic provenance and informed consent.
- Three key buyer modes: B2C retail (UK/Europe visitors), B2B wholesale/trade (verified trade buyers), institutional/EDB partnership introductions. No claim of EDB backing.
- House of Serendip centrally manages importing, distribution, retail and wholesale; it is NOT a seller marketplace. Consignment is default, with outright purchases under versioned agreed terms; ownership separate from physical custody. Supplier proposes minimum price, approved fixed supplier price governs accrual independent of retail/wholesale pricing. House of Serendip controls commercial decisions. Contracts, logistics, tax and settlement terms require explicit owner/legal approval before activation.
- Separate owner/admin, operations/warehouse, maker, and buyer permissions. Dedicated public storefront / partner experiences without separate tech stacks.

## Mandatory feature map — single application
### Public storefront
Premium responsive home and story, mission/vision/values, artisan and village/district story/video profiles (consent), retail categories and search/filter, accessible product detail and variations, stock/availability, basket, guest/registered checkout pathway, customer accounts, addresses, saved items, order history, shipment tracking, returns/refund requests, shipping/FAQs/contacts, GDPR privacy and cookies, terms/returns policy drafts pending review, SEO and accessibility. Product pages must distinguish illustrative staging content from verified goods. No live payments yet.

### Wholesale/trade
Trade buyer registration/approval, wholesale catalogue with authenticated trade pricing, volume tiers, minimum order quantity, quotation requests and approvals, pro-forma/invoicing workflow, backorders and multi-line trade orders, payment terms approved only by authorized admins. Reuse shared products/inventory/order engine, not separate stock counts.

### Artisan portal (Sinhala / Tamil / English — full coverage)
Application and verification, onboarding and contract review, profile/story/media consent and moderation, product/variant proposals, upload photos/video with validated file types/sizes, submission and approval status, shipping consignment declarations with tracking, goods received acknowledgements/photos, available/reserved/sold/damaged/returned lot inventory, sales and deductions ledger, fixed supplier rate agreements and effective dates, monthly payout summaries, disputes/withdrawal requests, notifications/support, accessible mobile-first multilingual UI. Translate all functional copy and error states, including formal financial records; independently review legal/financial translations before production.

### Admin/operations
Role-based dashboards, maker approval, product/content moderation, catalogue/categories/variants, purchase/consignment receiving with batch/lot and provenance IDs, QC and photo proof, inventory location/quantity and reservation ledger, order picking/packing/despatch/returns, shipping labels/tracking adapter, import management, landed cost, approved pricing and financial reconciliation, maker settlement states, wholesale approvals and quotes, user/role/audit/security management, reports and export/backups. Never imply seller title/ownership is transferred just because UK fulfilment holds inventory.

### Communication / content
Public institutional partnerships/EDB page (no asserted endorsement), impact metrics only from verifiable records, accessible contact, trade inquiry, artisan support, consent-aware email notifications, translation-ready content management.

## Data/architecture from the beginning
Design **before page build**, and document migration path:
- Person/account, credentials/roles/permissions; artisan business/profile, consent, media; buyer and trade account approvals.
- Products, categories, variants, media, prices/currencies, provenance and owner; wholesale price lists/version.
- Consignment agreement/version/signatures, inbound shipment, inventory lot, inventory movement (append-only), hold/reservation, warehouse location/QC.
- Basket, order and lines, taxes/shipping quote, payment intent/transaction status (disabled placeholder until approval), fulfilment/shipment, return/refund/credit.
- Approved fixed supplier price versions, consignment sale/purchase receipt earning events, isolated commercial allocation snapshots, deductions, maker payable ledger, payout batch/reconciliation, currency/exchange rates; no financial payout until approved.
- Notifications, tickets, event/audit logs, content revisions, translations.
- Monetary amounts stored in smallest currency unit (or precise decimal with defined currency), explicit exchange rate/time snapshots, consistent tax presentation and rounding.
- Foreign keys, invariant checks, stock allocation concurrency, idempotency for future webhooks, ownership/authorization on every server operation, migrations, backups, restore tests and minimum retention/data privacy.
- Never put trusted pricing, roles, payout figures, stock changes or payment authorization exclusively in the browser.
- Hostinger database choice **must be verified**, including backups/credentials/remote access/connection pooling and suitability for Node runtime. Do not assume free DB capacity or secretly add Supabase, Firebase, paid SaaS, etc. Publish an architecture decision record before schema implementation.
- Integrate payment/tax/shipping/email using isolated adapters/interfaces with disabled demo providers. Choose live processors only after UK/EU regulatory, PCI, security, cost and merchant approval.
- Keep staging sample records explicitly DEMO; no fake testimonials, government endorsements, sales totals or payout claims. Demo checkout can simulate without collecting card info.

## Release and staged acceptance
**Stage 3: architecture + modular storefront foundation.** Inventory existing UI, product/catalogue logic. Create architecture decision record, source of truth schema sketch and module boundaries, and a *real reusable premium storefront shell*: nav/footer, home, categories/shop, real product navigation, maker stories (marked sample). Ensure routes designed for future checkout/trade/portal with no fake functionality. No database or payments unless separately approved. Browser-test actual staging after tests. 
**Stage 4A: database preflight and architecture only**; **4B: isolated provisioning, migrations and secure authentication** (capacity and separate SQL/test approvals); **4C: Super Admin, supplier verification, agreements, catalogue approval**; **4D: imports, landed costing, pricing and warehouse**. Explicit approval between each stage.
**Stage 5: B2C full customer lifecycle,** usable cart, inventory reservation, guest/member checkout flow, orders, fulfilment/returns in nonpayment demo mode.
**Stage 6: artisan tri-lingual portal**, applications, stock, sales, commission statement and support, backed by shared secure data model.
**Stage 7: B2B wholesale + institutional**, price lists, gated trade verification, quotes/orders and partner enquiry; shared inventory.
**Stage 8: finance, operations and integrated QA**, inbound consignment -> sale -> allocation -> return -> reconciliation -> statement; demo settlement only; role/security/restore/concurrency/performance and physical device tests.
**Stage 9: optional go-live readiness**, independently review legislation, contracts, consumer rights, VAT/duties, import origin, privacy, PCI/payment providers, shipping and insurance. Production payment integration/publishing remain separate approvals.

Each approved stage: work only on `development/phase-1` -> targeted tests, build, secret/security checks -> commit -> deploy **same** https://venerable-deeppink-termite-14.hostingersite.com/ staging site -> verify real HTTP/browser workflows desktop and mobile -> update audit with commit/deployment IDs, tests, unfinished tasks -> stop for owner approval. No repeat already-done tests without change in scope. On capacity/credentials blocker, stop rather than buy credits or perform repeated deploys.

## Non-negotiable boundaries
No Lovable credits; no paid API/hosting purchase or upgrade; no changes to other projects; no genuine payments/payouts, real orders/financial statements, or public production publish without separate explicit approval. Do not merge to main without permission. No fabricated endorsements or misrepresented maker stories. Handle all personal data in privacy-conscious manner. Existing GitHub repository is reported **public**; never commit customer/artisan personal data, secrets, identity documents or genuine contracts.


## Stage 4A owner master brief — binding detailed specification
Read the full [master brief](docs/STAGE-4A-MASTER-BRIEF.md) and [ADR 004 commercial architecture](docs/COMMERCIAL-ARCHITECTURE.md) as part of this blueprint. Centralised retailer/distributor/importer, not marketplace. The ADR maps all admin and supplier modules, approval statuses, role/cost access, versioned supplier agreements, consolidated shipments/customs evidence, estimated/final costs, allocation and exchange rounding, verified tax treatment, pricing methods and below-cost approval, lot traceability, independent supplier accrual, private documents and consent, private finance/journal reconciliation, test gates and stage acceptance. Preserve all seven collections; Hand-Painted Art remains upcoming until authentic works verified; admin-record-driven future categories without source rebuild. Supplier portal multilingual English/Sinhala/Tamil; no publishing, retail/wholesale management, customer PII, confidential costs or other suppliers, including through downloads, SSR and APIs. Public retail price visible on storefront. This is a design scope, not implemented features. The revised four migration proposals (88 tables) replace the unapplied prior 50-table draft, no migrations executed. No live orders, payments or payouts. No new paid services. [Preflight](docs/database/PREFLIGHT.md) preserves actual hosting evidence and unresolved quota/version/grants/restore gates.
