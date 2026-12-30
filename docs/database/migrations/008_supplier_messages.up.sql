-- Two-way messages between House of Serendip and each supplier.
CREATE TABLE supplier_messages (
  id CHAR(36) PRIMARY KEY, artisan_id CHAR(36) NOT NULL, author_id CHAR(36) NOT NULL,
  from_side ENUM('supplier','platform') NOT NULL, body TEXT NOT NULL, read_at DATETIME(6) NULL,
  FOREIGN KEY (artisan_id) REFERENCES artisan_profiles(organisation_id), FOREIGN KEY (author_id) REFERENCES accounts(id),
  INDEX (artisan_id, created_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
