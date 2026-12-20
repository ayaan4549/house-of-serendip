-- PROPOSAL ONLY. DO NOT EXECUTE. Requires separate migration approval and
-- reviewed 001-004 baseline applied to a dedicated empty synthetic database.
-- Existing sessions must be revoked before adding NOT NULL constraints in a nonempty future environment.
ALTER TABLE sessions
  ADD COLUMN csrf_hash BINARY(32) NOT NULL,
  ADD COLUMN mfa_verified_at DATETIME(6) NULL,
  ADD COLUMN membership_organisation_id CHAR(36) NOT NULL,
  ADD CONSTRAINT fk_session_organisation FOREIGN KEY (membership_organisation_id) REFERENCES organisations(id);
ALTER TABLE mfa_credentials ADD COLUMN last_accepted_step BIGINT UNSIGNED NULL;
-- Application uses a separate private derivative key; original storage_key is never disclosed.
ALTER TABLE media_assets
  ADD COLUMN derivative_storage_key VARCHAR(255) NULL UNIQUE,
  ADD COLUMN derivative_sha256 CHAR(64) NULL,
  ADD COLUMN content_validated_at DATETIME(6) NULL,
  ADD COLUMN malware_scanned_at DATETIME(6) NULL,
  ADD COLUMN moderated_by CHAR(36) NULL,
  ADD COLUMN moderated_at DATETIME(6) NULL,
  ADD CONSTRAINT fk_media_moderator FOREIGN KEY (moderated_by) REFERENCES accounts(id);
