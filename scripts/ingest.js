// npm run ingest: loads knowledge/ into the database and embeds passages if a key is set.
// Safe to run again: unchanged files are skipped. Users and reports are never touched.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../server/db/database.js";
import { knowledgeSummary } from "../server/db/knowledge.js";
import { createEmbedder } from "../server/services/embedder.js";
import { ingestKnowledge } from "../server/services/ingest.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Runs the ingest and prints what changed.
async function main() {
  const db = openDatabase(process.env.DATABASE_PATH ?? path.join(rootDir, "data", "ethos.sqlite"));
  const embedder = createEmbedder();
  const summary = await ingestKnowledge(db, { embedder });
  const { totals } = knowledgeSummary(db);
  console.log(`Files read: ${summary.files} (${summary.unchanged} unchanged)`);
  console.log(`Passages added ${summary.added}, changed ${summary.changed}, removed ${summary.removed}`);
  if (summary.skippedTodo.length) console.log(`Skipped sections containing TODO: ${summary.skippedTodo.join("; ")}`);
  console.log(`Embedding: ${summary.embedding.embedded} passages embedded${summary.embedding.skipped ? ` (skipped: ${summary.embedding.skipped})` : ""}`);
  console.log(`Total: ${totals.documents} documents, ${totals.passages} passages, ${totals.embeddedPassages} with embeddings`);
  db.close();
}

main().catch((error) => {
  console.error(`Ingest failed: ${error.message}`);
  process.exit(1);
});
