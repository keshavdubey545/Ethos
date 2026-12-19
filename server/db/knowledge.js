// Database calls for the knowledge base (documents and their passages) and the daily AI usage count.
import { COLLECTIONS, newId, nextNumber, now, toRow } from "./database.js";

// The two knowledge collections.
const documents = (db) => db.collection(COLLECTIONS.documents);
const chunks = (db) => db.collection(COLLECTIONS.chunks);

// Finds a knowledge document by its file name.
export async function findDocument(db, fileName) {
  return toRow(await documents(db).findOne({ file_name: fileName }));
}

// Adds a document, or updates it when the file has changed. Returns its id.
export async function saveDocument(db, doc) {
  const fields = {
    title: doc.title,
    source_url: doc.sourceUrl,
    license_note: doc.licenseNote,
    version: doc.version,
    retrieved_on: doc.retrievedOn,
    file_hash: doc.fileHash,
    updated_at: now(),
  };
  const existing = await findDocument(db, doc.fileName);
  if (existing) {
    await documents(db).updateOne({ _id: existing.id }, { $set: fields });
    return existing.id;
  }
  const id = newId();
  await documents(db).insertOne({ _id: id, file_name: doc.fileName, added_at: now(), ...fields });
  return id;
}

// Records a document's file fingerprint once all its passages are stored.
export async function setDocumentHash(db, documentId, fileHash) {
  await documents(db).updateOne({ _id: documentId }, { $set: { file_hash: fileHash } });
}

// Removes documents whose files no longer exist, together with their passages.
export async function removeDocumentsNotIn(db, fileNames) {
  const gone = await documents(db).find({ file_name: { $nin: fileNames } }, { projection: { _id: 1 } }).toArray();
  const ids = gone.map((doc) => doc._id);
  if (ids.length > 0) {
    await chunks(db).deleteMany({ document_id: { $in: ids } });
    await documents(db).deleteMany({ _id: { $in: ids } });
  }
  return ids.length;
}

// Lists the passages of one document.
export async function chunksForDocument(db, documentId) {
  return (await chunks(db).find({ document_id: documentId }).toArray()).map(toRow);
}

// Adds a new passage.
export async function insertChunk(db, documentId, passage) {
  await chunks(db).insertOne({
    _id: await nextNumber(db, "kb_chunks"),
    document_id: documentId,
    heading: passage.heading,
    part: passage.part,
    text: passage.text,
    source_link: passage.sourceLink,
    text_hash: passage.textHash,
    embedding: null,
    embedding_model: null,
    embedding_dimension: null,
  });
}

// Replaces a passage's text. Its old embedding no longer matches, so it is cleared.
export async function updateChunkText(db, chunkId, passage) {
  await chunks(db).updateOne(
    { _id: chunkId },
    { $set: { text: passage.text, source_link: passage.sourceLink, text_hash: passage.textHash, embedding: null, embedding_model: null, embedding_dimension: null } },
  );
}

// Deletes one passage.
export async function deleteChunk(db, chunkId) {
  await chunks(db).deleteOne({ _id: chunkId });
}

// Every passage with its document's title and file name, for retrieval and embedding.
// The embedding stays a JSON text, as before, so the retriever reads it the same way.
export async function allChunks(db) {
  const docs = await documents(db).find({}, { projection: { file_name: 1, title: 1, source_url: 1 } }).toArray();
  const byId = new Map(docs.map((doc) => [doc._id, doc]));
  const rows = await chunks(db).find({}).toArray();
  return rows
    .filter((chunk) => byId.has(chunk.document_id))
    .map((chunk) => {
      const doc = byId.get(chunk.document_id);
      return {
        id: chunk._id,
        heading: chunk.heading,
        part: chunk.part,
        text: chunk.text,
        source_link: chunk.source_link,
        embedding: chunk.embedding,
        embedding_model: chunk.embedding_model,
        file_name: doc.file_name,
        title: doc.title,
        source_url: doc.source_url,
      };
    })
    // By file, keeping the order passages were stored in (the order of headings in the file).
    .sort((a, b) => a.file_name.localeCompare(b.file_name));
}

// Passages that have no embedding from the given model yet.
export async function chunksNeedingEmbedding(db, modelName) {
  return (await allChunks(db)).filter((chunk) => chunk.embedding_model !== modelName || !chunk.embedding);
}

// Stores one passage's embedding together with the model that made it.
export async function saveEmbedding(db, chunkId, vector, modelName) {
  await chunks(db).updateOne(
    { _id: chunkId },
    { $set: { embedding: JSON.stringify(vector), embedding_model: modelName, embedding_dimension: vector.length } },
  );
}

// Counts passages, for the startup check.
export async function countChunks(db) {
  return chunks(db).countDocuments();
}

// Public facts about the knowledge base: documents and totals only, nothing private.
export async function knowledgeSummary(db) {
  const docs = await documents(db).find().sort({ title: 1 }).toArray();
  const rows = await chunks(db).find({}, { projection: { document_id: 1, embedding_model: 1 } }).toArray();
  const list = docs.map((doc) => {
    const own = rows.filter((row) => row.document_id === doc._id);
    return {
      title: doc.title,
      file_name: doc.file_name,
      version: doc.version,
      source_url: doc.source_url,
      retrieved_on: doc.retrieved_on,
      added_at: doc.added_at,
      updated_at: doc.updated_at,
      passages: own.length,
      embedded: own.filter((row) => row.embedding_model).length,
    };
  });
  const models = [...new Set(rows.map((row) => row.embedding_model).filter(Boolean))];
  return {
    documents: list,
    totals: {
      documents: list.length,
      passages: list.reduce((sum, d) => sum + d.passages, 0),
      embeddedPassages: list.reduce((sum, d) => sum + d.embedded, 0),
      embeddingModels: models,
      lastUpdated: list.reduce((latest, d) => (d.updated_at > latest ? d.updated_at : latest), "") || null,
    },
  };
}

// Today's date as YYYY-MM-DD in UTC, the key of the ai_usage collection.
function today() {
  return new Date().toISOString().slice(0, 10);
}

// Adds one to today's count of generation or embedding calls.
export async function recordAiCall(db, kind) {
  const field = kind === "embedding" ? "embedding_calls" : "generation_calls";
  // The field name comes from the line above, never from a visitor.
  await db.collection(COLLECTIONS.usage).updateOne({ _id: today() }, { $inc: { [field]: 1 } }, { upsert: true });
}

// Today's counts, for demo:check.
export async function aiUsageToday(db) {
  const doc = await db.collection(COLLECTIONS.usage).findOne({ _id: today() });
  return { day: today(), generation_calls: doc?.generation_calls ?? 0, embedding_calls: doc?.embedding_calls ?? 0 };
}

// The fingerprint of every knowledge file, in a fixed order. They change when a file changes.
export async function knowledgeFingerprints(db) {
  const docs = await db.collection(COLLECTIONS.documents).find({}, { projection: { _id: 0, file_name: 1, file_hash: 1 } }).sort({ file_name: 1 }).toArray();
  return docs.map((doc) => `${doc.file_name}:${doc.file_hash}`);
}
