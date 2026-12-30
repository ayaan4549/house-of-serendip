-- Customer refunds (full, partial and delivery) with owner approval, payment evidence and duplicate
-- prevention; and an "archived" status so demonstration suppliers can be retired without deleting them.
CREATE TABLE customer_refunds (
  id CHAR(36) PRIMARY KEY,
  reference VARCHAR(20) NOT NULL UNIQUE,
  order_id CHAR(36) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'GBP',
  kind ENUM('full','partial') NOT NULL,
  goods_minor BIGINT NOT NULL DEFAULT 0 CHECK (goods_minor >= 0),
  delivery_minor BIGINT NOT NULL DEFAULT 0 CHECK (delivery_minor >= 0),
  line_items JSON NOT NULL,
  return_id CHAR(36) NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('requested','approved','paid','rejected','cancelled') NOT NULL DEFAULT 'requested',
  requested_by CHAR(36) NOT NULL,
  decided_by CHAR(36) NULL,
  decided_at DATETIME(6) NULL,
  decision_note VARCHAR(500) NULL,
  paid_by CHAR(36) NULL,
  paid_on DATE NULL,
  payment_method VARCHAR(40) NULL,
  payment_reference VARCHAR(120) NULL,
  evidence_media_id CHAR(36) NULL,
  operation_id CHAR(36) NOT NULL UNIQUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CHECK (goods_minor + delivery_minor > 0),
  CHECK (status <> 'paid' OR (paid_by IS NOT NULL AND paid_on IS NOT NULL AND payment_method IS NOT NULL
                              AND payment_reference IS NOT NULL AND evidence_media_id IS NOT NULL)),
  UNIQUE KEY customer_refunds_payment (payment_method, payment_reference),
  INDEX customer_refunds_order (order_id, status),
  CONSTRAINT customer_refunds_order_fk FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT customer_refunds_return_fk FOREIGN KEY (return_id) REFERENCES returns(id),
  CONSTRAINT customer_refunds_requested_fk FOREIGN KEY (requested_by) REFERENCES accounts(id),
  CONSTRAINT customer_refunds_decided_fk FOREIGN KEY (decided_by) REFERENCES accounts(id),
  CONSTRAINT customer_refunds_paid_fk FOREIGN KEY (paid_by) REFERENCES accounts(id),
  CONSTRAINT customer_refunds_evidence_fk FOREIGN KEY (evidence_media_id) REFERENCES media_assets(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE organisations MODIFY status ENUM('pending','approved','suspended','archived') NOT NULL DEFAULT 'pending';
