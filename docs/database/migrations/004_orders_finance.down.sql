-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE supplier_return_adjustments;
DROP TABLE content_revisions;
DROP TABLE notifications;
DROP TABLE supplier_support_requests;
DROP TABLE customer_payment_events;
DROP TABLE order_documents;
DROP TABLE business_journal_lines;
DROP TABLE business_journals;
DROP TABLE supplier_settlement_payments;
DROP TABLE outbox;
DROP TABLE settlement_lines;
DROP TABLE settlement_batches;
DROP TABLE ledger_entries;
DROP TABLE supplier_earning_events;
DROP TABLE sale_commercial_snapshots;
DROP TABLE sale_allocations;
DROP TABLE returns;
DROP TABLE fulfilments;
DROP TABLE order_lines;
DROP TABLE orders;
DROP TABLE trade_quotes;
DROP TABLE reservations;
DROP TABLE basket_lines;
DROP TABLE baskets;
