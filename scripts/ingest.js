// npm run ingest: loads knowledge/ into the database and embeds passages if a key is set.
// Safe to run again: unchanged files are skipped. Users and reports are never touched.
import { connectFromEnv } from "./connect.js";
import { knowledgeSummary } from "../server/db/knowledge.js";
import { createEmbedder } from "../server/services/embedder.js";
import { ingestKnowledge } from "../server/services/ingest.js";

// Runs the ingest and prints what changed.
async function main() {
  const { client, db } = await connectFromEnv();
  const embedder = createEmbedder();
  const summary = await ingestKnowledge(db, { embedder });
  const { totals } = await knowledgeSummary(db);
  console.log(`Files read: ${summary.files} (${summary.unchanged} unchanged)`);
  console.log(`Passages added ${summary.added}, changed ${summary.changed}, removed ${summary.removed}`);
  if (summary.skippedTodo.length) console.log(`Skipped sections containing TODO: ${summary.skippedTodo.join("; ")}`);
  console.log(`Embedding: ${summary.embedding.embedded} passages embedded${summary.embedding.skipped ? ` (skipped: ${summary.embedding.skipped})` : ""}`);
  console.log(`Total: ${totals.documents} documents, ${totals.passages} passages, ${totals.embeddedPassages} with embeddings`);
  await client.close();
}

main().catch((error) => {
  console.error(`Ingest failed: ${error.message}`);
  process.exit(1);
});
