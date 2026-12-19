// Connects to MongoDB, creates the indexes EthiCheck relies on, and tidies up after an unexpected stop.
// Every record keeps the same field names it had in the earlier SQLite version, so the rest of
// the code reads rows the same way; only the calls became async.
import crypto from "node:crypto";
import { MongoClient } from "mongodb";

// The collections, one per kind of record.
export const COLLECTIONS = {
  users: "users",
  reports: "reports",
  documents: "kb_documents",
  chunks: "kb_chunks",
  contact: "contact_requests",
  usage: "ai_usage",
  counters: "counters",
};

// A random id that cannot be guessed, used as _id for users, documents and passages.
export function newId() {
  return crypto.randomBytes(12).toString("base64url");
}

// The next whole number for a named counter (1, 2, 3 ...). Passages use it, because
// reports cite passages by number ("K12") and the reply check accepts only numbers.
export async function nextNumber(db, name) {
  const doc = await db
    .collection(COLLECTIONS.counters)
    .findOneAndUpdate({ _id: name }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return doc.value;
}

// The current time as ISO text, the same format the SQLite version stored.
export function now() {
  return new Date().toISOString();
}

// Turns a stored record into the row shape the code uses: _id becomes id.
export function toRow(doc) {
  if (!doc) return undefined;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
}

// Says whether an error is MongoDB's "duplicate key" error from a unique index.
export function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

// Creates the indexes. Safe to run again: MongoDB skips indexes that already exist.
// The unique index on users.email is what blocks two accounts with one email.
export async function createIndexes(db) {
  await db.collection(COLLECTIONS.users).createIndex({ email: 1 }, { unique: true });
  await db.collection(COLLECTIONS.reports).createIndex({ user_id: 1, created_at: -1 });
  await db.collection(COLLECTIONS.documents).createIndex({ file_name: 1 }, { unique: true });
  await db.collection(COLLECTIONS.chunks).createIndex({ document_id: 1, heading: 1, part: 1 }, { unique: true });
}

// Reports that were running when the server stopped can never finish, so mark them failed.
export async function markInterruptedReports(db) {
  const result = await db
    .collection(COLLECTIONS.reports)
    .updateMany(
      { status: { $in: ["queued", "running"] } },
      { $set: { status: "failed", waiting_for_slot: 0, error_message: "The server restarted before this analysis finished." } },
    );
  return result.modifiedCount;
}

// Opens a connection to MongoDB and returns { client, db }. The driver connects on the first
// request, so this returns at once; prepareDatabase() then makes the database ready.
export function openDatabase(uri, dbName) {
  const client = new MongoClient(uri);
  return { client, db: client.db(dbName) };
}

// Makes a freshly opened database ready: indexes, then interrupted reports.
export async function prepareDatabase(db) {
  await createIndexes(db);
  await markInterruptedReports(db);
}
