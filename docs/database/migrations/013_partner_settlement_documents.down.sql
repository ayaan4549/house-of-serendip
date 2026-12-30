-- Reverses 013. Never run automatically; only after a backup, and only if no remittance or payout has been recorded.
DROP TABLE artisan_payouts;
DROP TABLE partner_remittance_items;
DROP TABLE partner_remittances;
ALTER TABLE operations_partner DROP FOREIGN KEY partner_agreement_doc;
DROP TABLE business_documents;
DROP TABLE operations_partner;
ALTER TABLE settlement_batches MODIFY status ENUM('draft','review','approved-demo','approved','paid') NOT NULL DEFAULT 'draft';
