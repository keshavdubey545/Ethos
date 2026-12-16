// POST /api/analyze: checks the input and starts an analysis in the background.
import express from "express";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { runningReportFor } from "../db/reports.js";
import { startAnalysis } from "../services/analysisEngine.js";
import { validateAnalysisInput } from "../services/validators.js";
import { sendValidationError } from "../middleware/validate.js";

// Starts one analysis. Each user may have only one running at a time.
async function analyze(req, res) {
  const { value, error } = validateAnalysisInput(req.body ?? {});
  if (error) return sendValidationError(res, error);
  const db = req.app.locals.db;
  if (await runningReportFor(db, req.user.id)) {
    return res.status(429).json({ error: "analysis_running", message: "You already have an analysis running. Wait for it to finish." });
  }
  const { id } = await startAnalysis(db, req.app.locals.services, req.user.id, value);
  res.status(202).json({ id, status: "running", layer: 0 });
}

// Builds the router. Needs a signed-in user (mounted after requireAuth).
export function analyzeRouter(limiters) {
  const router = express.Router();
  router.post("/analyze", limiters.analyses, asyncRoute(analyze));
  return router;
}
