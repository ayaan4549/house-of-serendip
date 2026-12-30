-- Website content management, editorial history and the standard role catalogue.
INSERT INTO roles (code) VALUES ('owner'),('staff'),('warehouse'),('finance'),('supplier'),('retail'),('wholesale');

CREATE TABLE site_content (
  content_key VARCHAR(80) NOT NULL, locale ENUM('en','si','ta') NOT NULL DEFAULT 'en',
  draft_value MEDIUMTEXT NULL, published_value MEDIUMTEXT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by CHAR(36) NOT NULL, updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  published_by CHAR(36) NULL, published_at DATETIME(6) NULL,
  PRIMARY KEY (content_key, locale),
  FOREIGN KEY (updated_by) REFERENCES accounts(id), FOREIGN KEY (published_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_content_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  content_key VARCHAR(80) NOT NULL, locale ENUM('en','si','ta') NOT NULL,
  action ENUM('draft','publish','unpublish') NOT NULL, value MEDIUMTEXT NULL, version INT UNSIGNED NOT NULL,
  actor_id CHAR(36) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX (content_key, locale, created_at), FOREIGN KEY (actor_id) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
