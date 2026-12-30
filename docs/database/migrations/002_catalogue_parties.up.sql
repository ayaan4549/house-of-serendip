-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
CREATE TABLE artisan_profiles (
  organisation_id CHAR(36) PRIMARY KEY, display_name VARCHAR(180) NOT NULL, country CHAR(2) NOT NULL DEFAULT 'LK', verification_status VARCHAR(24) NOT NULL, legal_name VARCHAR(180), trading_name VARCHAR(180), brand_name VARCHAR(180), district VARCHAR(100), preferred_language ENUM('en','si','ta') NOT NULL DEFAULT 'en', private_contact JSON, business_registration_ref VARCHAR(120), capabilities TEXT, story TEXT, attribution_consent_at DATETIME(6), FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE customer_profiles (
  organisation_id CHAR(36) PRIMARY KEY, display_name VARCHAR(180) NOT NULL, FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wholesale_profiles (
  organisation_id CHAR(36) PRIMARY KEY, legal_name VARCHAR(180) NOT NULL, approval_status VARCHAR(24) NOT NULL, FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE addresses (
  id CHAR(36) PRIMARY KEY, organisation_id CHAR(36) NOT NULL, address_json JSON NOT NULL, FOREIGN KEY(organisation_id) REFERENCES organisations(id), UNIQUE(organisation_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE media_assets (
  id CHAR(36) PRIMARY KEY, organisation_id CHAR(36) NOT NULL, storage_key VARCHAR(255) NOT NULL UNIQUE, mime_type VARCHAR(100) NOT NULL, sha256 CHAR(64) NOT NULL, byte_size BIGINT UNSIGNED NOT NULL, status VARCHAR(24) NOT NULL, FOREIGN KEY(organisation_id) REFERENCES organisations(id), UNIQUE(organisation_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE consent_revisions (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, media_id CHAR(36) NOT NULL, granted_at DATETIME(6) NOT NULL, withdrawn_at DATETIME(6), scope VARCHAR(180) NOT NULL, FOREIGN KEY(artisan_id,media_id) REFERENCES media_assets(organisation_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE collections (
  id CHAR(36) PRIMARY KEY, slug VARCHAR(120) NOT NULL UNIQUE, sort_order INT UNSIGNED NOT NULL, status ENUM('draft','upcoming','published','archived') NOT NULL, hero_id CHAR(36), FOREIGN KEY(hero_id) REFERENCES media_assets(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE collection_translations (
  collection_id CHAR(36) NOT NULL, locale ENUM('en','si','ta') NOT NULL, title VARCHAR(180) NOT NULL, introduction TEXT NOT NULL, description TEXT NOT NULL, image_alt VARCHAR(255), PRIMARY KEY(collection_id,locale), FOREIGN KEY(collection_id) REFERENCES collections(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE products (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, collection_id CHAR(36) NOT NULL, slug VARCHAR(160) NOT NULL UNIQUE, status ENUM('draft','submitted','under-review','changes-requested','approved','rejected','awaiting-stock','published','unpublished','archived') NOT NULL DEFAULT 'draft', mode ENUM('demo','verified') NOT NULL DEFAULT 'demo', FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), FOREIGN KEY(collection_id) REFERENCES collections(id), UNIQUE(artisan_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_translations (
  product_id CHAR(36) NOT NULL, locale ENUM('en','si','ta') NOT NULL, title VARCHAR(180) NOT NULL, description TEXT NOT NULL, PRIMARY KEY(product_id,locale), FOREIGN KEY(product_id) REFERENCES products(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE variants (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, sku VARCHAR(100) NOT NULL UNIQUE, attributes JSON NOT NULL, weight_g BIGINT UNSIGNED, length_mm INT UNSIGNED, width_mm INT UNSIGNED, height_mm INT UNSIGNED, FOREIGN KEY(artisan_id,product_id) REFERENCES products(artisan_id,id), UNIQUE(artisan_id,id), UNIQUE(product_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_media (
  product_id CHAR(36) NOT NULL, artisan_id CHAR(36) NOT NULL, media_id CHAR(36) NOT NULL, sort_order INT UNSIGNED NOT NULL, PRIMARY KEY(product_id,media_id), FOREIGN KEY(artisan_id,product_id) REFERENCES products(artisan_id,id), FOREIGN KEY(artisan_id,media_id) REFERENCES media_assets(organisation_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE artwork_details (
  product_id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, medium VARCHAR(120) NOT NULL, support VARCHAR(80) NOT NULL, width_mm INT UNSIGNED NOT NULL, height_mm INT UNSIGNED NOT NULL, depth_mm INT UNSIGNED, framing VARCHAR(40) NOT NULL, edition_size INT UNSIGNED NOT NULL, edition_group CHAR(36) NOT NULL, edition_number INT UNSIGNED NOT NULL, certificate_ref VARCHAR(160) UNIQUE, certificate_media_id CHAR(36), verification_status VARCHAR(24) NOT NULL, FOREIGN KEY(artisan_id,product_id) REFERENCES products(artisan_id,id), FOREIGN KEY(artisan_id,certificate_media_id) REFERENCES media_assets(organisation_id,id), UNIQUE(edition_group,edition_number), CHECK(width_mm>0 AND height_mm>0 AND edition_number BETWEEN 1 AND edition_size), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE price_lists (
  id CHAR(36) PRIMARY KEY, channel ENUM('retail','wholesale') NOT NULL, currency CHAR(3) NOT NULL, name VARCHAR(120) NOT NULL, UNIQUE(id,currency), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE trade_price_access (
  trade_id CHAR(36) NOT NULL, price_list_id CHAR(36) NOT NULL, PRIMARY KEY(trade_id,price_list_id), FOREIGN KEY(trade_id) REFERENCES wholesale_profiles(organisation_id), FOREIGN KEY(price_list_id) REFERENCES price_lists(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE prices (
  id CHAR(36) PRIMARY KEY, variant_id CHAR(36) NOT NULL, price_list_id CHAR(36) NOT NULL, currency CHAR(3) NOT NULL, amount_minor BIGINT NOT NULL CHECK(amount_minor>=0), status ENUM('draft','approved','retired') NOT NULL DEFAULT 'draft', approved_by CHAR(36), approved_at DATETIME(6), FOREIGN KEY(approved_by) REFERENCES accounts(id), min_quantity INT UNSIGNED NOT NULL CHECK(min_quantity>0), valid_from DATETIME(6) NOT NULL, valid_until DATETIME(6), FOREIGN KEY(variant_id) REFERENCES variants(id), FOREIGN KEY(price_list_id,currency) REFERENCES price_lists(id,currency), UNIQUE(variant_id,price_list_id,min_quantity,valid_from), CHECK(valid_until IS NULL OR valid_until>valid_from), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_applications (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, revision INT UNSIGNED NOT NULL, status ENUM('draft','submitted','under-review','additional-information','verified','approved','rejected','suspended','archived') NOT NULL DEFAULT 'draft', application_snapshot JSON NOT NULL, submitted_at DATETIME(6), FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), UNIQUE(artisan_id,id), UNIQUE(artisan_id,revision), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_verification_documents (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, application_id CHAR(36) NOT NULL, media_id CHAR(36) NOT NULL, document_kind VARCHAR(60) NOT NULL, verification_status ENUM('pending','verified','rejected') NOT NULL, retention_until DATE, FOREIGN KEY(artisan_id,application_id) REFERENCES supplier_applications(artisan_id,id), FOREIGN KEY(artisan_id,media_id) REFERENCES media_assets(organisation_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_application_events (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, application_id CHAR(36) NOT NULL, actor_id CHAR(36) NOT NULL, previous_status VARCHAR(32), next_status VARCHAR(32) NOT NULL, reason TEXT, FOREIGN KEY(artisan_id,application_id) REFERENCES supplier_applications(artisan_id,id), FOREIGN KEY(actor_id) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_product_submissions (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, revision INT UNSIGNED NOT NULL, proposed_minor BIGINT NOT NULL CHECK(proposed_minor>=0), currency CHAR(3) NOT NULL, declared_quantity INT UNSIGNED NOT NULL, proposed_details JSON NOT NULL, status ENUM('draft','submitted','under-review','changes-requested','approved','rejected') NOT NULL DEFAULT 'draft', FOREIGN KEY(artisan_id,product_id) REFERENCES products(artisan_id,id), FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), FOREIGN KEY(product_id,variant_id) REFERENCES variants(product_id,id), UNIQUE(artisan_id,id), UNIQUE(variant_id,revision), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_approval_events (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, submission_id CHAR(36) NOT NULL, actor_id CHAR(36) NOT NULL, decision VARCHAR(32) NOT NULL, reason TEXT, FOREIGN KEY(artisan_id,submission_id) REFERENCES supplier_product_submissions(artisan_id,id), FOREIGN KEY(actor_id) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_payment_profiles (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, encrypted_details VARBINARY(4096) NOT NULL, key_version INT UNSIGNED NOT NULL, verification_status VARCHAR(24) NOT NULL, FOREIGN KEY(artisan_id) REFERENCES artisan_profiles(organisation_id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supplier_private_costs (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, variant_id CHAR(36) NOT NULL, cost_minor BIGINT NOT NULL CHECK(cost_minor>=0), currency CHAR(3) NOT NULL, FOREIGN KEY(artisan_id,variant_id) REFERENCES variants(artisan_id,id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
