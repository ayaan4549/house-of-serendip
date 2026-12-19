-- REVIEW ONLY: not executed by app startup or deploy. Dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE outbox;
DROP TABLE settlement_lines;
DROP TABLE settlement_batches;
DROP TABLE ledger_entries;
DROP TABLE sale_allocations;
DROP TABLE commission_versions;
DROP TABLE returns;
DROP TABLE fulfilments;
DROP TABLE order_lines;
DROP TABLE orders;
DROP TABLE trade_quotes;
DROP TABLE reservations;
DROP TABLE basket_lines;
DROP TABLE baskets;
