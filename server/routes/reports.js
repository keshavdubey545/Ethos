// The Case Library: list, read, save roadmap progress and delete reports.
// Every query includes the user's id, so other users' reports answer 404.
import express from "express";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { deleteReport, findReport, listReports, portfolioSummary, saveCompletedItems } from "../db/reports.js";
import { LAYER_NAMES } from "../services/analysisEngine.js";
import { DECISION_STAGES } from "../services/decisionEngine.js";
import { DISPUTE_STAGES } from "../services/disputeEngine.js";
import { residualRisk } from "../services/scoring.js";
import { DOMAINS, stripControlChars } from "../services/validators.js";

const MAX_PAGE = 50;
const DEFAULT_PAGE = 20;

// Reads a whole number from the query string, kept inside a range.
function queryInt(raw, fallback, min, max) {
  const value = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

// Sends the standard 404 for a report that is missing or belongs to someone else.
export function sendReportNotFound(res) {
  return res.status(404).json({ error: "not_found", message: "Report not found." });
}

// GET /api/reports: summaries, newest first, with optional search and filters.
async function list(req, res) {
  const limit = queryInt(req.query.limit, DEFAULT_PAGE, 1, MAX_PAGE);
  const offset = queryInt(req.query.offset, 0, 0, Number.MAX_SAFE_INTEGER);
  const q = typeof req.query.q === "string" ? stripControlChars(req.query.q).trim().slice(0, 100) : "";
  const domain = DOMAINS.includes(req.query.domain) ? req.query.domain : "";
  const level = typeof req.query.level === "string" ? req.query.level : "";
  const result = await listReports(req.app.locals.db, req.user.id, { limit, offset, q, domain, level });
  res.json({ ...result, limit, offset });
}

// GET /api/reports/summary: totals by level and the weakest area, for the portfolio strip.
async function summary(req, res) {
  res.json(await portfolioSummary(req.app.locals.db, req.user.id));
}

// Reads the saved list of ticked roadmap items.
function completedIds(row) {
  try {
    return JSON.parse(row.completed_item_ids);
  } catch {
    return [];
  }
}

// GET /api/reports/:id: progress while running, the full report when complete.
async function getOne(req, res) {
  const row = await findReport(req.app.locals.db, req.params.id, req.user.id);
  if (!row) return sendReportNotFound(res);
  const caseData = row.case_json ? JSON.parse(row.case_json) : null;
  const stages = { dispute: DISPUTE_STAGES, decision: DECISION_STAGES }[caseData?.mode] ?? LAYER_NAMES;
  const base = {
    id: row.id,
    title: row.title,
    status: row.status,
    layer: row.current_layer,
    layerName: stages[row.current_layer] ?? null,
    waiting: row.waiting_for_slot === 1,
    createdAt: row.created_at,
    // The case as entered, so the workspace can duplicate it.
    case: caseData,
  };
  if (row.status === "failed") return res.json({ ...base, error: row.error_message });
  if (row.status !== "complete") return res.json(base);
  const report = JSON.parse(row.report_json);
  if (report.kind) return res.json({ ...base, report }); // Dispute and Decision Checks have no roadmap
  const done = completedIds(row);
  res.json({ ...base, report, completedItemIds: done, residualRisk: residualRisk(report.overallRiskScore, report.roadmap, done) });
}

// PUT /api/reports/:id/progress: saves ticked roadmap items and returns the new residual risk.
async function saveProgress(req, res) {
  const db = req.app.locals.db;
  const row = await findReport(db, req.params.id, req.user.id);
  if (!row) return sendReportNotFound(res);
  if (row.status !== "complete") return res.status(409).json({ error: "not_complete", message: "This report has not finished yet." });
  const report = JSON.parse(row.report_json);
  if (report.kind) return res.status(409).json({ error: "no_roadmap", message: "This kind of report has no roadmap." });
  const ids = req.body?.completed_item_ids;
  const known = new Set(report.roadmap.map((item) => item.id));
  if (!Array.isArray(ids) || ids.length > known.size || ids.some((id) => !known.has(id))) {
    return res.status(400).json({ error: "invalid", field: "completed_item_ids", message: "Send a list of roadmap item ids from this report." });
  }
  const unique = [...new Set(ids)];
  await saveCompletedItems(db, row.id, req.user.id, unique);
  res.json({ completedItemIds: unique, residualRisk: residualRisk(report.overallRiskScore, report.roadmap, unique) });
}

// DELETE /api/reports/:id
async function remove(req, res) {
  if (!(await deleteReport(req.app.locals.db, req.params.id, req.user.id))) return sendReportNotFound(res);
  res.json({ deleted: true });
}

// Builds the router. Needs a signed-in user (mounted after requireAuth).
export function reportsRouter() {
  const router = express.Router();
  router.get("/reports", asyncRoute(list));
  router.get("/reports/summary", asyncRoute(summary)); // before /reports/:id, or "summary" would be read as an id
  router.get("/reports/:id", asyncRoute(getOne));
  router.put("/reports/:id/progress", asyncRoute(saveProgress));
  router.delete("/reports/:id", asyncRoute(remove));
  return router;
}
