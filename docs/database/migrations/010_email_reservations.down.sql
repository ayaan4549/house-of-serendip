-- Reverses 010. Deletes email history and settings: owner approval required.
ALTER TABLE orders DROP INDEX orders_expiry, DROP COLUMN expires_at;
DROP TABLE email_outbox;
DROP TABLE email_templates;
DROP TABLE app_settings;
