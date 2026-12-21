-- 012: configurable staff permissions and job titles, collection-centre details, monthly shipment cycles,
-- duplicate-receiving guard, storage bins, submission authorship, public artisan reference. Additive only.
INSERT IGNORE INTO roles (code) VALUES ('uk_staff');

-- When an account has rows here they replace its role's default permissions (owner always has everything).
CREATE TABLE staff_permissions (
  account_id CHAR(36) NOT NULL, permission VARCHAR(40) NOT NULL, granted_by CHAR(36) NOT NULL,
  granted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (account_id, permission),
  FOREIGN KEY (account_id) REFERENCES accounts(id), FOREIGN KEY (granted_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staff_job_titles (
  account_id CHAR(36) NOT NULL, title VARCHAR(40) NOT NULL, PRIMARY KEY (account_id, title),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE locations ADD COLUMN contact_name VARCHAR(160) NULL, ADD COLUMN opening_hours VARCHAR(200) NULL,
  ADD COLUMN instructions VARCHAR(1000) NULL;

ALTER TABLE import_shipments ADD COLUMN cycle_label VARCHAR(60) NULL, ADD COLUMN collection_location_id CHAR(36) NULL,
  ADD COLUMN instructions VARCHAR(1000) NULL, ADD CONSTRAINT import_collection_location FOREIGN KEY (collection_location_id) REFERENCES locations(id);

-- One form submission can only ever create one receipt.
ALTER TABLE goods_collections ADD COLUMN operation_id CHAR(36) NULL, ADD COLUMN document_media_id CHAR(36) NULL,
  ADD CONSTRAINT goods_collection_operation UNIQUE (operation_id),
  ADD CONSTRAINT goods_collection_document FOREIGN KEY (document_media_id) REFERENCES media_assets(id);
ALTER TABLE goods_collection_lines ADD COLUMN storage_bin VARCHAR(60) NULL;

ALTER TABLE supplier_product_submissions ADD COLUMN submitted_by CHAR(36) NULL,
  ADD CONSTRAINT submission_submitted_by FOREIGN KEY (submitted_by) REFERENCES accounts(id);

ALTER TABLE partner_remuneration MODIFY kind ENUM('management-fee','shipment-coordination','approved-expense-reimbursement','incentive','other') NOT NULL;

-- A public reference artisans can quote (never the NIC).
ALTER TABLE artisan_profiles ADD COLUMN public_ref VARCHAR(16) NULL, ADD CONSTRAINT artisan_public_ref UNIQUE (public_ref);
UPDATE artisan_profiles SET public_ref = CONCAT('HS-', UPPER(SUBSTRING(REPLACE(organisation_id, '-', ''), 1, 8))) WHERE public_ref IS NULL;
