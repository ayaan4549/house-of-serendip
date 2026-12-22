-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
CREATE TABLE agreement_versions (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, version_number INT UNSIGNED NOT NULL, terms_hash BINARY(32) NOT NULL, currency CHAR(3) NOT NULL, signed_at DATETIME(6), arrangement ENUM('consignment','purchase') NOT NULL DEFAULT 'consignment', effective_from DATE NOT NULL, effective_until DATE, terms_document_id CHAR(36), terms_snapshot JSON NOT NULL, CHECK(effective_until IS NULL OR effective_until>=effective_from), FOREIGN KEY(artisan_id,terms_document_id) REFERENCES media_assets(organisation_id,id), UNIQUE(artisan_id,id,currency), FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), UNIQUE(artisan_id,version_number), UNIQUE(artisan_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE agreement_acceptances (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, agreement_id CHAR(36) NOT NULL, actor_id CHAR(36) NOT NULL, accepted_at DATETIME(6) NOT NULL, accepted_hash BINARY(32) NOT NULL, side ENUM('supplier','platform') NOT NULL, FOREIGN KEY(artisan_id,agreement_id) REFERENCES agreement_versions(artisan_id,id), FOREIGN KEY(actor_id) REFERENCES accounts(id), UNIQUE(agreement_id,side), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_price_agreements (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, agreement_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, unit_minor BIGINT NOT NULL CHECK(unit_minor>=0), effective_from DATETIME(6) NOT NULL, effective_until DATETIME(6), FOREIGN KEY(artisan_id,agreement_id,currency) REFERENCES agreement_versions(artisan_id,id,currency), FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), UNIQUE(artisan_id,id,currency), UNIQUE(artisan_id,id,currency,variant_id), UNIQUE(artisan_id,id,variant_id,agreement_id), UNIQUE(agreement_id,variant_id,effective_from), CHECK(effective_until IS NULL OR effective_until>effective_from), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE locations (
  id CHAR(36) PRIMARY KEY, code VARCHAR(60) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE consignments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, agreement_id CHAR(36) NOT NULL, status ENUM('draft','in-transit','received','closed') NOT NULL, mode ENUM('demo','verified') NOT NULL DEFAULT 'demo', FOREIGN KEY(artisan_id,agreement_id) REFERENCES agreement_versions(artisan_id,id), UNIQUE(artisan_id,id), UNIQUE(artisan_id,id,agreement_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inbound_shipments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, consignment_id CHAR(36) NOT NULL, tracking_ref VARCHAR(160), received_at DATETIME(6), FOREIGN KEY(artisan_id,consignment_id) REFERENCES consignments(artisan_id,id), UNIQUE(artisan_id,consignment_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_shipments (
  id CHAR(36) PRIMARY KEY, reference VARCHAR(80) NOT NULL UNIQUE, tracking_ref VARCHAR(160), status ENUM('draft','dispatched','in-transit','customs','part-received','received','reconciled') NOT NULL DEFAULT 'draft', reporting_currency CHAR(3) NOT NULL, departure_at DATETIME(6), arrival_at DATETIME(6), UNIQUE(id,reporting_currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_shipment_lines (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, artisan_id CHAR(36) NOT NULL, consignment_id CHAR(36) NOT NULL, shipment_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, declared_quantity INT UNSIGNED NOT NULL CHECK(declared_quantity>0), weight_g BIGINT UNSIGNED, volume_mm3 BIGINT UNSIGNED, commodity_code VARCHAR(20), country_of_origin CHAR(2), origin_evidence_ref VARCHAR(160), classification_status VARCHAR(24) NOT NULL DEFAULT 'pending', FOREIGN KEY(import_id) REFERENCES import_shipments(id), FOREIGN KEY(artisan_id,consignment_id,shipment_id) REFERENCES inbound_shipments(artisan_id,consignment_id,id), FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), UNIQUE(import_id,id), UNIQUE(artisan_id,consignment_id,shipment_id,variant_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_documents (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, media_id CHAR(36) NOT NULL, kind VARCHAR(60) NOT NULL, reference VARCHAR(100), FOREIGN KEY(import_id) REFERENCES import_shipments(id), FOREIGN KEY(media_id) REFERENCES media_assets(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fx_rate_snapshots (
  id CHAR(36) PRIMARY KEY, source_currency CHAR(3) NOT NULL, target_currency CHAR(3) NOT NULL, rate DECIMAL(24,12) NOT NULL CHECK(rate>0), source VARCHAR(180) NOT NULL, effective_at DATETIME(6) NOT NULL, UNIQUE(id,source_currency,target_currency), UNIQUE(source_currency,target_currency,source,effective_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_tax_decisions (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, line_id CHAR(36) NOT NULL, commodity_code VARCHAR(20) NOT NULL, country_of_origin CHAR(2) NOT NULL, preference_basis VARCHAR(120), duty_bps INT UNSIGNED, vat_bps INT UNSIGNED, recoverability_bps INT UNSIGNED CHECK(recoverability_bps<=10000), evidence_ref VARCHAR(200) NOT NULL, verified_by CHAR(36) NOT NULL, verified_at DATETIME(6) NOT NULL, FOREIGN KEY(import_id,line_id) REFERENCES import_shipment_lines(import_id,id), FOREIGN KEY(verified_by) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_cost_versions (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, version_no INT UNSIGNED NOT NULL, currency CHAR(3) NOT NULL, kind ENUM('estimate','actual','adjustment') NOT NULL, status ENUM('draft','review','approved') NOT NULL DEFAULT 'draft', supersedes_id CHAR(36), prepared_by CHAR(36) NOT NULL, approved_by CHAR(36), FOREIGN KEY(import_id,currency) REFERENCES import_shipments(id,reporting_currency), FOREIGN KEY(import_id,supersedes_id) REFERENCES import_cost_versions(import_id,id), FOREIGN KEY(prepared_by) REFERENCES accounts(id), FOREIGN KEY(approved_by) REFERENCES accounts(id), UNIQUE(import_id,id), UNIQUE(import_id,id,currency), UNIQUE(import_id,version_no), CHECK(approved_by IS NULL OR approved_by<>prepared_by), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE import_expenses (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, cost_version_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, source_currency CHAR(3) NOT NULL, source_minor BIGINT NOT NULL CHECK(source_minor>=0), converted_minor BIGINT NOT NULL CHECK(converted_minor>=0), recoverable_minor BIGINT NOT NULL CHECK(recoverable_minor BETWEEN 0 AND converted_minor), fx_id CHAR(36), kind VARCHAR(60) NOT NULL, treatment ENUM('acquisition','operating','selling') NOT NULL, evidence_ref VARCHAR(180), FOREIGN KEY(import_id,cost_version_id,currency) REFERENCES import_cost_versions(import_id,id,currency), FOREIGN KEY(fx_id,source_currency,currency) REFERENCES fx_rate_snapshots(id,source_currency,target_currency), UNIQUE(import_id,cost_version_id,id), CHECK(source_currency=currency OR fx_id IS NOT NULL), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_allocations (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, cost_version_id CHAR(36) NOT NULL, expense_id CHAR(36) NOT NULL, line_id CHAR(36) NOT NULL, amount_minor BIGINT NOT NULL CHECK(amount_minor>=0), method ENUM('quantity','weight','volume','value','direct','manual') NOT NULL, basis_value DECIMAL(24,6), override_reason TEXT, FOREIGN KEY(import_id,cost_version_id,expense_id) REFERENCES import_expenses(import_id,cost_version_id,id), FOREIGN KEY(import_id,line_id) REFERENCES import_shipment_lines(import_id,id), UNIQUE(expense_id,line_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE goods_receipts (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, reference VARCHAR(80) NOT NULL UNIQUE, received_by CHAR(36) NOT NULL, received_at DATETIME(6) NOT NULL, operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(import_id) REFERENCES import_shipments(id), FOREIGN KEY(received_by) REFERENCES accounts(id), UNIQUE(import_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE goods_receipt_lines (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, receipt_id CHAR(36) NOT NULL, shipment_line_id CHAR(36) NOT NULL, received_quantity INT UNSIGNED NOT NULL, damaged_quantity INT UNSIGNED NOT NULL DEFAULT 0, missing_quantity INT UNSIGNED NOT NULL DEFAULT 0, evidence_media_id CHAR(36), FOREIGN KEY(import_id,receipt_id) REFERENCES goods_receipts(import_id,id), FOREIGN KEY(import_id,shipment_line_id) REFERENCES import_shipment_lines(import_id,id), FOREIGN KEY(evidence_media_id) REFERENCES media_assets(id), UNIQUE(import_id,id,shipment_line_id), UNIQUE(receipt_id,shipment_line_id), CHECK(damaged_quantity<=received_quantity), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_lots (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, consignment_id CHAR(36) NOT NULL, shipment_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, location_id CHAR(36) NOT NULL, agreement_id CHAR(36) NOT NULL, supplier_price_id CHAR(36) NOT NULL, import_id CHAR(36) NOT NULL, shipment_line_id CHAR(36) NOT NULL, receipt_line_id CHAR(36) NOT NULL, ownership ENUM('supplier','platform') NOT NULL DEFAULT 'supplier', barcode VARCHAR(100) UNIQUE, FOREIGN KEY(artisan_id,consignment_id,agreement_id) REFERENCES consignments(artisan_id,id,agreement_id), FOREIGN KEY(artisan_id,supplier_price_id,variant_id,agreement_id) REFERENCES supplier_price_agreements(artisan_id,id,variant_id,agreement_id), FOREIGN KEY(artisan_id,consignment_id,shipment_id,variant_id,shipment_line_id) REFERENCES import_shipment_lines(artisan_id,consignment_id,shipment_id,variant_id,id), FOREIGN KEY(import_id,shipment_line_id) REFERENCES import_shipment_lines(import_id,id), FOREIGN KEY(import_id,receipt_line_id,shipment_line_id) REFERENCES goods_receipt_lines(import_id,id,shipment_line_id), UNIQUE(import_id,id), UNIQUE(artisan_id,id,supplier_price_id,ownership), qc ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending', received_quantity INT UNSIGNED NOT NULL CHECK(received_quantity>0), FOREIGN KEY(artisan_id,consignment_id,shipment_id) REFERENCES inbound_shipments(artisan_id,consignment_id,id), FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), FOREIGN KEY(location_id) REFERENCES locations(id), UNIQUE(artisan_id,id), UNIQUE(id,variant_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lot_balances (
  lot_id CHAR(36) PRIMARY KEY, inspection_qty INT UNSIGNED NOT NULL DEFAULT 0, allocated_qty INT UNSIGNED NOT NULL DEFAULT 0, missing_qty INT UNSIGNED NOT NULL DEFAULT 0, withdrawn_qty INT UNSIGNED NOT NULL DEFAULT 0, available_qty INT UNSIGNED NOT NULL DEFAULT 0, reserved_qty INT UNSIGNED NOT NULL DEFAULT 0, sold_qty INT UNSIGNED NOT NULL DEFAULT 0, damaged_qty INT UNSIGNED NOT NULL DEFAULT 0, returned_qty INT UNSIGNED NOT NULL DEFAULT 0, FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_movements (
  id CHAR(36) PRIMARY KEY, lot_id CHAR(36) NOT NULL, operation_id CHAR(36) NOT NULL, sequence_no INT UNSIGNED NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), from_state ENUM('external','inspection','available','reserved','allocated','sold','damaged','missing','returned','withdrawn') NOT NULL, to_state ENUM('external','inspection','available','reserved','allocated','sold','damaged','missing','returned','withdrawn') NOT NULL, FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), UNIQUE(operation_id,sequence_no), CHECK(from_state<>to_state), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE artwork_stock_units (
  product_id CHAR(36) PRIMARY KEY, variant_id CHAR(36) NOT NULL UNIQUE, lot_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(product_id) REFERENCES artwork_details(product_id), FOREIGN KEY(product_id,variant_id) REFERENCES variants(product_id,id), FOREIGN KEY(lot_id,variant_id) REFERENCES inventory_lots(id,variant_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lot_cost_versions (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, lot_id CHAR(36) NOT NULL, cost_version_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, supplier_cost_minor BIGINT NOT NULL CHECK(supplier_cost_minor>=0), supplier_source_currency CHAR(3) NOT NULL, supplier_source_minor BIGINT NOT NULL CHECK(supplier_source_minor>=0), supplier_fx_id CHAR(36), expenses_minor BIGINT NOT NULL CHECK(expenses_minor>=0), recoverable_vat_minor BIGINT NOT NULL CHECK(recoverable_vat_minor>=0), quantity INT UNSIGNED NOT NULL CHECK(quantity>0), approved_at DATETIME(6), FOREIGN KEY(import_id,lot_id) REFERENCES inventory_lots(import_id,id), FOREIGN KEY(import_id,cost_version_id,currency) REFERENCES import_cost_versions(import_id,id,currency), FOREIGN KEY(supplier_fx_id,supplier_source_currency,currency) REFERENCES fx_rate_snapshots(id,source_currency,target_currency), UNIQUE(lot_id,cost_version_id), UNIQUE(lot_id,id,currency), CHECK(supplier_source_currency=currency OR supplier_fx_id IS NOT NULL), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stock_counts (
  id CHAR(36) PRIMARY KEY, lot_id CHAR(36) NOT NULL, counted_qty INT UNSIGNED NOT NULL, counted_by CHAR(36) NOT NULL, reviewed_by CHAR(36), operation_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), FOREIGN KEY(counted_by) REFERENCES accounts(id), FOREIGN KEY(reviewed_by) REFERENCES accounts(id), CHECK(reviewed_by IS NULL OR reviewed_by<>counted_by), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stock_discrepancies (
  id CHAR(36) PRIMARY KEY, import_id CHAR(36) NOT NULL, shipment_line_id CHAR(36) NOT NULL, reason VARCHAR(80) NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), status VARCHAR(24) NOT NULL, evidence_media_id CHAR(36), FOREIGN KEY(import_id,shipment_line_id) REFERENCES import_shipment_lines(import_id,id), FOREIGN KEY(evidence_media_id) REFERENCES media_assets(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pricing_decisions (
  id CHAR(36) PRIMARY KEY, price_id CHAR(36) NOT NULL UNIQUE, lot_id CHAR(36) NOT NULL, lot_cost_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, price_currency CHAR(3) NOT NULL, fx_id CHAR(36), method ENUM('markup','margin','fixed-profit','manual') NOT NULL, target_bps INT UNSIGNED, fixed_profit_minor BIGINT, landed_unit_minor BIGINT NOT NULL CHECK(landed_unit_minor>=0), selling_cost_minor BIGINT NOT NULL CHECK(selling_cost_minor>=0), net_unit_minor BIGINT NOT NULL CHECK(net_unit_minor>=0), sales_tax_bps INT UNSIGNED, tax_evidence_ref VARCHAR(180), override_reason TEXT, prepared_by CHAR(36) NOT NULL, approved_by CHAR(36), FOREIGN KEY(price_id) REFERENCES prices(id), FOREIGN KEY(lot_id,lot_cost_id,currency) REFERENCES lot_cost_versions(lot_id,id,currency), FOREIGN KEY(fx_id,currency,price_currency) REFERENCES fx_rate_snapshots(id,source_currency,target_currency), FOREIGN KEY(prepared_by) REFERENCES accounts(id), FOREIGN KEY(approved_by) REFERENCES accounts(id), CHECK(approved_by IS NULL OR approved_by<>prepared_by), CHECK(currency=price_currency OR fx_id IS NOT NULL), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_stock_declarations (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, quantity INT UNSIGNED NOT NULL, effective_at DATETIME(6) NOT NULL, submitted_by CHAR(36) NOT NULL, FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), FOREIGN KEY(submitted_by) REFERENCES accounts(id), UNIQUE(artisan_id,variant_id,effective_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE promotion_versions (
  id CHAR(36) PRIMARY KEY, price_id CHAR(36) NOT NULL, discount_kind ENUM('percentage','fixed') NOT NULL, discount_minor BIGINT, discount_bps INT UNSIGNED CHECK(discount_bps<=10000), valid_from DATETIME(6) NOT NULL, valid_until DATETIME(6) NOT NULL, approved_by CHAR(36) NOT NULL, reason TEXT NOT NULL, FOREIGN KEY(price_id) REFERENCES prices(id), FOREIGN KEY(approved_by) REFERENCES accounts(id), CHECK(valid_until>valid_from), CHECK((discount_kind='percentage' AND discount_bps IS NOT NULL AND discount_minor IS NULL) OR (discount_kind='fixed' AND discount_minor IS NOT NULL AND discount_minor>=0 AND discount_bps IS NULL)), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

