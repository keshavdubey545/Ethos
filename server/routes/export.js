// GET /api/reports/:id/export?format=json|md: downloads a finished report as a file.
import express from "express";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { findReport } from "../db/reports.js";
import { reportToJson, reportToMarkdown } from "../services/exporters.js";
import { sendReportNotFound } from "./reports.js";

const FORMATS = {
  md: { type: "text/markdown; charset=utf-8", build: reportToMarkdown },
  json: { type: "application/json; charset=utf-8", build: reportToJson },
};

// Sends the report file. PDF is made in the browser through the print stylesheet.
async function exportReport(req, res) {
  const format = FORMATS[req.query.format];
  if (!format) return res.status(400).json({ error: "invalid", field: "format", message: "Choose format=md or format=json." });
  const row = await findReport(req.app.locals.db, req.params.id, req.user.id);
  if (!row) return sendReportNotFound(res);
  if (row.status !== "complete") return res.status(409).json({ error: "not_complete", message: "This report has not finished yet." });
  const report = JSON.parse(row.report_json);
  const completed = JSON.parse(row.completed_item_ids || "[]");
  res.type(format.type);
  // The id is made only of letters, digits, - and _, so it is safe in a file name.
  res.attachment(`ethicheck-report-${row.id}.${req.query.format}`);
  res.send(format.build(row, report, completed));
}

// Builds the router. Needs a signed-in user (mounted after requireAuth).
export function exportRouter() {
  const router = express.Router();
  router.get("/reports/:id/export", asyncRoute(exportReport));
  return router;
}
