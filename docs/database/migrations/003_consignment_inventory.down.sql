-- REVIEW ONLY: not executed by app startup or deploy. Dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE artwork_stock_units;
DROP TABLE inventory_movements;
DROP TABLE lot_balances;
DROP TABLE inventory_lots;
DROP TABLE inbound_shipments;
DROP TABLE consignments;
DROP TABLE locations;
DROP TABLE agreement_versions;
