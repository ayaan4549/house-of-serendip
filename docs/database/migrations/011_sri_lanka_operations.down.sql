-- Reverses 011. Deletes identity, recovery, collection, expense and remuneration records: owner approval required.
DROP TABLE partner_remuneration;
DROP TABLE ops_expenses;
DROP TABLE goods_collection_lines;
DROP TABLE goods_collections;
ALTER TABLE import_shipments DROP COLUMN origin, DROP COLUMN transport_mode, DROP COLUMN collection_deadline, DROP COLUMN planned_dispatch,
  DROP COLUMN eta, DROP COLUMN forwarder, DROP COLUMN cartons, DROP COLUMN gross_weight_g, DROP COLUMN packing_note;
ALTER TABLE locations DROP COLUMN country, DROP COLUMN address, DROP COLUMN active;
DROP TABLE assisted_recoveries;
DROP TABLE artisan_recovery_codes;
DROP TABLE artisan_identities;
ALTER TABLE auth_challenges MODIFY purpose ENUM('verify-email','reset-password') NOT NULL;
DELETE FROM roles WHERE code IN ('sl_head','sl_officer');
