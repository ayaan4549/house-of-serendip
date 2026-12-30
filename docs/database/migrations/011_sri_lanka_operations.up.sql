-- 011: Sri Lanka operations roles, assisted artisan onboarding with NIC sign-in, account recovery,
-- goods collection and local inspection, local expenses. Additive only; existing accounts unchanged.
INSERT IGNORE INTO roles (code) VALUES ('sl_head'), ('sl_officer');

-- Artisan accounts may have no email; customers and staff keep email sign-in (enforced in code).
ALTER TABLE accounts MODIFY email VARCHAR(254) NULL;
ALTER TABLE auth_challenges MODIFY purpose ENUM('verify-email','reset-password','activate','staff-invite','assisted-recovery') NOT NULL;

-- Identity data for artisans. NIC and date of birth are encrypted (AES-256-GCM); sign-in uses a keyed
-- HMAC of the normalised NIC (UNIQUE, so equivalent old/new formats cannot create a second account).
CREATE TABLE artisan_identities (
  account_id CHAR(36) PRIMARY KEY, organisation_id CHAR(36) NOT NULL UNIQUE,
  nic_lookup BINARY(32) NOT NULL UNIQUE, nic_enc VARCHAR(200) NOT NULL, nic_hint CHAR(3) NOT NULL,
  dob_enc VARCHAR(200) NOT NULL, full_name VARCHAR(180) NOT NULL, mobile VARCHAR(40) NULL,
  address_enc TEXT NULL, district VARCHAR(100) NULL, province VARCHAR(60) NULL,
  registration_channel ENUM('assisted','self') NOT NULL, registered_by CHAR(36) NULL,
  registered_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  identity_status ENUM('unverified','verified','rejected') NOT NULL DEFAULT 'unverified',
  verified_by CHAR(36) NULL, verified_at DATETIME(6) NULL, verification_method VARCHAR(60) NULL, verification_note VARCHAR(500) NULL,
  consent_at DATETIME(6) NULL, consent_method ENUM('self','assisted') NULL, consent_witness CHAR(36) NULL, consent_version VARCHAR(40) NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id), FOREIGN KEY (organisation_id) REFERENCES organisations(id),
  FOREIGN KEY (registered_by) REFERENCES accounts(id), FOREIGN KEY (verified_by) REFERENCES accounts(id),
  FOREIGN KEY (consent_witness) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE artisan_recovery_codes (
  id CHAR(36) PRIMARY KEY, account_id CHAR(36) NOT NULL, code_hash BINARY(32) NOT NULL UNIQUE,
  batch_id CHAR(36) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), used_at DATETIME(6) NULL,
  INDEX (account_id, used_at), FOREIGN KEY (account_id) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Assisted recovery needs a second, independent approver (never the requester).
CREATE TABLE assisted_recoveries (
  id CHAR(36) PRIMARY KEY, account_id CHAR(36) NOT NULL, requested_by CHAR(36) NOT NULL,
  identity_check VARCHAR(120) NOT NULL, request_note VARCHAR(500) NULL,
  status ENUM('pending','approved','rejected','completed','expired') NOT NULL DEFAULT 'pending',
  decided_by CHAR(36) NULL, decided_at DATETIME(6) NULL, decision_note VARCHAR(500) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT recovery_independent_approval CHECK (decided_by IS NULL OR decided_by <> requested_by),
  INDEX (status, created_at), FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (requested_by) REFERENCES accounts(id), FOREIGN KEY (decided_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Collection centres reuse the existing locations table (UK warehouse locations stay country GB).
ALTER TABLE locations ADD COLUMN country CHAR(2) NOT NULL DEFAULT 'GB', ADD COLUMN address VARCHAR(300) NULL,
  ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1;

-- Monthly shipment schedules are the existing UK import shipments, extended (no second shipment system).
ALTER TABLE import_shipments
  ADD COLUMN origin ENUM('uk','sri-lanka-operations') NOT NULL DEFAULT 'uk',
  ADD COLUMN transport_mode ENUM('air','sea') NULL, ADD COLUMN collection_deadline DATE NULL,
  ADD COLUMN planned_dispatch DATE NULL, ADD COLUMN eta DATE NULL, ADD COLUMN forwarder VARCHAR(160) NULL,
  ADD COLUMN cartons INT UNSIGNED NULL, ADD COLUMN gross_weight_g BIGINT UNSIGNED NULL, ADD COLUMN packing_note VARCHAR(500) NULL;

-- Goods received from artisans at a Sri Lanka collection centre, inspected, labelled, then allocated to a shipment.
-- Sri Lanka stock lives only here; UK storefront stock comes only from UK receiving (inventory_lots).
CREATE TABLE goods_collections (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, location_id CHAR(36) NOT NULL, import_id CHAR(36) NULL,
  collected_by CHAR(36) NOT NULL, collected_on DATE NOT NULL, note VARCHAR(500) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (artisan_id, collected_on), FOREIGN KEY (artisan_id) REFERENCES organisations(id),
  FOREIGN KEY (location_id) REFERENCES locations(id), FOREIGN KEY (import_id) REFERENCES import_shipments(id),
  FOREIGN KEY (collected_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE goods_collection_lines (
  id CHAR(36) PRIMARY KEY, collection_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, label_code VARCHAR(20) NOT NULL UNIQUE,
  expected_qty INT UNSIGNED NOT NULL, quantity INT UNSIGNED NOT NULL, damaged_qty INT UNSIGNED NOT NULL DEFAULT 0,
  passed_qty INT UNSIGNED NULL, failed_qty INT UNSIGNED NULL, inspected_by CHAR(36) NULL, inspected_at DATETIME(6) NULL,
  inspection_note VARCHAR(500) NULL, shipped_qty INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT collection_received_le_expected CHECK (quantity <= expected_qty),
  CONSTRAINT collection_damaged_le_received CHECK (damaged_qty <= quantity),
  CONSTRAINT collection_inspection_total CHECK (passed_qty IS NULL OR passed_qty + failed_qty = quantity - damaged_qty),
  CONSTRAINT collection_shipped_le_passed CHECK (shipped_qty <= COALESCE(passed_qty, 0)),
  INDEX (variant_id), FOREIGN KEY (collection_id) REFERENCES goods_collections(id), FOREIGN KEY (variant_id) REFERENCES variants(id),
  FOREIGN KEY (inspected_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Local operational expenses: recorded in LKR or GBP, approved by a different person, then posted once,
-- either to a shipment's landed costs or to business expenses (posted_ref is unique: no double posting).
CREATE TABLE ops_expenses (
  id CHAR(36) PRIMARY KEY, category VARCHAR(60) NOT NULL, description VARCHAR(300) NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0), currency CHAR(3) NOT NULL, gbp_minor BIGINT NULL, fx_rate_id CHAR(36) NULL,
  incurred_on DATE NOT NULL, receipt_ref VARCHAR(120) NULL, receipt_media_id CHAR(36) NULL, import_id CHAR(36) NULL,
  status ENUM('submitted','approved','rejected') NOT NULL DEFAULT 'submitted',
  recorded_by CHAR(36) NOT NULL, approved_by CHAR(36) NULL, approved_at DATETIME(6) NULL, decision_note VARCHAR(300) NULL,
  posted_to ENUM('shipment','finance') NULL, posted_ref CHAR(36) NULL UNIQUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT ops_expense_currency CHECK (currency IN ('LKR','GBP')),
  CONSTRAINT ops_expense_independent_approval CHECK (approved_by IS NULL OR approved_by <> recorded_by),
  INDEX (incurred_on), INDEX (status), FOREIGN KEY (recorded_by) REFERENCES accounts(id), FOREIGN KEY (approved_by) REFERENCES accounts(id),
  FOREIGN KEY (import_id) REFERENCES import_shipments(id), FOREIGN KEY (fx_rate_id) REFERENCES fx_rate_snapshots(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Operations partner remuneration: recorded and approved by the UK owner only. Nothing is calculated or paid automatically.
CREATE TABLE partner_remuneration (
  id CHAR(36) PRIMARY KEY, kind ENUM('management-fee','shipment-coordination','approved-expense-reimbursement','other') NOT NULL,
  description VARCHAR(300) NOT NULL, amount_minor BIGINT NOT NULL CHECK (amount_minor > 0), currency CHAR(3) NOT NULL,
  period_label VARCHAR(40) NULL, import_id CHAR(36) NULL, status ENUM('recorded','approved','paid') NOT NULL DEFAULT 'recorded',
  recorded_by CHAR(36) NOT NULL, approved_by CHAR(36) NULL, approved_at DATETIME(6) NULL,
  payment_ref VARCHAR(120) NULL, paid_at DATETIME(6) NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (status), FOREIGN KEY (recorded_by) REFERENCES accounts(id), FOREIGN KEY (approved_by) REFERENCES accounts(id),
  FOREIGN KEY (import_id) REFERENCES import_shipments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
