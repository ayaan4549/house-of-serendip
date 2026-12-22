-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE system_settings;
DROP TABLE mfa_recovery_codes;
DROP TABLE mfa_credentials;
DROP TABLE idempotency_keys;
DROP TABLE audit_events;
DROP TABLE auth_throttles;
DROP TABLE auth_challenges;
DROP TABLE sessions;
DROP TABLE memberships;
DROP TABLE role_permissions;
DROP TABLE permissions;
DROP TABLE roles;
DROP TABLE organisations;
DROP TABLE accounts;
DROP TABLE schema_migrations;
