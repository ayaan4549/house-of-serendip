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
