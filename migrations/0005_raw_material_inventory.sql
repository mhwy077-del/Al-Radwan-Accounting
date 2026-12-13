CREATE TABLE IF NOT EXISTS inventory_materials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  unit TEXT NOT NULL DEFAULT 'وحدة',
  stock_milli_units INTEGER NOT NULL DEFAULT 0,
  cost_price_fils INTEGER NOT NULL DEFAULT 0,
  low_stock_milli_units INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS material_purchase_items (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  material_id TEXT NOT NULL REFERENCES inventory_materials(id),
  material_name TEXT NOT NULL,
  quantity_milli_units INTEGER NOT NULL CHECK(quantity_milli_units > 0),
  unit_cost_fils INTEGER NOT NULL DEFAULT 0,
  line_total_fils INTEGER NOT NULL CHECK(line_total_fils >= 0)
);
CREATE TABLE IF NOT EXISTS material_movements (
  id TEXT PRIMARY KEY,
  material_id TEXT NOT NULL REFERENCES inventory_materials(id),
  movement_type TEXT NOT NULL CHECK(movement_type IN ('purchase','consumption','adjustment','opening')),
  quantity_delta_milli_units INTEGER NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_material_movements_date ON material_movements(material_id, created_at);
CREATE INDEX IF NOT EXISTS idx_material_purchase_purchase ON material_purchase_items(purchase_id);