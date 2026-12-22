DROP TABLE business_expenses;
DROP TABLE order_events;
ALTER TABLE settlement_batches MODIFY status ENUM('draft','review','approved-demo') NOT NULL DEFAULT 'draft';
ALTER TABLE supplier_settlement_payments MODIFY mode ENUM('demo') NOT NULL DEFAULT 'demo';
ALTER TABLE orders DROP COLUMN updated_at, MODIFY mode ENUM('demo') NOT NULL DEFAULT 'demo';
