-- Durable media (stored in the database so files survive redeploys and are included in DB backups),
-- storefront product details and public maker fields.
CREATE TABLE media_blobs (
  media_id CHAR(36) PRIMARY KEY, bytes MEDIUMBLOB NOT NULL,
  FOREIGN KEY (media_id) REFERENCES media_assets(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_details (
  product_id CHAR(36) NOT NULL, locale ENUM('en','si','ta') NOT NULL DEFAULT 'en',
  short_text VARCHAR(500) NOT NULL, variation TEXT NULL, materials JSON NOT NULL,
  dimensions VARCHAR(255) NULL, colours VARCHAR(255) NULL,
  PRIMARY KEY (product_id, locale), FOREIGN KEY (product_id) REFERENCES products(id),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE products
  ADD COLUMN featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN unique_item BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

ALTER TABLE artisan_profiles
  ADD COLUMN public_slug VARCHAR(80) NULL UNIQUE,
  ADD COLUMN craft VARCHAR(120) NULL,
  ADD COLUMN region_label VARCHAR(180) NULL,
  ADD COLUMN image_media_id CHAR(36) NULL,
  ADD CONSTRAINT fk_artisan_image FOREIGN KEY (image_media_id) REFERENCES media_assets(id);
