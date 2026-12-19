-- REVIEW ONLY: not executed by app startup or deploy. Dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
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
