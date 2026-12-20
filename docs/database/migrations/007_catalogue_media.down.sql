ALTER TABLE artisan_profiles DROP FOREIGN KEY fk_artisan_image, DROP COLUMN image_media_id, DROP COLUMN region_label, DROP COLUMN craft, DROP COLUMN public_slug;
ALTER TABLE products DROP COLUMN updated_at, DROP COLUMN unique_item, DROP COLUMN featured;
DROP TABLE product_details;
DROP TABLE media_blobs;
