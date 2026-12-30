-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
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
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, variant_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), item_snapshot JSON NOT NULL, unit_minor BIGINT NOT NULL CHECK(unit_minor>=0), discount_minor BIGINT NOT NULL CHECK(discount_minor>=0), tax_minor BIGINT NOT NULL CHECK(tax_minor>=0), FOREIGN KEY(order_id,currency) REFERENCES orders(id,currency), FOREIGN KEY(variant_id) REFERENCES variants(id), UNIQUE(id,variant_id), UNIQUE(id,currency), UNIQUE(id,variant_id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fulfilments (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, status VARCHAR(24) NOT NULL, tracking_ref VARCHAR(180), FOREIGN KEY(order_id) REFERENCES orders(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE returns (
  id CHAR(36) PRIMARY KEY, order_line_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), status VARCHAR(24) NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(order_line_id) REFERENCES order_lines(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sale_allocations (
  id CHAR(36) PRIMARY KEY, order_line_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, lot_id CHAR(36) NOT NULL, artisan_id CHAR(36) NOT NULL, supplier_price_id CHAR(36) NOT NULL, ownership ENUM('supplier','platform') NOT NULL, currency CHAR(3) NOT NULL, sale_currency CHAR(3) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), FOREIGN KEY(order_line_id,variant_id,sale_currency) REFERENCES order_lines(id,variant_id,currency), FOREIGN KEY(lot_id,variant_id) REFERENCES inventory_lots(id,variant_id), FOREIGN KEY(artisan_id,lot_id,supplier_price_id,ownership) REFERENCES inventory_lots(artisan_id,id,supplier_price_id,ownership), FOREIGN KEY(artisan_id,supplier_price_id,currency,variant_id) REFERENCES supplier_price_agreements(artisan_id,id,currency,variant_id), UNIQUE(artisan_id,id,currency), UNIQUE(id,lot_id,sale_currency), UNIQUE(artisan_id,id,currency,lot_id,supplier_price_id), UNIQUE(order_line_id,lot_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sale_commercial_snapshots (
  allocation_id CHAR(36) PRIMARY KEY, lot_id CHAR(36) NOT NULL, lot_cost_id CHAR(36) NOT NULL, cost_currency CHAR(3) NOT NULL, sale_currency CHAR(3) NOT NULL, gross_minor BIGINT NOT NULL CHECK(gross_minor>=0), discount_minor BIGINT NOT NULL CHECK(discount_minor>=0), tax_minor BIGINT NOT NULL CHECK(tax_minor>=0), cost_minor BIGINT NOT NULL CHECK(cost_minor>=0), FOREIGN KEY(allocation_id,lot_id,sale_currency) REFERENCES sale_allocations(id,lot_id,sale_currency), FOREIGN KEY(lot_id,lot_cost_id,cost_currency) REFERENCES lot_cost_versions(lot_id,id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_earning_events (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, allocation_id CHAR(36), lot_id CHAR(36) NOT NULL, supplier_price_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, ownership ENUM('supplier','platform') NOT NULL, earned_on DATE NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), agreed_unit_minor BIGINT NOT NULL CHECK(agreed_unit_minor>=0), event_kind ENUM('consignment-sale','purchase-receipt') NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(artisan_id,allocation_id,currency,lot_id,supplier_price_id) REFERENCES sale_allocations(artisan_id,id,currency,lot_id,supplier_price_id), FOREIGN KEY(artisan_id,lot_id,supplier_price_id,ownership) REFERENCES inventory_lots(artisan_id,id,supplier_price_id,ownership), FOREIGN KEY(artisan_id,supplier_price_id,currency,variant_id) REFERENCES supplier_price_agreements(artisan_id,id,currency,variant_id), FOREIGN KEY(lot_id,variant_id) REFERENCES inventory_lots(id,variant_id), UNIQUE(artisan_id,id,currency), UNIQUE(allocation_id), CHECK((event_kind='consignment-sale' AND allocation_id IS NOT NULL AND ownership='supplier') OR (event_kind='purchase-receipt' AND allocation_id IS NULL AND ownership='platform')), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ledger_entries (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, earning_event_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, kind ENUM('earning','deduction','reversal') NOT NULL, signed_minor BIGINT NOT NULL CHECK(signed_minor<>0), reversal_of CHAR(36), operation_id CHAR(36) NOT NULL UNIQUE, approval_ref VARCHAR(100), FOREIGN KEY(artisan_id,earning_event_id,currency) REFERENCES supplier_earning_events(artisan_id,id,currency), UNIQUE(artisan_id,id,currency), FOREIGN KEY(artisan_id,reversal_of,currency) REFERENCES ledger_entries(artisan_id,id,currency), UNIQUE(reversal_of), CHECK((kind='reversal')=(reversal_of IS NOT NULL)), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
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

CREATE TABLE supplier_settlement_payments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, batch_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, amount_minor BIGINT NOT NULL CHECK(amount_minor>0), mode ENUM('demo') NOT NULL DEFAULT 'demo', payment_reference VARCHAR(180) NOT NULL UNIQUE, operation_id CHAR(36) NOT NULL UNIQUE, recorded_by CHAR(36) NOT NULL, FOREIGN KEY(artisan_id,batch_id,currency) REFERENCES settlement_batches(artisan_id,id,currency), FOREIGN KEY(recorded_by) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_journals (
  id CHAR(36) PRIMARY KEY, reference VARCHAR(80) NOT NULL UNIQUE, currency CHAR(3) NOT NULL, mode ENUM('demo') NOT NULL DEFAULT 'demo', status ENUM('draft','approved-demo','reversed-demo') NOT NULL DEFAULT 'draft', approved_by CHAR(36), reversal_of CHAR(36), FOREIGN KEY(approved_by) REFERENCES accounts(id), FOREIGN KEY(reversal_of) REFERENCES business_journals(id), UNIQUE(reversal_of), UNIQUE(id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_journal_lines (
  id CHAR(36) PRIMARY KEY, journal_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, account_code VARCHAR(80) NOT NULL, debit_minor BIGINT NOT NULL DEFAULT 0 CHECK(debit_minor>=0), credit_minor BIGINT NOT NULL DEFAULT 0 CHECK(credit_minor>=0), source_type VARCHAR(60) NOT NULL, source_id CHAR(36) NOT NULL, FOREIGN KEY(journal_id,currency) REFERENCES business_journals(id,currency), CHECK((debit_minor>0 AND credit_minor=0) OR (credit_minor>0 AND debit_minor=0)), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_documents (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, document_number VARCHAR(80) NOT NULL UNIQUE, kind ENUM('invoice','credit','receipt') NOT NULL, snapshot JSON NOT NULL, mode ENUM('demo') NOT NULL DEFAULT 'demo', FOREIGN KEY(order_id) REFERENCES orders(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE customer_payment_events (
  id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, amount_minor BIGINT NOT NULL CHECK(amount_minor>0), kind ENUM('simulated-payment','simulated-refund') NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(order_id,currency) REFERENCES orders(id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_support_requests (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, request_kind ENUM('support','dispute','stock-withdrawal') NOT NULL, subject VARCHAR(180) NOT NULL, details TEXT NOT NULL, status VARCHAR(24) NOT NULL, FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id CHAR(36) PRIMARY KEY, organisation_id CHAR(36) NOT NULL, message_key VARCHAR(80) NOT NULL, safe_parameters JSON NOT NULL, read_at DATETIME(6), FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE content_revisions (
  id CHAR(36) PRIMARY KEY, page_key VARCHAR(100) NOT NULL, locale ENUM('en','si','ta') NOT NULL, version_no INT UNSIGNED NOT NULL, content JSON NOT NULL, status ENUM('draft','published','archived') NOT NULL, author_id CHAR(36) NOT NULL, FOREIGN KEY(author_id) REFERENCES accounts(id), UNIQUE(page_key,locale,version_no), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_return_adjustments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, earning_event_id CHAR(36) NOT NULL, return_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), amount_minor BIGINT NOT NULL CHECK(amount_minor>=0), approved_by CHAR(36) NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(artisan_id,earning_event_id,currency) REFERENCES supplier_earning_events(artisan_id,id,currency), FOREIGN KEY(return_id) REFERENCES returns(id), FOREIGN KEY(approved_by) REFERENCES accounts(id), UNIQUE(earning_event_id,return_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

