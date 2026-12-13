ALTER TABLE purchases ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash';
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON purchase_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_reference ON inventory_movements(reference_type, reference_id);
