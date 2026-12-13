CREATE TABLE IF NOT EXISTS branch_daily_sales (
  id TEXT PRIMARY KEY,
  branch_name TEXT NOT NULL CHECK (branch_name IN ('أبو علندا', 'العبدلي')),
  sale_date TEXT NOT NULL,
  cash_fils INTEGER NOT NULL DEFAULT 0 CHECK (cash_fils >= 0),
  card_fils INTEGER NOT NULL DEFAULT 0 CHECK (card_fils >= 0),
  bank_fils INTEGER NOT NULL DEFAULT 0 CHECK (bank_fils >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(branch_name, sale_date)
);

CREATE INDEX IF NOT EXISTS idx_branch_daily_sales_date
  ON branch_daily_sales(sale_date DESC);
