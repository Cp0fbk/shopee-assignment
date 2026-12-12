CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (
    stage IN (
      'CONTRACT_SENT',
      'CONTRACT_SIGNED',
      'KYC_DOCS_RECEIVED',
      'KYC_VERIFIED',
      'ACTIVE'
    )
  ),
  stage_entered_at TEXT NOT NULL,
  coordinator_id TEXT NOT NULL REFERENCES users(id),
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_vendors_stage_entered
  ON vendors(stage, stage_entered_at);

CREATE TABLE IF NOT EXISTS vendor_stage_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  previous_stage TEXT CHECK (
    previous_stage IS NULL OR previous_stage IN (
      'CONTRACT_SENT',
      'CONTRACT_SIGNED',
      'KYC_DOCS_RECEIVED',
      'KYC_VERIFIED',
      'ACTIVE'
    )
  ),
  new_stage TEXT NOT NULL CHECK (
    new_stage IN (
      'CONTRACT_SENT',
      'CONTRACT_SIGNED',
      'KYC_DOCS_RECEIVED',
      'KYC_VERIFIED',
      'ACTIVE'
    )
  ),
  changed_by TEXT REFERENCES users(id),
  note TEXT,
  changed_at TEXT NOT NULL,
  CHECK ((previous_stage IS NULL) = (changed_by IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_history_vendor_time
  ON vendor_stage_history(vendor_id, changed_at DESC, id DESC);
