-- Ethos database schema. Every statement uses IF NOT EXISTS, so running it again is safe.
-- Never drop, recreate or truncate a table. New columns go in the migrations list in database.js.

CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT,
  email          TEXT NOT NULL UNIQUE,  -- stored normalised, so the UNIQUE rule catches case and spacing duplicates
  default_domain TEXT,
  password_hash  TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS reports (
  id                  TEXT PRIMARY KEY,   -- random id, so report addresses cannot be guessed
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_report_id    TEXT REFERENCES reports(id) ON DELETE SET NULL,
  version             INTEGER NOT NULL DEFAULT 1,
  status              TEXT NOT NULL DEFAULT 'queued',  -- queued, running, complete, failed
  current_layer       INTEGER NOT NULL DEFAULT 0,
  waiting_for_slot    INTEGER NOT NULL DEFAULT 0,  -- 1 while the report waits for a free Gemini slot
  error_message       TEXT,
  title               TEXT NOT NULL,
  input_text          TEXT NOT NULL,
  case_json           TEXT,
  content_type        TEXT,
  domain              TEXT,
  overall_score       INTEGER,
  score_fairness      INTEGER,
  score_privacy       INTEGER,
  score_transparency  INTEGER,
  score_safety        INTEGER,
  score_accountability INTEGER,
  report_json         TEXT,
  completed_item_ids  TEXT NOT NULL DEFAULT '[]',
  source              TEXT,                -- live or mock
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS reports_by_user ON reports (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kb_documents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name    TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  source_url   TEXT,
  license_note TEXT,
  version      TEXT,
  retrieved_on TEXT,
  file_hash    TEXT NOT NULL,
  added_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS kb_chunks (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id         INTEGER NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
  heading             TEXT NOT NULL,
  part                INTEGER NOT NULL DEFAULT 1,  -- above 1 only when a long section was split
  text                TEXT NOT NULL,
  source_link         TEXT,
  text_hash           TEXT NOT NULL,
  embedding           TEXT,                        -- JSON array of numbers, or NULL when not embedded
  embedding_model     TEXT,
  embedding_dimension INTEGER,
  UNIQUE (document_id, heading, part)
);

CREATE TABLE IF NOT EXISTS contact_requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  company    TEXT,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One row per day: how many Gemini generation calls were made, for the free-tier allowance.
CREATE TABLE IF NOT EXISTS ai_usage (
  day              TEXT PRIMARY KEY,
  generation_calls INTEGER NOT NULL DEFAULT 0,
  embedding_calls  INTEGER NOT NULL DEFAULT 0
);
