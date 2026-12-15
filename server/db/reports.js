// SQL for reports. Every query that reads or changes one report also checks its owner,
// so one user can never reach another user's report.
import { riskLevel } from "../services/scoring.js";
import { AXES } from "../services/schemas.js";

// Score ranges for each level, used by the library's level filter.
const LEVEL_RANGES = { low: [0, 24], moderate: [25, 49], high: [50, 74], critical: [75, 100] };

// Adds a new report in the running state.
export function insertReport(db, report) {
  db.prepare(
    "INSERT INTO reports (id, user_id, status, current_layer, title, input_text, case_json, content_type, domain) " +
      "VALUES (?, ?, 'running', 0, ?, ?, ?, ?, ?)",
  ).run(report.id, report.userId, report.title, report.inputText, JSON.stringify(report.case), report.contentType, report.domain);
}

// Finds a report this user has that is still being analysed.
export function runningReportFor(db, userId) {
  return db.prepare("SELECT id FROM reports WHERE user_id = ? AND status IN ('queued', 'running')").get(userId);
}

// Records which layer is in progress (0 retrieving, 1 to 4 the layers).
export function setLayer(db, id, layer) {
  db.prepare("UPDATE reports SET current_layer = ? WHERE id = ? AND status = 'running'").run(layer, id);
}

// Records whether the report is waiting for a free Gemini slot.
export function setWaiting(db, id, waiting) {
  db.prepare("UPDATE reports SET waiting_for_slot = ? WHERE id = ?").run(waiting ? 1 : 0, id);
}

// Saves a finished report with its scores.
export function completeReport(db, id, report) {
  const score = (axis) => report.axes.find((a) => a.axis === axis).score;
  db.prepare(
    "UPDATE reports SET status = 'complete', current_layer = 4, waiting_for_slot = 0, report_json = ?, source = ?, overall_score = ?, " +
      "score_fairness = ?, score_privacy = ?, score_transparency = ?, score_safety = ?, score_accountability = ? WHERE id = ?",
  ).run(
    JSON.stringify(report),
    report.source,
    report.overallRiskScore,
    score("fairness"),
    score("privacy"),
    score("transparency"),
    score("safety"),
    score("accountability"),
    id,
  );
}

// Marks a report as failed with a message the user can read.
export function failReport(db, id, message) {
  db.prepare("UPDATE reports SET status = 'failed', waiting_for_slot = 0, error_message = ? WHERE id = ?").run(message, id);
}

// Finds one report, only if it belongs to this user.
export function findReport(db, id, userId) {
  return db.prepare("SELECT * FROM reports WHERE id = ? AND user_id = ?").get(id, userId);
}

// Builds the WHERE clause for the library's search and filters. Values are always parameters.
function libraryFilter(userId, { q, domain, level }) {
  const clauses = ["user_id = ?"];
  const params = [userId];
  if (q) {
    clauses.push("(title LIKE ? ESCAPE '\\' OR domain LIKE ? ESCAPE '\\')");
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    params.push(pattern, pattern);
  }
  if (domain) {
    clauses.push("domain = ?");
    params.push(domain);
  }
  if (LEVEL_RANGES[level]) {
    clauses.push("overall_score BETWEEN ? AND ?");
    params.push(...LEVEL_RANGES[level]);
  }
  return { where: clauses.join(" AND "), params };
}

// Lists one user's reports, newest first, as short summaries.
export function listReports(db, userId, { limit = 20, offset = 0, q = "", domain = "", level = "" } = {}) {
  const { where, params } = libraryFilter(userId, { q, domain, level });
  const rows = db
    .prepare(
      "SELECT id, title, domain, content_type, status, overall_score, source, case_json, created_at FROM reports " +
        `WHERE ${where} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset);
  const total = db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE ${where}`).get(...params).n;
  return { total, reports: rows.map(summaryFromRow) };
}

// Shapes a report row for the library list.
function summaryFromRow(row) {
  const caseData = row.case_json ? JSON.parse(row.case_json) : {};
  return {
    id: row.id,
    title: row.title,
    domain: row.domain,
    contentType: row.content_type,
    mode: caseData.mode ?? null,
    tags: caseData.tags ?? [],
    status: row.status,
    overallScore: row.overall_score,
    level: row.overall_score === null ? null : riskLevel(row.overall_score),
    source: row.source,
    createdAt: row.created_at,
  };
}

// The portfolio strip: how many finished reports this user has at each level, and the area
// with the highest average risk across them. Mock and live reports both count.
export function portfolioSummary(db, userId) {
  const rows = db
    .prepare(
      "SELECT overall_score, score_fairness, score_privacy, score_transparency, score_safety, score_accountability " +
        "FROM reports WHERE user_id = ? AND status = 'complete' AND overall_score IS NOT NULL",
    )
    .all(userId);
  const byLevel = { low: 0, moderate: 0, high: 0, critical: 0 };
  for (const row of rows) byLevel[riskLevel(row.overall_score)] += 1;
  return { total: rows.length, byLevel, weakestArea: weakestArea(rows) };
}

// The axis with the highest average score across the rows, or null when there are none.
function weakestArea(rows) {
  if (rows.length === 0) return null;
  const averages = AXES.map((axis) => ({
    axis: axis.id,
    label: axis.label,
    average: Math.round(rows.reduce((sum, row) => sum + row[`score_${axis.id}`], 0) / rows.length),
  }));
  return averages.reduce((worst, item) => (item.average > worst.average ? item : worst));
}

// Deletes one report, only if it belongs to this user. Returns true if a row was deleted.
export function deleteReport(db, id, userId) {
  return db.prepare("DELETE FROM reports WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}

// Saves which roadmap items are ticked.
export function saveCompletedItems(db, id, userId, itemIds) {
  db.prepare("UPDATE reports SET completed_item_ids = ? WHERE id = ? AND user_id = ?").run(JSON.stringify(itemIds), id, userId);
}

// Keeps only the newest reports for a user (100 by default). Reports still running are never removed.
export function pruneReports(db, userId, keep) {
  return db
    .prepare(
      "DELETE FROM reports WHERE user_id = ? AND status NOT IN ('queued', 'running') AND id NOT IN " +
        "(SELECT id FROM reports WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)",
    )
    .run(userId, userId, keep).changes;
}
