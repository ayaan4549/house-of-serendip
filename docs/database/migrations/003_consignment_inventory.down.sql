-- REVIEW ONLY: revised unexecuted Stage 4A baseline; dedicated empty staging schema only.
-- Destructive to these tables: empty/synthetic only; never real history. Export first, stop writes.
DROP TABLE promotion_versions;
DROP TABLE supplier_stock_declarations;
DROP TABLE pricing_decisions;
DROP TABLE stock_discrepancies;
DROP TABLE stock_counts;
DROP TABLE lot_cost_versions;
DROP TABLE artwork_stock_units;
DROP TABLE inventory_movements;
DROP TABLE lot_balances;
DROP TABLE inventory_lots;
DROP TABLE goods_receipt_lines;
DROP TABLE goods_receipts;
DROP TABLE expense_allocations;
DROP TABLE import_expenses;
DROP TABLE import_cost_versions;
DROP TABLE import_tax_decisions;
DROP TABLE fx_rate_snapshots;
DROP TABLE import_documents;
DROP TABLE import_shipment_lines;
DROP TABLE import_shipments;
DROP TABLE inbound_shipments;
DROP TABLE consignments;
DROP TABLE locations;
DROP TABLE supplier_price_agreements;
DROP TABLE agreement_acceptances;
DROP TABLE agreement_versions;
