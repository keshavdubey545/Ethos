// SQL for the knowledge base: documents, their passages and the daily AI usage count.

// Finds a knowledge document by its file name.
export function findDocument(db, fileName) {
  return db.prepare("SELECT * FROM kb_documents WHERE file_name = ?").get(fileName);
}

// Adds a document, or updates it when the file has changed. Returns its id.
export function saveDocument(db, doc) {
  const existing = findDocument(db, doc.fileName);
  if (!existing) {
    const result = db
      .prepare(
        "INSERT INTO kb_documents (file_name, title, source_url, license_note, version, retrieved_on, file_hash) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(doc.fileName, doc.title, doc.sourceUrl, doc.licenseNote, doc.version, doc.retrievedOn, doc.fileHash);
    return Number(result.lastInsertRowid);
  }
  db.prepare(
    "UPDATE kb_documents SET title = ?, source_url = ?, license_note = ?, version = ?, retrieved_on = ?, file_hash = ?, " +
      "updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
  ).run(doc.title, doc.sourceUrl, doc.licenseNote, doc.version, doc.retrievedOn, doc.fileHash, existing.id);
  return existing.id;
}

// Removes documents whose files no longer exist. Their passages go with them (ON DELETE CASCADE).
export function removeDocumentsNotIn(db, fileNames) {
  const all = db.prepare("SELECT id, file_name FROM kb_documents").all();
  const gone = all.filter((doc) => !fileNames.includes(doc.file_name));
  for (const doc of gone) db.prepare("DELETE FROM kb_documents WHERE id = ?").run(doc.id);
  return gone.length;
}

// Lists the passages of one document.
export function chunksForDocument(db, documentId) {
  return db.prepare("SELECT * FROM kb_chunks WHERE document_id = ?").all(documentId);
}

// Adds a new passage.
export function insertChunk(db, documentId, passage) {
  db.prepare(
    "INSERT INTO kb_chunks (document_id, heading, part, text, source_link, text_hash) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(documentId, passage.heading, passage.part, passage.text, passage.sourceLink, passage.textHash);
}

// Replaces a passage's text. Its old embedding no longer matches, so it is cleared.
export function updateChunkText(db, chunkId, passage) {
  db.prepare(
    "UPDATE kb_chunks SET text = ?, source_link = ?, text_hash = ?, embedding = NULL, embedding_model = NULL, " +
      "embedding_dimension = NULL WHERE id = ?",
  ).run(passage.text, passage.sourceLink, passage.textHash, chunkId);
}

// Deletes one passage.
export function deleteChunk(db, chunkId) {
  db.prepare("DELETE FROM kb_chunks WHERE id = ?").run(chunkId);
}

// Every passage with its document's title and file name, for retrieval and embedding.
export function allChunks(db) {
  return db
    .prepare(
      "SELECT c.id, c.heading, c.part, c.text, c.source_link, c.embedding, c.embedding_model, " +
        "d.file_name, d.title, d.source_url FROM kb_chunks c JOIN kb_documents d ON d.id = c.document_id " +
        "ORDER BY d.file_name, c.id",
    )
    .all();
}

// Passages that have no embedding from the given model yet.
export function chunksNeedingEmbedding(db, modelName) {
  return allChunks(db).filter((chunk) => chunk.embedding_model !== modelName || !chunk.embedding);
}

// Stores one passage's embedding together with the model that made it.
export function saveEmbedding(db, chunkId, vector, modelName) {
  db.prepare("UPDATE kb_chunks SET embedding = ?, embedding_model = ?, embedding_dimension = ? WHERE id = ?").run(
    JSON.stringify(vector),
    modelName,
    vector.length,
    chunkId,
  );
}

// Counts passages, for the startup check.
export function countChunks(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM kb_chunks").get().n;
}

// Public facts about the knowledge base: documents and totals only, nothing private.
export function knowledgeSummary(db) {
  const documents = db
    .prepare(
      "SELECT d.title, d.file_name, d.version, d.source_url, d.retrieved_on, d.added_at, d.updated_at, " +
        "COUNT(c.id) AS passages, COUNT(c.embedding) AS embedded " +
        "FROM kb_documents d LEFT JOIN kb_chunks c ON c.document_id = d.id GROUP BY d.id ORDER BY d.title",
    )
    .all();
  const models = db.prepare("SELECT DISTINCT embedding_model FROM kb_chunks WHERE embedding_model IS NOT NULL").all();
  return {
    documents,
    totals: {
      documents: documents.length,
      passages: documents.reduce((sum, d) => sum + d.passages, 0),
      embeddedPassages: documents.reduce((sum, d) => sum + d.embedded, 0),
      embeddingModels: models.map((m) => m.embedding_model),
      lastUpdated: documents.reduce((latest, d) => (d.updated_at > latest ? d.updated_at : latest), "") || null,
    },
  };
}

// Today's date as YYYY-MM-DD in UTC, the key of the ai_usage table.
function today() {
  return new Date().toISOString().slice(0, 10);
}

// Adds one to today's count of generation or embedding calls.
export function recordAiCall(db, kind) {
  const column = kind === "embedding" ? "embedding_calls" : "generation_calls";
  db.prepare("INSERT INTO ai_usage (day) VALUES (?) ON CONFLICT(day) DO NOTHING").run(today());
  // The column name comes from the line above, never from a visitor.
  db.prepare(`UPDATE ai_usage SET ${column} = ${column} + 1 WHERE day = ?`).run(today());
}

// Today's counts, for demo:check.
export function aiUsageToday(db) {
  return db.prepare("SELECT * FROM ai_usage WHERE day = ?").get(today()) ?? { day: today(), generation_calls: 0, embedding_calls: 0 };
}
