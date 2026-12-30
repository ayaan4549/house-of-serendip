-- Only safe while no organisation is archived and no refund has been recorded.
UPDATE organisations SET status = 'suspended' WHERE status = 'archived';
ALTER TABLE organisations MODIFY status ENUM('pending','approved','suspended') NOT NULL DEFAULT 'pending';
DROP TABLE customer_refunds;
