-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
CREATE TABLE schema_migrations (
  version VARCHAR(40) PRIMARY KEY, checksum CHAR(64) NOT NULL, applied_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE accounts (
  id CHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, password_hash VARCHAR(255), email_verified_at DATETIME(6), status ENUM('pending','active','suspended') NOT NULL DEFAULT 'pending', locale ENUM('en','si','ta') NOT NULL DEFAULT 'en', auth_version INT UNSIGNED NOT NULL DEFAULT 1, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE organisations (
  id CHAR(36) PRIMARY KEY, kind ENUM('platform','artisan','trade','customer') NOT NULL, name VARCHAR(180) NOT NULL, status ENUM('pending','approved','suspended') NOT NULL DEFAULT 'pending', mode ENUM('demo','verified') NOT NULL DEFAULT 'demo', created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roles (
  code VARCHAR(32) PRIMARY KEY, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  code VARCHAR(80) PRIMARY KEY, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
  role_code VARCHAR(32) NOT NULL, permission_code VARCHAR(80) NOT NULL, PRIMARY KEY(role_code,permission_code), FOREIGN KEY(role_code) REFERENCES roles(code), FOREIGN KEY(permission_code) REFERENCES permissions(code), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE memberships (
  account_id CHAR(36) NOT NULL, organisation_id CHAR(36) NOT NULL, role_code VARCHAR(32) NOT NULL, status ENUM('active','revoked') NOT NULL, PRIMARY KEY(account_id,organisation_id,role_code), FOREIGN KEY(account_id) REFERENCES accounts(id), FOREIGN KEY(organisation_id) REFERENCES organisations(id), FOREIGN KEY(role_code) REFERENCES roles(code), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  token_hash BINARY(32) PRIMARY KEY, account_id CHAR(36) NOT NULL, auth_version INT UNSIGNED NOT NULL, idle_expires_at DATETIME(6) NOT NULL, absolute_expires_at DATETIME(6) NOT NULL, revoked_at DATETIME(6), FOREIGN KEY(account_id) REFERENCES accounts(id), INDEX(account_id,revoked_at), CHECK(idle_expires_at <= absolute_expires_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_challenges (
  token_hash BINARY(32) PRIMARY KEY, account_id CHAR(36) NOT NULL, purpose ENUM('verify-email','reset-password') NOT NULL, expires_at DATETIME(6) NOT NULL, used_at DATETIME(6), FOREIGN KEY(account_id) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_throttles (
  key_hash BINARY(32) PRIMARY KEY, attempt_count INT UNSIGNED NOT NULL, window_start DATETIME(6) NOT NULL, blocked_until DATETIME(6), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_events (
  id CHAR(36) PRIMARY KEY, actor_id CHAR(36), organisation_id CHAR(36), action VARCHAR(80) NOT NULL, object_type VARCHAR(64) NOT NULL, object_id CHAR(36), outcome VARCHAR(32) NOT NULL, correlation_id CHAR(36) NOT NULL, details JSON, FOREIGN KEY(actor_id) REFERENCES accounts(id), FOREIGN KEY(organisation_id) REFERENCES organisations(id), INDEX(organisation_id,created_at), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE idempotency_keys (
  organisation_id CHAR(36) NOT NULL, operation VARCHAR(64) NOT NULL, operation_key VARCHAR(128) NOT NULL, request_hash BINARY(32) NOT NULL, response_reference CHAR(36), PRIMARY KEY(organisation_id,operation,operation_key), FOREIGN KEY(organisation_id) REFERENCES organisations(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE mfa_credentials (
  id CHAR(36) PRIMARY KEY, account_id CHAR(36) NOT NULL, credential_kind ENUM('totp','webauthn') NOT NULL, encrypted_secret VARBINARY(2048), public_credential JSON, verified_at DATETIME(6), revoked_at DATETIME(6), FOREIGN KEY(account_id) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE mfa_recovery_codes (
  code_hash BINARY(32) PRIMARY KEY, account_id CHAR(36) NOT NULL, consumed_at DATETIME(6), FOREIGN KEY(account_id) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_settings (
  setting_key VARCHAR(80) PRIMARY KEY, setting_value JSON NOT NULL, updated_by CHAR(36) NOT NULL, FOREIGN KEY(updated_by) REFERENCES accounts(id), created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
