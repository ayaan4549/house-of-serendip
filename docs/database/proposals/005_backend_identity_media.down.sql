-- PROPOSAL ONLY. DO NOT EXECUTE. Destructive rollback; requires isolated
-- restore plan, owner approval, revocation and assessment of data loss.
ALTER TABLE media_assets DROP FOREIGN KEY fk_media_moderator,
  DROP COLUMN moderated_at, DROP COLUMN moderated_by, DROP COLUMN malware_scanned_at,
  DROP COLUMN content_validated_at, DROP COLUMN derivative_sha256, DROP COLUMN derivative_storage_key;
ALTER TABLE mfa_credentials DROP COLUMN last_accepted_step;
ALTER TABLE sessions DROP FOREIGN KEY fk_session_organisation,
  DROP COLUMN membership_organisation_id, DROP COLUMN mfa_verified_at, DROP COLUMN csrf_hash;
