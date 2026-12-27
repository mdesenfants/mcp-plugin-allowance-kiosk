-- D1 schema for mcp-plugin-allowance-kiosk (compatible with OAF character sheets)

CREATE TABLE IF NOT EXISTS oaf_entities (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'character',
  name TEXT NOT NULL,
  system TEXT NOT NULL DEFAULT 'generic',
  campaign TEXT NOT NULL DEFAULT 'household-allowance',
  owner TEXT NOT NULL DEFAULT 'household',
  tags TEXT NOT NULL DEFAULT '[]',
  sheet TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oaf_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  summary TEXT NOT NULL,
  ops TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO oaf_entities (id, kind, name, system, campaign, owner, tags, sheet, version, created_at, updated_at)
VALUES
  (
    'allowance-kid1',
    'character',
    'Kid 1',
    'generic',
    'household-allowance',
    'household',
    '["allowance","kids"]',
    '{"balance_cents":0,"chore_rates":{"weeds_5gal_bucket_cents":50},"ledger":[],"redemptions_pending":[],"weeds_buckets_total":0}',
    1,
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    'allowance-kid2',
    'character',
    'Kid 2',
    'generic',
    'household-allowance',
    'household',
    '["allowance","kids"]',
    '{"balance_cents":500,"chore_rates":{"weeds_5gal_bucket_cents":50},"ledger":[],"redemptions_pending":[],"weeds_buckets_total":10}',
    1,
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  );
