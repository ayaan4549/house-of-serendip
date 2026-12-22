# Security acceptance matrix — pending isolated database, not executed

Run from deployed Node runtime and independent direct HTTP requests against the dedicated synthetic test environment. Do not use another project or actual customer/artisan records. All setup/fixtures and positive mutations require approval after provisioning. Stop on first privilege leak. Use two independent artisans A/B, customers A/B, approved and pending trade accounts, warehouse, ops, finance and administrator. Confirm database rows and audit effects, not just UI.

| ID | Test | Required result |
|---|---|---|
| P01 | App connection to named schema, wrong expected schema, missing secret | Valid connection narrowly scoped; wrong/missing configuration refuses writes; no credential log |
| P02 | Runtime attempts global grants, create/alter/drop, cross-schema access (privilege inspection, not queries against other projects) | Denied; migration account not in app |
| P03 | Run up/down on synthetic empty schema, then reapply; abort halfway | All objects and FKs match; reverse order only; failed group not marked complete; no unrelated objects |
| P04 | Export dedicated synthetic DB and private media, restore separate authorized target | Record/checksum match, constraints intact; source unaffected |
| A01 | Anonymous/suspended/unverified user; guessed IDs/role claims; invalid membership-kind pair | Deny; no data or writes; auditable |
| A02 | A/B artisan search, product, consent, inventory, ledger, media URL read/write swaps | Only own records; 403/404, no existence leak; composite FK rejects mismatched join |
| A03 | Buyer A accesses B order, address, basket and invoice; guessed organisation ID | Deny direct and nested access, same response shape |
| A04 | Trade approval missing; retail user tries wholesale price list; trade user changes assignment | Deny and no wholesale price in public JSON/SSR |
| A05 | Warehouse/ops tries financial approvals, role change, audit modification | Deny; warehouse sees required stock only |
| A06 | User adds membership or grants admin to self; role revoked during session | Deny privileged action, immediate session invalidation |
| A07 | Password creation/reset, long input, reused/expired token, repeated attempts | Correct hash; generic response; single-use, rate limit, no account enumeration or secret output |
| A08 | Session fixation, stale/forged cookie, cross-origin POST, CSRF, logout | Rotation, secure cookie flags, idle/absolute timeout, revocation and denial |
| A09 | Injection strings in filter, order-by, record IDs; mass assignment; malformed JSON | Parameterized queries, allowlist, safe error, no effect |
| A10 | Upload malicious mime, traversal, oversized file, cross-tenant media, withdrawn consent | Deny; private access; only verified consented public projection |
| I01 | Two simultaneous last-unit/one-of-one reservation attempts, repeated request | One success exactly, one rejection; no duplicate movement or negative balance |
| I02 | Duplicate original via second variant/lot, mismatch owner/consignment, rejected QC | Deny; no new stock/link or movement |
| I03 | Cancel/expire reservation twice; failed transaction halfway | Exactly one release; atomic rollback; ledger reconciles |
| F01 | Alter price/currency/commission in client; quantity/discount/tax out of range | Recompute from server; reject tampering; snapshot immutable |
| F02 | Cross-artisan allocation/ledger/reversal; duplicate reversal; batch same entry twice | Deny; no unbalanced or duplicate amounts; currency identity enforced |
| F03 | Same preparer and approver; edit issued entry; delete audit/ledger | Denied; audit append only; historical records unchanged |
| F04 | Any real checkout/payment/payout/outbox dispatch via direct request | Fail closed; no external calls |
| R01 | Existing public seven collections, noindex, disabled commerce | Still read-only, 17 demo pieces, art upcoming; no UI/backend regressions |

Static preflight script checks proposal structure, ordering, no qualified cross-schema DDL and paired rollback; it CANNOT validate engine-specific syntax, grants, SQL execution, auth, concurrency or actual isolation. No DB execution in Stage 4A.

## Stage 4A master brief extension (revised schema — supersedes commission assumptions)

| ID | Test | Required result |
|---|---|---|
| S01 | Supplier application pending, submission forged as approved, agreement missing/wrong version | No activation, commerce or publication; admin decision and exact accepted revision only |
| S02 | Supplier A reads B's verification/profile/price agreement/payment/document/private manufacturing costs by guessed IDs, list/search/export | Denied in direct API, SSR, file paths, counts, notifications and exports; no identity/financial leak |
| S03 | Approved supplier forces product publish/update wholesale tier, stock receipt/fulfilment or payout mutation | Denied with evidence, no rows changed |
| S04 | Inspect all supplier portal HTML/SSR JSON/API DTOs, notifications, PDF/CSV, private file links, error paths and cache | No private selling price, gross, markup, margin, customer identity, import cost, other supplier data or confidential internal discount/financial history; ordinary advertised public retail visible |
| S05 | Supplier A/B same SKU/product name, mixed customer order and multi-supplier consolidated shipment | Each sees only own qty, receipt status, fixed supplier earnings; no mixed shipment financial aggregates or customer PII |
| S06 | Approved supplier suspended mid-session, role revoked, MFA missing/admin step-up rejected | Deny immediately, no privileged action, no leaked secrets |
| S07 | Private verification/bank fields in uploads, public file URLs, backup/export/logs, path traversal | Private scoped storage/encrypted sensitive fields, redacted logs, no public access, no secrets in code |
| C01 | Supplier minimum vs approved fixed price, signed outdated agreement and overlapping terms | Reject invalid/missing approval and overlap; historical fixed snapshot unchanged |
| C02 | Multi-supplier import with multiple dispatch and partial receipts; duplicate receipt plus over-receipt | Quantity conservation/idempotency, line/supplier ownership FK, no stock pre-QC |
| C03 | Discrepancy missing/damaged goods + independent approval; stock declared overseas | No UK availability until receipt QC, audit preserved |
| C04 | Quantity/weight/volume/value/direct/manual cost allocation incl odd penny; bad zero or mixed currency basis | Exact whole-expense reconciliation; deterministic residual; reject bad basis; privileged manual audit |
| C05 | Source and reporting FX, recoverable VAT vs nonrecoverable, missing origin/classification evidence | Exact conversion/current approved snapshot; tax recoverable separate; unverified classifications prevent finalized costing |
| C06 | Estimate → actual → adjustment and later historical sale; partial unit COGS | Old snapshot unchanged, exact lot cost conservation; variance separately approved |
| C07 | Markup vs gross margin/target 100%, fixed profit/manual, wholesale tier/effective dates, promotion or tax | Server-calculated precise pricing, invalid/overlap rejection; tax evidence, below-cost denied absent audited distinct approver |
| C08 | Change retail/wholesale price after agreement; sell same stock type at varied rates | Identical agreed supplier unit earnings, no customer sale figure disclosed |
| C09 | Purchase receipt and later sale vs consignment sale; duplicate receipt/earn event and returns | Outright earning once on agreed accepted purchase; consignment earning once on eligible sale; partial returns/reversal bounded and linked |
| C10 | Mixed-supplier order line split over lots; cost/lot/currency swap; parallel artwork sale | Exact quantity, owner, agreement, cost and currency snapshots; composite FKs reject mismatch; last unit single success |
| C11 | Supplier settlement partial payment or duplicate reference; overpayment and journal imbalance | Reject duplicates/overpayment, independent approvals, journal debit=credit per currency; demo only |
| C12 | Finance role tries cross-scope settlement, unauthorized commercial export, editing issued business records | Deny; redacted audit, immutable ledger/linked reversals |
| C13 | English/Sinhala/Tamil forms/errors/stock/sales/settlement on mobile/tablet/desktop | Correct locale and scoped DTO; reviewed legal/financial translations before real data |
| C14 | Upload artwork original duplicate in another variant or lot; tamper source provenance/consent | Product-level serialized lock, one sellable unit, evidence/private cert, no fictional artwork |
| C15 | Attempt live order/payment/payout/notification via direct endpoint, seeded real/non-demo records | No external calls/real transactions; fail closed, approved synthetic fixtures only |

Static-only reference arithmetic suite: python docs/database/check_costing_examples.py; 12 tests, no driver/SQL/runtime calls. Illustrative integer/rational examples exercise allocation and target price methods only. Actual app tests above are pending. Original F01 commission language is superseded by fixed agreed supplier unit price and expense/FX/currency checks.
