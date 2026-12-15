// Opens the SQLite database, applies the schema and any additive migrations,
// and tidies up after an unexpected stop.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "schema.sql");

// Columns added after the first release. Each one is added only if it is missing.
// Example entry: { table: "users", column: "job_title", definition: "TEXT" }
const migrations = [
  // Phase 3: shows "Waiting for a free slot" while the shared Gemini queue is full.
  { table: "reports", column: "waiting_for_slot", definition: "INTEGER NOT NULL DEFAULT 0" },
];

// Copies the database to data/backup-<timestamp>.sqlite before it is changed.
export function backupDatabase(db, databasePath) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(path.dirname(databasePath), `backup-${stamp}.sqlite`);
  db.prepare("VACUUM INTO ?").run(backupPath);
  return backupPath;
}

// Lists the column names of one table.
function columnNames(db, table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

// Adds any missing columns from the migrations list, backing up first.
function runMigrations(db, databasePath) {
  const missing = migrations.filter((m) => !columnNames(db, m.table).includes(m.column));
  if (missing.length === 0) return;
  if (databasePath !== ":memory:") backupDatabase(db, databasePath);
  for (const m of missing) {
    // Table and column names come from the list above, never from a visitor.
    db.exec(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.definition}`);
  }
}

// Reports that were running when the server stopped can never finish, so mark them failed.
export function markInterruptedReports(db) {
  return db
    .prepare(
      "UPDATE reports SET status = 'failed', waiting_for_slot = 0, " +
        "error_message = 'The server restarted before this analysis finished.' " +
        "WHERE status IN ('queued', 'running')",
    )
    .run().changes;
}

// Opens (or creates) the database file and makes it ready to use.
export function openDatabase(databasePath) {
  if (databasePath !== ":memory:") fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  // WAL lets the app read while a write is happening.
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(schemaPath, "utf8"));
  runMigrations(db, databasePath);
  markInterruptedReports(db);
  return db;
}
