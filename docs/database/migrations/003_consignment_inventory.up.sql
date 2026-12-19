-- REVIEW ONLY: not executed by app startup or deploy. Dedicated empty staging schema only.
CREATE TABLE agreement_versions (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, version_number INT UNSIGNED NOT NULL, terms_hash BINARY(32) NOT NULL, currency CHAR(3) NOT NULL, signed_at DATETIME(6), FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), UNIQUE(artisan_id,version_number), UNIQUE(artisan_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE locations (
  id CHAR(36) PRIMARY KEY, code VARCHAR(60) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE consignments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, agreement_id CHAR(36) NOT NULL, status ENUM('draft','in-transit','received','closed') NOT NULL, mode ENUM('demo','verified') NOT NULL DEFAULT 'demo', FOREIGN KEY(artisan_id,agreement_id) REFERENCES agreement_versions(artisan_id,id), UNIQUE(artisan_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inbound_shipments (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, consignment_id CHAR(36) NOT NULL, tracking_ref VARCHAR(160), received_at DATETIME(6), FOREIGN KEY(artisan_id,consignment_id) REFERENCES consignments(artisan_id,id), UNIQUE(artisan_id,consignment_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_lots (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, consignment_id CHAR(36) NOT NULL, shipment_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, location_id CHAR(36) NOT NULL, qc ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending', received_quantity INT UNSIGNED NOT NULL CHECK(received_quantity>0), FOREIGN KEY(artisan_id,consignment_id,shipment_id) REFERENCES inbound_shipments(artisan_id,consignment_id,id), FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), FOREIGN KEY(location_id) REFERENCES locations(id), UNIQUE(artisan_id,id), UNIQUE(id,variant_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lot_balances (
  lot_id CHAR(36) PRIMARY KEY, available_qty INT UNSIGNED NOT NULL DEFAULT 0, reserved_qty INT UNSIGNED NOT NULL DEFAULT 0, sold_qty INT UNSIGNED NOT NULL DEFAULT 0, damaged_qty INT UNSIGNED NOT NULL DEFAULT 0, returned_qty INT UNSIGNED NOT NULL DEFAULT 0, FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_movements (
  id CHAR(36) PRIMARY KEY, lot_id CHAR(36) NOT NULL, operation_id CHAR(36) NOT NULL, sequence_no INT UNSIGNED NOT NULL, quantity INT UNSIGNED NOT NULL CHECK(quantity>0), from_state ENUM('external','available','reserved','sold','damaged','returned') NOT NULL, to_state ENUM('external','available','reserved','sold','damaged','returned') NOT NULL, FOREIGN KEY(lot_id) REFERENCES inventory_lots(id), UNIQUE(operation_id,sequence_no), CHECK(from_state<>to_state), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE artwork_stock_units (
  product_id CHAR(36) PRIMARY KEY, variant_id CHAR(36) NOT NULL UNIQUE, lot_id CHAR(36) NOT NULL UNIQUE, FOREIGN KEY(product_id) REFERENCES artwork_details(product_id), FOREIGN KEY(product_id,variant_id) REFERENCES variants(product_id,id), FOREIGN KEY(lot_id,variant_id) REFERENCES inventory_lots(id,variant_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
