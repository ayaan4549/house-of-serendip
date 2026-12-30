-- Reverses 012. Removes permission grants and job titles: owner approval required.
ALTER TABLE artisan_profiles DROP INDEX artisan_public_ref, DROP COLUMN public_ref;
ALTER TABLE partner_remuneration MODIFY kind ENUM('management-fee','shipment-coordination','approved-expense-reimbursement','other') NOT NULL;
ALTER TABLE supplier_product_submissions DROP FOREIGN KEY submission_submitted_by, DROP COLUMN submitted_by;
ALTER TABLE goods_collection_lines DROP COLUMN storage_bin;
ALTER TABLE goods_collections DROP FOREIGN KEY goods_collection_document, DROP INDEX goods_collection_operation, DROP COLUMN operation_id, DROP COLUMN document_media_id;
ALTER TABLE import_shipments DROP FOREIGN KEY import_collection_location, DROP COLUMN cycle_label, DROP COLUMN collection_location_id, DROP COLUMN instructions;
ALTER TABLE locations DROP COLUMN contact_name, DROP COLUMN opening_hours, DROP COLUMN instructions;
DROP TABLE staff_job_titles;
DROP TABLE staff_permissions;
DELETE FROM roles WHERE code = 'uk_staff';
