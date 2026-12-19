// The knowledge base: public totals, and a search for signed-in users.
import express from "express";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { knowledgeSummary, recordAiCall } from "../db/knowledge.js";
import { retrieve } from "../services/retriever.js";
import { validateSearchQuery } from "../services/validators.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { sendValidationError } from "../middleware/validate.js";

// GET /api/knowledge: document list and totals only. No private data.
async function summary(req, res) {
  const { documents, totals } = await knowledgeSummary(req.app.locals.db);
  res.json({
    documents: documents.map((d) => ({
      title: d.title,
      label: `EthiCheck summary of ${d.title}`,
      version: d.version,
      sourceUrl: d.source_url,
      retrievedOn: d.retrieved_on,
      addedAt: d.added_at,
      updatedAt: d.updated_at,
      passages: d.passages,
    })),
    totals,
  });
}

// POST /api/knowledge/search: the closest passages to a question, with their scores.
async function search(req, res, next) {
  try {
    const { value, error } = validateSearchQuery(req.body ?? {});
    if (error) return sendValidationError(res, error);
    const db = req.app.locals.db;
    const { embedder } = req.app.locals.services;
    let queryVector = null;
    if (embedder?.isConfigured()) {
      try {
        [queryVector] = await embedder.embedTexts([value], "query", () => recordAiCall(db, "embedding").catch(() => {}));
      } catch {
        queryVector = null; // fall back to keyword search
      }
    }
    const result = await retrieve(db, { queryText: value, queryVector, embeddingModel: embedder?.modelName ?? null, layer: "all" });
    res.json({
      method: result.method,
      threshold: result.threshold,
      passages: result.passages.map((p) => ({ id: p.id, label: p.label, heading: p.heading, url: p.url, score: p.score, text: p.text })),
    });
  } catch (error) {
    next(error);
  }
}

// Builds the router. The summary is public; the search needs a session and counts as a read.
export function knowledgeRouter(limiters) {
  const router = express.Router();
  router.get("/knowledge", asyncRoute(summary));
  router.post("/knowledge/search", requireAuth, limiters.reads, search);
  return router;
}
