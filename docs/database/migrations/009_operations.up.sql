-- Real (not demo) orders with payments still disabled, recorded settlement payments, business expenses and order history.
ALTER TABLE orders MODIFY mode ENUM('demo','verified') NOT NULL DEFAULT 'demo',
  ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
ALTER TABLE supplier_settlement_payments MODIFY mode ENUM('demo','recorded') NOT NULL DEFAULT 'demo';
ALTER TABLE settlement_batches MODIFY status ENUM('draft','review','approved-demo','approved','paid') NOT NULL DEFAULT 'draft';

CREATE TABLE order_events (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, status VARCHAR(24) NOT NULL, note VARCHAR(500) NULL, actor_id CHAR(36) NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id), FOREIGN KEY (actor_id) REFERENCES accounts(id), INDEX (order_id, created_at),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_expenses (
  id CHAR(36) PRIMARY KEY, category VARCHAR(60) NOT NULL, description VARCHAR(500) NOT NULL, currency CHAR(3) NOT NULL DEFAULT 'GBP',
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0), incurred_on DATE NOT NULL, recorded_by CHAR(36) NOT NULL,
  FOREIGN KEY (recorded_by) REFERENCES accounts(id), INDEX (incurred_on),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
