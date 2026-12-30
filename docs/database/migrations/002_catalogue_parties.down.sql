-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE supplier_private_costs;
DROP TABLE supplier_payment_profiles;
DROP TABLE product_approval_events;
DROP TABLE supplier_product_submissions;
DROP TABLE supplier_application_events;
DROP TABLE supplier_verification_documents;
DROP TABLE supplier_applications;
DROP TABLE prices;
DROP TABLE trade_price_access;
DROP TABLE price_lists;
DROP TABLE artwork_details;
DROP TABLE product_media;
DROP TABLE variants;
DROP TABLE product_translations;
DROP TABLE products;
DROP TABLE collection_translations;
DROP TABLE collections;
DROP TABLE consent_revisions;
DROP TABLE media_assets;
DROP TABLE addresses;
DROP TABLE wholesale_profiles;
DROP TABLE customer_profiles;
DROP TABLE artisan_profiles;
