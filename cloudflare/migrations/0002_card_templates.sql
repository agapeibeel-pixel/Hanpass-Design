CREATE TABLE IF NOT EXISTS card_templates (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  document TEXT NOT NULL,
  revision INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
