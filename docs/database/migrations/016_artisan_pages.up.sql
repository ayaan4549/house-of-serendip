-- 016: public artisan pages, written and published only by the Super Admin. Additive: one new table and one new (empty) collection, Clothing.
-- What an artisan types in their own portal is never shown publicly; this record is what visitors see.
-- Permission to be named stays in artisan_profiles.attribution_consent_at; how it was given is kept here.
CREATE TABLE artisan_pages (
  organisation_id CHAR(36) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  craft VARCHAR(120) NOT NULL DEFAULT '',
  region VARCHAR(180) NOT NULL DEFAULT '',
  about TEXT NOT NULL,
  makes TEXT NOT NULL,
  made_in VARCHAR(120) NOT NULL DEFAULT '',
  photo_media_id CHAR(36) NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  consent_note VARCHAR(500) NOT NULL DEFAULT '',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT artisan_pages_org_fk FOREIGN KEY (organisation_id) REFERENCES artisan_profiles(organisation_id),
  CONSTRAINT artisan_pages_photo_fk FOREIGN KEY (photo_media_id) REFERENCES media_assets(id),
  CONSTRAINT artisan_pages_editor_fk FOREIGN KEY (updated_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO collections (id, slug, sort_order, status)
SELECT UUID(), 'clothing', 160, 'upcoming' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM collections c WHERE c.slug = 'clothing');

INSERT INTO collection_translations (collection_id, locale, title, introduction, description, image_alt)
SELECT c.id, 'en', 'Clothing', 'Made to be worn', 'Jackets, shirts and other clothing made, painted or embroidered by hand.', NULL
  FROM collections c WHERE c.slug = 'clothing'
   AND NOT EXISTS (SELECT 1 FROM collection_translations t WHERE t.collection_id = c.id AND t.locale = 'en');
