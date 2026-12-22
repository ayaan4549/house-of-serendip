-- 010: transactional email (settings, editable templates, delivery history) and unpaid-order expiry.
-- Additive only: new tables, one new column with a backfill for open unpaid orders.
CREATE TABLE app_settings (
  setting_key VARCHAR(60) PRIMARY KEY, value VARCHAR(500) NOT NULL,
  updated_by CHAR(36) NULL, updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (updated_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_templates (
  template_key VARCHAR(60) PRIMARY KEY, subject VARCHAR(200) NOT NULL, body MEDIUMTEXT NOT NULL,
  updated_by CHAR(36) NOT NULL, updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (updated_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_outbox (
  id CHAR(36) PRIMARY KEY, category ENUM('orders','artisan','accounts','security','admin') NOT NULL,
  template_key VARCHAR(60) NOT NULL, recipient VARCHAR(254) NOT NULL, subject VARCHAR(300) NOT NULL,
  status ENUM('sent','failed','skipped') NOT NULL, provider_id VARCHAR(100) NULL, error VARCHAR(500) NULL,
  related_type VARCHAR(40) NULL, related_id CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (created_at), INDEX (status, created_at), INDEX (template_key, recipient, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE orders ADD COLUMN expires_at DATETIME(6) NULL, ADD INDEX orders_expiry (status, expires_at);
UPDATE orders SET expires_at = DATE_ADD(created_at, INTERVAL 72 HOUR) WHERE status = 'awaiting-payment' AND expires_at IS NULL;
