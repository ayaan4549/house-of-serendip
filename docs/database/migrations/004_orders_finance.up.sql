-- REVIEW ONLY: not executed by app startup or deploy. Dedicated empty staging schema only.
CREATE TABLE baskets (
  id CHAR(36) PRIMARY KEY, buyer_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, status VARCHAR(24) NOT NULL, FOREIGN KEY(buyer_id) REFERENCES organisations(id), UNIQUE(buyer_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE basket_lines (
  id CHAR(36) PRIMARY KEY, basket_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), FOREIGN KEY(basket_id) REFERENCES baskets(id), FOREIGN KEY(variant_id) REFERENCES variants(id), UNIQUE(basket_id,variant_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reservations (
  id CHAR(36) PRIMARY KEY, basket_id CHAR(36) NOT NULL, lot_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), expires_at DATETIME(6) NOT NULL, status ENUM('held','released','consumed') NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(basket_id) REFERENCES baskets(id), FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), INDEX(status,expires_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE trade_quotes (
  id CHAR(36) PRIMARY KEY, trade_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, status VARCHAR(24) NOT NULL, revision INT UNSIGNED NOT NULL, quote_snapshot JSON NOT NULL, FOREIGN KEY(trade_id) REFERENCES wholesale_profiles(organisation_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE orders (
  id CHAR(36) PRIMARY KEY, buyer_id CHAR(36) NOT NULL, channel ENUM('retail','wholesale') NOT NULL, currency CHAR(3) NOT NULL, mode ENUM('demo') NOT NULL DEFAULT 'demo', status VARCHAR(24) NOT NULL, address_snapshot JSON NOT NULL, tax_snapshot JSON NOT NULL, shipping_minor BIGINT NOT NULL CHECK(shipping_minor>=0), operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(buyer_id) REFERENCES organisations(id), UNIQUE(id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_lines (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, variant_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), item_snapshot JSON NOT NULL, unit_minor BIGINT NOT NULL CHECK(unit_minor>=0), discount_minor BIGINT NOT NULL CHECK(discount_minor>=0), tax_minor BIGINT NOT NULL CHECK(tax_minor>=0), FOREIGN KEY(order_id,currency) REFERENCES orders(id,currency), FOREIGN KEY(variant_id) REFERENCES variants(id), UNIQUE(id,variant_id), UNIQUE(id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fulfilments (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, status VARCHAR(24) NOT NULL, tracking_ref VARCHAR(180), FOREIGN KEY(order_id) REFERENCES orders(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE returns (
  id CHAR(36) PRIMARY KEY, order_line_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), status VARCHAR(24) NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(order_line_id) REFERENCES order_lines(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE commission_versions (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, valid_from DATETIME(6) NOT NULL, rate_bps INT UNSIGNED NOT NULL CHECK(rate_bps<=10000), terms_hash BINARY(32) NOT NULL, FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), UNIQUE(artisan_id,id), UNIQUE(artisan_id,valid_from), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sale_allocations (
  id CHAR(36) PRIMARY KEY, order_line_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, lot_id CHAR(36) NOT NULL, artisan_id CHAR(36) NOT NULL, terms_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), gross_minor BIGINT NOT NULL CHECK(gross_minor>=0), commission_minor BIGINT NOT NULL CHECK(commission_minor BETWEEN 0 AND gross_minor), FOREIGN KEY(order_line_id,variant_id) REFERENCES order_lines(id,variant_id), FOREIGN KEY(order_line_id,currency) REFERENCES order_lines(id,currency), FOREIGN KEY(lot_id,variant_id) REFERENCES inventory_lots(id,variant_id), FOREIGN KEY(artisan_id,lot_id) REFERENCES inventory_lots(artisan_id,id), FOREIGN KEY(artisan_id,terms_id) REFERENCES commission_versions(artisan_id,id), UNIQUE(artisan_id,id,currency), UNIQUE(order_line_id,lot_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ledger_entries (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, allocation_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, kind ENUM('sale','commission','deduction','reversal') NOT NULL, signed_minor BIGINT NOT NULL CHECK(signed_minor<>0), reversal_of CHAR(36), operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(artisan_id,allocation_id,currency) REFERENCES sale_allocations(artisan_id,id,currency), UNIQUE(artisan_id,id,currency), FOREIGN KEY(artisan_id,reversal_of,currency) REFERENCES ledger_entries(artisan_id,id,currency), UNIQUE(reversal_of), CHECK((kind='reversal')=(reversal_of IS NOT NULL)), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settlement_batches (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, period_start DATE NOT NULL, period_end DATE NOT NULL, status ENUM('draft','review','approved-demo') NOT NULL DEFAULT 'draft', prepared_by CHAR(36) NOT NULL, approved_by CHAR(36), FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), FOREIGN KEY(prepared_by) REFERENCES accounts(id), FOREIGN KEY(approved_by) REFERENCES accounts(id), UNIQUE(artisan_id,id,currency), UNIQUE(artisan_id,currency,period_start,period_end), CHECK(period_end>=period_start AND (approved_by IS NULL OR approved_by<>prepared_by)), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settlement_lines (
  batch_id CHAR(36) NOT NULL, ledger_id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, FOREIGN KEY(artisan_id,batch_id,currency) REFERENCES settlement_batches(artisan_id,id,currency), FOREIGN KEY(artisan_id,ledger_id,currency) REFERENCES ledger_entries(artisan_id,id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE outbox (
  id CHAR(36) PRIMARY KEY, organisation_id CHAR(36) NOT NULL, event_type VARCHAR(80) NOT NULL, payload JSON NOT NULL, status ENUM('pending','disabled') NOT NULL DEFAULT 'disabled', FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
