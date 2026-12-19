# HOUSE OF SERENDIP — STAGE 4A MASTER DEVELOPMENT BRIEF

## 1. Project instructions

Continue from the completed Stage 3 on the existing `development/phase-1` branch.

Read and update:
- AGENTS.md
- HOUSE-OF-SERENDIP-ECOMMERCE-BLUEPRINT.md
- HOUSE-OF-SERENDIP-PROJECT-AUDIT.md
- docs/ARCHITECTURE.md

Retain the existing application, design, seven collection pages, recovered images and Hostinger staging environment.

Build one permanent, integrated e-commerce and business management platform. Do not rebuild the existing website or introduce separate applications with duplicated databases.

## 2. Business model

House of Serendip is a centrally managed international importing, distribution, retail and wholesale business supporting independent artisans, artists and suppliers from every community across Sri Lanka.

House of Serendip controls all commercial operations, including importing, pricing, stock, customer sales, fulfilment and supplier settlements.

This is NOT an open seller marketplace.

Suppliers provide their products, quantities and minimum acceptable supplier prices. House of Serendip calculates import expenses, landed costs, business margins and final UK and European selling prices.

Suppliers cannot independently publish products, control retail prices, sell directly to customers or access confidential business financial information.

## 3. Platform structure

Maintain one integrated application and shared database with the following interfaces:

- Public retail e-commerce website.
- Owner and Super Administrator panel.
- Individual supplier dashboard.
- Customer account portal.
- Wholesale and trade buyer portal.
- Warehouse and fulfilment interface.

All interfaces must use secure, server-side role-based permissions.

## 4. Super Administrator panel

Create the architecture for a comprehensive, professional business administration system.

The owner must have complete authorized control over:

- Business dashboard and analytics.
- Supplier applications and verification.
- Supplier accounts and agreements.
- Product submissions and approvals.
- Products, variants and collections.
- Import shipments and documentation.
- Customs duties and import taxes.
- Landed cost calculations.
- Retail and wholesale pricing.
- Inventory and warehouse operations.
- Customer management.
- Retail and wholesale orders.
- Returns and refunds.
- Supplier earnings and settlements.
- Business expenses and financial reporting.
- Website content and media.
- Notifications and communications.
- Staff accounts and permissions.
- System settings, backups and audit logs.

Use a professional, responsive administration interface with sidebar navigation, global search, filters, pagination, status indicators, approval queues, notifications and actionable dashboards.

Support desktop, tablet and mobile access.

## 5. Supplier registration and verification

Every new supplier must enter through a controlled application and administrative approval process.

Collect relevant information, including:

- Individual or business name.
- Trading name and brand name.
- Contact details.
- Business and residential address where necessary.
- Sri Lankan district and location.
- Preferred language.
- Business registration details where applicable.
- Relevant identity and verification documents.
- Product categories and manufacturing capabilities.
- Artisan or business story.
- Photographs, videos and publication consent.
- Payment details collected securely when necessary.

Do not unnecessarily collect sensitive personal information.

Supplier application statuses must include:

- Draft.
- Submitted.
- Under review.
- Additional information required.
- Verified.
- Approved.
- Rejected.
- Suspended.
- Archived.

Administrators must be able to review applications, request corrections, record verification evidence, approve or reject suppliers and activate or suspend accounts.

No supplier may publish products or participate in commercial operations before approval and agreement acceptance.

## 6. Supplier agreements

Support version-controlled supplier agreements containing:

- Agreed supplier prices.
- Settlement currency.
- Product ownership.
- Consignment conditions.
- Payment schedules.
- Shipping responsibilities.
- Import expense responsibilities.
- Agreed deductions.
- Damaged and missing goods policies.
- Returns and unsold inventory arrangements.
- Agreement commencement and expiry dates.
- Acceptance records.

Support both consignment and outright purchasing arrangements without duplicating the inventory architecture.

Consignment should be the default proposed business model.

Preserve historical agreements and agreed prices. New agreements must not retrospectively change completed transactions.

All genuine commercial agreements require owner and appropriate legal approval before activation.

## 7. Individual supplier dashboard

Every approved supplier receives their own secure dashboard.

Mandatory languages:

- English.
- Sinhala.
- Tamil.

Translate navigation, forms, instructions, validation errors, notifications, stock records, sales reports and settlement information.

Legal and financial translations require human review before production use.

Supplier dashboard modules:

### Overview
- Products submitted.
- Products approved.
- Products awaiting approval.
- Declared stock in Sri Lanka.
- Stock in transit.
- Stock received in the UK.
- Available and reserved stock.
- Units sold.
- Earnings and outstanding payments.

### My profile
- Personal or business details.
- Brand information.
- Artisan story.
- Photographs and videos.
- Verification status.
- Document management.

### My products
- Submit new products.
- Upload photographs.
- Product descriptions.
- Materials and dimensions.
- Variations.
- Available quantities.
- Minimum acceptable supplier price.
- Proposed currency.
- Submission and approval status.

### My shipments
- Shipment declarations.
- Product quantities.
- Tracking information.
- Dispatch records.
- UK receipt confirmations.
- Missing or damaged stock records.

### My sales
- Own products sold.
- Sales quantities and dates.
- Agreed supplier price applicable to each sale.
- Supplier earnings.
- Returns and authorized adjustments.

### My finances
- Agreed supplier prices.
- Earnings statements.
- Outstanding amounts.
- Completed payments.
- Authorized deductions.
- Monthly settlement statements.
- Optional private production costs and estimated supplier profit.

### Other modules
- Agreements.
- Notifications.
- Support requests.
- Disputes.
- Stock withdrawal requests.
- Account settings.

Suppliers must never be able to publish products, alter approved commercial prices, fulfil customer orders or modify completed financial records.

## 8. Commercial confidentiality

This is a mandatory security requirement.

Suppliers may access only their own authorized information.

Never expose the following through supplier dashboards, APIs, downloadable reports, browser payloads or notifications:

- Internal retail pricing records.
- Internal wholesale pricing records.
- House of Serendip's markup.
- Business profit margins.
- Confidential import expenses.
- Landed costs.
- Internal discount calculations.
- Customer names, addresses or contact details.
- Other suppliers' information.
- Other suppliers' financial agreements.
- Internal business financial reports.

Publicly advertised retail prices remain visible to ordinary website visitors, including suppliers visiting the public website. Confidentiality applies to private commercial records and supplier-facing systems.

Enforce authorization on the server and database access layer. Hiding information in the user interface is not sufficient.

Test unauthorized access, manipulated identifiers, cross-supplier data access and financial information leakage.

## 9. Product approval and attribution

Every supplier-submitted product must require administrative approval before publication.

Product workflow:

- Draft.
- Submitted.
- Under review.
- Changes requested.
- Approved.
- Rejected.
- Awaiting stock.
- Published.
- Unpublished.
- Archived.

Administrators must be able to edit approved public product information, assign categories, review photographs, approve supplier prices, calculate landed costs and establish retail and wholesale prices.

Every product, variant, consignment and inventory lot must reference the appropriate supplier.

Every customer order line must be traceable to the supplier and inventory lot from which it was fulfilled.

Display the approved supplier name, artisan name or brand on public product cards and product detail pages, subject to consent.

Link products to verified artisan or supplier profiles and stories.

Preserve all seven existing collections:

- Batik.
- Handloom.
- Jewellery.
- Woodcraft.
- Pottery & Clay.
- Woven & Home.
- Hand-Painted Art.

Allow administrators to create additional collections without modifying application source code.

Support unique original artworks, limited editions, authenticity certificates, artist details, painting mediums, dimensions, framing and provenance.

Prevent duplicate sales of one-of-one original artworks through transactional inventory controls.

## 10. Import management

Create a comprehensive import management module.

Support consolidated international shipments containing products from multiple suppliers.

Each import shipment must have a unique reference.

Record:

- Supplier and consignment references.
- Commercial invoices.
- Packing lists.
- Shipping and transport documents.
- Customs declarations.
- Commodity codes.
- Country of origin.
- Origin evidence and certificates where applicable.
- Product quantities.
- Weight and dimensions.
- Sri Lankan inland transportation.
- Export documentation expenses.
- International freight.
- Cargo insurance.
- Customs duties.
- Import VAT.
- Customs clearance charges.
- Port and handling fees.
- UK inland transportation.
- Warehouse receiving expenses.
- Packaging expenses.
- Bank charges.
- Currency exchange rates.
- Other authorized expenses.

Support shipment tracking, partial shipments, partial receipts, damaged goods, shortages, discrepancies and reconciliation.

Maintain estimated and actual import expenses separately.

Do not hard-code customs duty or VAT rates across products. Support product-specific classifications, applicable trade preferences and verified tax treatment.

## 11. Landed cost engine

Calculate the actual landed cost of every product and inventory lot.

Landed cost must support:

- Agreed supplier product cost.
- Allocated international freight.
- Insurance.
- Customs duty.
- Non-recoverable import VAT.
- Customs clearance.
- Transportation.
- Handling.
- Other attributable import expenses.

Support expense allocation by:

- Product quantity.
- Weight.
- Volume.
- Product value.
- Direct product-specific expense.
- Authorized manual allocation.

Ensure all allocated expenses reconcile exactly to the relevant shipment expenses.

Separate recoverable import VAT from permanent product costs.

Support multiple currencies, historical exchange rates, exchange-rate sources and conversion dates.

Maintain estimated and finalized landed costs.

Preserve historical inventory-lot costs and require audited adjustments when actual expenses differ from estimates.

Distinguish inventory acquisition cost from ongoing operating and selling expenses.

## 12. Retail and wholesale pricing engine

Only authorized administrators can establish final selling prices.

Support:

- Supplier minimum acceptable price.
- Approved supplier price.
- Total landed cost.
- Additional selling expenses.
- Percentage markup.
- Target gross margin.
- Fixed profit amount.
- Manual selling price.
- Retail selling price.
- Wholesale selling price.
- Wholesale quantity tiers.
- Minimum order quantities.
- Promotional discounts.
- Applicable sales VAT.
- Minimum margin warnings.
- Pricing approval.
- Effective dates.
- Historical price records.

Calculate and display estimated profitability before price approval.

Distinguish markup from gross margin.

Prevent accidental below-cost pricing unless explicitly authorized and audited.

Keep supplier earnings independent of House of Serendip's retail or wholesale selling prices, according to the signed agreement.

Support separate retail and wholesale pricing while using the same product and inventory records.

## 13. Inventory and warehouse management

Track inventory at supplier, product, variant, consignment, shipment, stock-lot and warehouse-location levels.

Inventory states must include:

- Declared in Sri Lanka.
- Awaiting shipment.
- In transit.
- Received in the UK.
- Awaiting quality inspection.
- Available.
- Reserved.
- Allocated.
- Sold.
- Damaged.
- Missing.
- Returned.
- Withdrawn.

Stock declared in Sri Lanka must not automatically become available for UK customer orders.

Require receipt confirmation and appropriate quality approval.

Support barcodes, stock adjustments, stock counts, warehouse locations, receiving photographs and movement history.

Preserve consignment ownership separately from physical warehouse custody.

Prevent negative stock, duplicate receipts, overselling and double allocation.

Use transactional locking, database constraints and idempotency controls.

## 14. Customer management and orders

Maintain centralized customer records for retail and wholesale buyers.

Support:

- Customer profiles.
- Contact information.
- Billing and delivery addresses.
- Order history.
- Invoices.
- Payment status.
- Shipping and tracking.
- Returns and refunds.
- Customer communications.
- Trade account approval.
- Wholesale quotations.

A customer order may contain products from multiple suppliers.

Allocate each order line to the correct supplier and stock lot.

Record immutable snapshots of:

- Supplier identity.
- Product and variant.
- Quantity.
- Agreed supplier price.
- Applicable landed cost.
- Customer selling price.
- Discounts.
- Tax treatment.
- Supplier earnings.
- Applicable agreement version.

Suppliers must only receive an authorized projection of their own sales quantities and earnings.

Do not disclose customer personal information to suppliers.

## 15. Supplier settlements and finance

Support monthly supplier statements and settlement reconciliation.

Track:

- Units sold.
- Agreed supplier price per unit.
- Gross supplier earnings.
- Authorized deductions.
- Returns and reversals.
- Amount payable.
- Amount paid.
- Outstanding balance.
- Settlement currency.
- Payment references.
- Settlement approval history.

Use append-only financial ledgers and linked reversal records.

Prevent duplicate settlements.

Support business financial reporting for:

- Revenue.
- Cost of goods sold.
- Import expenses.
- Inventory valuation.
- Gross profit.
- Operating expenses.
- Supplier liabilities.
- Product profitability.
- Supplier profitability.
- Shipment profitability.
- Retail and wholesale performance.

Distinguish management reports from formally approved accounting and tax records.

Do not activate genuine payments, supplier payouts or live financial transactions.

## 16. Database architecture

Use the existing Hostinger Business hosting plan and its included MySQL database, subject to successful preflight verification.

Maintain one integrated relational database.

Design appropriate tables and relationships for:

- Accounts, roles, permissions and sessions.
- Suppliers and organizations.
- Supplier verification and agreements.
- Products, collections, variants and translations.
- Media and consent records.
- Supplier price agreements.
- Retail and wholesale price lists.
- Import shipments and shipment lines.
- Customs documentation.
- Import expenses and cost allocations.
- Exchange rates.
- Inventory lots and stock movements.
- Warehouse locations.
- Reservations and allocations.
- Customers and trade accounts.
- Orders and order lines.
- Fulfilment and returns.
- Supplier earnings and settlement ledgers.
- Business financial records.
- Notifications and support.
- Audit logs and system settings.

Use foreign keys, unique constraints, appropriate indexes, transactional integrity and precise monetary representations.

Prepare version-controlled migrations with documented rollback or recovery procedures.

Do not create separate databases for each supplier. Enforce strict supplier-level data isolation within the shared application database.

Keep staging and future production databases isolated.

## 17. Security and permissions

Implement a deny-by-default security architecture.

Design:

- Secure password hashing.
- Secure session management.
- Multi-factor authentication for privileged accounts.
- Server-side authorization.
- Supplier-level data isolation.
- Role-based staff permissions.
- Rate limiting.
- Secure document storage.
- File upload validation.
- Protection against SQL injection, XSS and CSRF.
- Audit trails for privileged actions.
- Financial approval controls.
- Credential rotation.
- Backup and recovery procedures.
- Data retention and privacy controls.

Keep credentials, identity documents, banking information and genuine customer records out of GitHub and public storage.

Never rely on client-side permissions alone.

Protect staging administration and supplier routes before accepting any genuine personal data.

## 18. Stage 4A database preflight

The current authorization is for preflight and architectural preparation only.

Complete the following:

1. Verify actual Hostinger MySQL capacity, available database slots, version, storage and connection limits.
2. Verify supported Node.js connectivity and secure credential configuration.
3. Verify backup, export, restoration and recovery capabilities.
4. Confirm isolation from GNEI Kitchen and all other projects.
5. Update the permanent architecture and e-commerce blueprint with every requirement in this master brief.
6. Prepare the proposed database schema and versioned migration files without executing them.
7. Prepare security, authorization, financial confidentiality and inventory concurrency tests.
8. Define the administration and supplier dashboard module structure.
9. Identify required environment variables without exposing credentials.
10. Review outstanding dependency advisories and apply safe updates only when the existing package-age policy permits.
11. Produce a prioritized implementation plan with clear acceptance criteria.

Do not claim database connectivity, authentication or restoration has been tested unless actual authorized tests have been performed.

## 19. Subsequent implementation stages

Prepare the following delivery sequence for owner approval:

- Stage 4A: Database preflight and architecture.
- Stage 4B: Isolated database provisioning, migrations and secure authentication.
- Stage 4C: Super Admin panel, supplier verification, agreements and product approvals.
- Stage 4D: Import management, landed costing, pricing and warehouse inventory.
- Stage 5: Customer accounts, basket, simulated checkout, orders and fulfilment.
- Stage 6: Complete multilingual supplier dashboard and supplier earnings.
- Stage 7: Wholesale and trade management.
- Stage 8: Financial reconciliation, settlements and integrated security testing.
- Stage 9: Production readiness and separately approved live integrations.

Do not automatically proceed between stages.

## 20. Deployment and cost controls

Use the existing staging website:

https://venerable-deeppink-termite-14.hostingersite.com/

Work only on `development/phase-1`.

For each approved deployable stage:

- Complete the assigned scope.
- Run focused automated tests.
- Run TypeScript and production build checks.
- Perform security checks.
- Commit changes to GitHub.
- Deploy to the existing Hostinger staging environment.
- Verify desktop and mobile workflows.
- Update the project audit.
- Provide the preview URL, commit reference, test results and outstanding issues.
- Stop for owner approval.

Mandatory restrictions:

- Zero additional spending.
- Zero Lovable development credits.
- No paid APIs or new subscriptions.
- No hosting upgrades.
- No unnecessary image generation.
- No unnecessary framework changes.
- No changes to GNEI Kitchen or other projects.
- No genuine orders, payments or payouts.
- No fabricated suppliers, testimonials or government endorsements.
- No production publication.
- No database creation or migration execution during Stage 4A.

## 21. Required completion report

At the end of Stage 4A, provide:

- Updated architecture and blueprint.
- Proposed database schema.
- Super Admin module structure.
- Supplier dashboard module structure.
- Import and landed cost architecture.
- Pricing and financial confidentiality controls.
- Security and permissions matrix.
- Hosting capacity findings.
- Backup and recovery plan.
- Migration plan.
- Test plan.
- Outstanding risks and blockers.
- Exact approval required for Stage 4B.

Stop after completing Stage 4A and await explicit owner approval before provisioning the database or beginning implementation.

The final objective is a secure, scalable and commercially controlled international e-commerce platform that creates sustainable opportunities for Sri Lankan artisans while protecting House of Serendip's commercial interests.

Do not build temporary systems that will require replacement later.