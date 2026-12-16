// Loads the knowledge/ folder into the database. Used by `npm run ingest` and at startup.
// It never touches users or reports.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chunkKnowledgeFile } from "./chunker.js";
import {
  chunksForDocument,
  chunksNeedingEmbedding,
  deleteChunk,
  findDocument,
  insertChunk,
  recordAiCall,
  removeDocumentsNotIn,
  saveDocument,
  setDocumentHash,
  saveEmbedding,
  updateChunkText,
} from "../db/knowledge.js";

export const defaultKnowledgeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../knowledge");

// A short fingerprint of some text. Equal fingerprints mean the text did not change.
function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

// The knowledge files to read: every .md file except README.md.
function knowledgeFiles(dir) {
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name.toLowerCase() !== "readme.md")
    .sort();
}

// Makes the stored passages of one document match its new passages.
// Unchanged passages keep their embeddings; changed ones are cleared; missing ones are deleted.
async function syncChunks(db, documentId, passages) {
  const existing = await chunksForDocument(db, documentId);
  const key = (p) => `${p.heading}\u0000${p.part}`;
  const byKey = new Map(existing.map((chunk) => [key(chunk), chunk]));
  const counts = { added: 0, changed: 0, removed: 0 };
  for (const passage of passages) {
    const withHash = { ...passage, textHash: sha256(passage.text) };
    const old = byKey.get(key(passage));
    if (!old) {
      await insertChunk(db, documentId, withHash);
      counts.added += 1;
    } else if (old.text_hash !== withHash.textHash || old.source_link !== passage.sourceLink) {
      await updateChunkText(db, old.id, withHash);
      counts.changed += 1;
    }
    byKey.delete(key(passage));
  }
  for (const leftover of byKey.values()) {
    await deleteChunk(db, leftover.id);
    counts.removed += 1;
  }
  return counts;
}

// Reads every knowledge file and stores its passages. Files whose fingerprint has not
// changed are skipped. Returns a summary of what changed. Safe to run again: a file is
// marked as stored (its fingerprint saved) only after its passages are written.
export async function syncKnowledgeFiles(db, dir = defaultKnowledgeDir) {
  const files = knowledgeFiles(dir);
  const summary = { files: files.length, unchanged: 0, added: 0, changed: 0, removed: 0, skippedTodo: [] };
  for (const fileName of files) {
    const text = fs.readFileSync(path.join(dir, fileName), "utf8");
    const fileHash = sha256(text);
    if ((await findDocument(db, fileName))?.file_hash === fileHash) {
      summary.unchanged += 1;
      continue;
    }
    const { meta, passages, skipped } = chunkKnowledgeFile(text);
    const documentId = await saveDocument(db, {
      fileName,
      title: meta.title ?? fileName,
      sourceUrl: meta.source_url ?? null,
      licenseNote: meta.license_note ?? null,
      version: meta.version ?? null,
      retrievedOn: meta.retrieved_on ?? null,
      fileHash: null, // set after the passages are stored
    });
    const counts = await syncChunks(db, documentId, passages);
    // Only now record the fingerprint, so a run that stops half way is redone next time.
    await setDocumentHash(db, documentId, fileHash);
    summary.added += counts.added;
    summary.changed += counts.changed;
    summary.removed += counts.removed;
    summary.skippedTodo.push(...skipped.map((heading) => `${fileName}: ${heading}`));
  }
  summary.removedDocuments = await removeDocumentsNotIn(db, files);
  return summary;
}

// The text that is embedded for a passage: title and heading travel with it.
export function passageTextForSearch(chunk) {
  return `${chunk.title}\n${chunk.heading}\n${chunk.text}`;
}

// Embeds every passage that has no embedding from the current model.
// If EMBEDDING_MODEL changed, every passage qualifies, because vectors from different models cannot be compared.
export async function embedMissingPassages(db, embedder) {
  if (!embedder?.isConfigured()) return { embedded: 0, skipped: "no embedding model or key" };
  const pending = await chunksNeedingEmbedding(db, embedder.modelName);
  if (pending.length === 0) return { embedded: 0 };
  const vectors = await embedder.embedTexts(pending.map(passageTextForSearch), "document", () => recordAiCall(db, "embedding").catch(() => {}));
  for (const [index, chunk] of pending.entries()) await saveEmbedding(db, chunk.id, vectors[index], embedder.modelName);
  return { embedded: pending.length };
}

// Full ingest: store passages, then embed them if a key is present.
export async function ingestKnowledge(db, { dir = defaultKnowledgeDir, embedder = null } = {}) {
  const summary = await syncKnowledgeFiles(db, dir);
  summary.embedding = await embedMissingPassages(db, embedder);
  return summary;
}
