-- 013: Sri Lankan operations partner record, monthly partner remittances, individual artisan payouts in LKR,
-- and secure business documents. Additive only: new tables, one enum value added, no data removed.

-- A settlement can now be "remitted": its funds have gone to the operations partner, but the artisan is NOT paid yet.
ALTER TABLE settlement_batches MODIFY status ENUM('draft','review','approved-demo','approved','remitted','paid') NOT NULL DEFAULT 'draft';

-- The Sri Lankan operations partner. One row. Nothing here is treated as verified or signed until the owner records it.
CREATE TABLE operations_partner (
  id TINYINT UNSIGNED PRIMARY KEY, legal_name VARCHAR(200) NOT NULL, registration_no VARCHAR(60) NULL,
  registered_address VARCHAR(400) NULL, role_summary VARCHAR(500) NULL,
  agreement_status ENUM('draft-pending-signature','signed','terminated') NOT NULL DEFAULT 'draft-pending-signature',
  agreement_document_id CHAR(36) NULL, company_verified TINYINT(1) NOT NULL DEFAULT 0, company_verified_by CHAR(36) NULL,
  company_verified_at DATETIME(6) NULL, company_verification_note VARCHAR(300) NULL,
  bank_name VARCHAR(120) NULL, bank_account_holder VARCHAR(200) NULL, bank_account_last4 CHAR(4) NULL,
  bank_verified TINYINT(1) NOT NULL DEFAULT 0, bank_verified_by CHAR(36) NULL, bank_verified_at DATETIME(6) NULL,
  bank_verification_note VARCHAR(300) NULL, updated_by CHAR(36) NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT partner_single_row CHECK (id = 1),
  FOREIGN KEY (company_verified_by) REFERENCES accounts(id), FOREIGN KEY (bank_verified_by) REFERENCES accounts(id),
  FOREIGN KEY (updated_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO operations_partner (id, legal_name, registration_no, registered_address, role_summary) VALUES
  (1, 'Lakshan Expo Ceylon International (Pvt) Ltd', 'PV00344273',
   'No. 6A 1/1, Pirivena Mawatha, Mount Lavinia, 10370, Sri Lanka',
   'Sri Lankan operations, artisan coordination, quality control, consolidated exports and local artisan payment distribution.');

-- Signed agreements, artisan agreements and completed operational checklists. Files are private (media_blobs).
CREATE TABLE business_documents (
  id CHAR(36) PRIMARY KEY,
  kind ENUM('partner-agreement','artisan-agreement','operational-checklist','other') NOT NULL,
  title VARCHAR(200) NOT NULL, artisan_id CHAR(36) NULL,
  status ENUM('draft','signed','completed','superseded') NOT NULL, signed_on DATE NULL,
  media_id CHAR(36) NOT NULL, letterhead_confirmed TINYINT(1) NOT NULL DEFAULT 0, note VARCHAR(500) NULL,
  uploaded_by CHAR(36) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (kind), INDEX (artisan_id), FOREIGN KEY (artisan_id) REFERENCES organisations(id),
  FOREIGN KEY (media_id) REFERENCES media_assets(id), FOREIGN KEY (uploaded_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE operations_partner ADD CONSTRAINT partner_agreement_doc FOREIGN KEY (agreement_document_id) REFERENCES business_documents(id);

-- One consolidated monthly transfer from House of Serendip to the partner's verified business account.
CREATE TABLE partner_remittances (
  id CHAR(36) PRIMARY KEY, reference VARCHAR(40) NOT NULL UNIQUE, period_month CHAR(7) NOT NULL, currency CHAR(3) NOT NULL DEFAULT 'GBP',
  status ENUM('draft','approved','sent','reconciled','cancelled') NOT NULL DEFAULT 'draft',
  prepared_by CHAR(36) NOT NULL, approved_by CHAR(36) NULL, approved_at DATETIME(6) NULL,
  bank_reference VARCHAR(120) NULL, sent_on DATE NULL, sent_amount_minor BIGINT NULL, evidence_media_id CHAR(36) NULL,
  sent_recorded_by CHAR(36) NULL, reconciled_by CHAR(36) NULL, reconciled_at DATETIME(6) NULL, note VARCHAR(500) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (period_month), INDEX (status),
  FOREIGN KEY (prepared_by) REFERENCES accounts(id), FOREIGN KEY (approved_by) REFERENCES accounts(id),
  FOREIGN KEY (sent_recorded_by) REFERENCES accounts(id), FOREIGN KEY (reconciled_by) REFERENCES accounts(id),
  FOREIGN KEY (evidence_media_id) REFERENCES media_assets(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What a remittance is made of. The primary key means an item can only ever be in one remittance.
CREATE TABLE partner_remittance_items (
  item_type ENUM('settlement','fee','expense') NOT NULL, item_id CHAR(36) NOT NULL, remittance_id CHAR(36) NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0), label VARCHAR(300) NOT NULL,
  PRIMARY KEY (item_type, item_id), INDEX (remittance_id), FOREIGN KEY (remittance_id) REFERENCES partner_remittances(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Each payment the partner makes to an artisan in LKR, with evidence. Verified by a different person in the UK.
-- A settlement only becomes "paid" once verified payouts cover it in full.
CREATE TABLE artisan_payouts (
  id CHAR(36) PRIMARY KEY, settlement_id CHAR(36) NOT NULL, artisan_id CHAR(36) NOT NULL, remittance_id CHAR(36) NOT NULL,
  amount_lkr_minor BIGINT NOT NULL CHECK (amount_lkr_minor > 0), gbp_covered_minor BIGINT NOT NULL CHECK (gbp_covered_minor > 0),
  lkr_per_gbp DECIMAL(12,4) NOT NULL CHECK (lkr_per_gbp > 0),
  method ENUM('bank-transfer','mobile-wallet','cash','cheque') NOT NULL, paid_on DATE NOT NULL,
  transaction_ref VARCHAR(120) NOT NULL, evidence_media_id CHAR(36) NULL,
  status ENUM('recorded','verified','rejected') NOT NULL DEFAULT 'recorded',
  recorded_by CHAR(36) NOT NULL, verified_by CHAR(36) NULL, verified_at DATETIME(6) NULL, decision_note VARCHAR(300) NULL,
  operation_id CHAR(36) NOT NULL UNIQUE, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT payout_independent_check CHECK (verified_by IS NULL OR verified_by <> recorded_by),
  INDEX (settlement_id), INDEX (artisan_id), INDEX (remittance_id), INDEX (status),
  FOREIGN KEY (settlement_id) REFERENCES settlement_batches(id), FOREIGN KEY (artisan_id) REFERENCES organisations(id),
  FOREIGN KEY (remittance_id) REFERENCES partner_remittances(id), FOREIGN KEY (evidence_media_id) REFERENCES media_assets(id),
  FOREIGN KEY (recorded_by) REFERENCES accounts(id), FOREIGN KEY (verified_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
