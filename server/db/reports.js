// Database calls for reports. Every query that reads or changes one report also checks its owner,
// so one user can never reach another user's report.
import { riskLevel } from "../services/scoring.js";
import { AXES } from "../services/schemas.js";
import { COLLECTIONS, now, toRow } from "./database.js";

// Score ranges for each level, used by the library's level filter.
const LEVEL_RANGES = { low: [0, 24], moderate: [25, 49], high: [50, 74], critical: [75, 100] };
const RUNNING = ["queued", "running"];

// Newest first. seq breaks ties between reports created in the same millisecond.
const NEWEST_FIRST = { created_at: -1, seq: -1 };
let lastSeq = 0;

// A number that grows with every new report, so the newest-first order is always stable.
function nextSeq() {
  lastSeq = Math.max(lastSeq + 1, Date.now() * 1000);
  return lastSeq;
}

// The reports collection.
function reports(db) {
  return db.collection(COLLECTIONS.reports);
}

// Adds a new report in the running state.
export async function insertReport(db, report) {
  await reports(db).insertOne({
    _id: report.id,
    user_id: report.userId,
    parent_report_id: null,
    version: 1,
    status: "running",
    current_layer: 0,
    waiting_for_slot: 0,
    error_message: null,
    title: report.title,
    input_text: report.inputText,
    case_json: JSON.stringify(report.case),
    content_type: report.contentType ?? null,
    domain: report.domain ?? null,
    file_name: report.fileName ?? null,
    overall_score: null,
    report_json: null,
    completed_item_ids: "[]",
    source: null,
    created_at: now(),
    seq: nextSeq(),
  });
}

// Finds a report this user has that is still being analysed.
export async function runningReportFor(db, userId) {
  return toRow(await reports(db).findOne({ user_id: userId, status: { $in: RUNNING } }, { projection: { _id: 1 } }));
}

// Records which layer is in progress (0 retrieving, then one number per layer).
export async function setLayer(db, id, layer) {
  await reports(db).updateOne({ _id: id, status: "running" }, { $set: { current_layer: layer } });
}

// Records whether the report is waiting for a free Gemini slot.
export async function setWaiting(db, id, waiting) {
  await reports(db).updateOne({ _id: id }, { $set: { waiting_for_slot: waiting ? 1 : 0 } });
}

// Saves a finished report with its scores. A Dispute Check has no risk scores, and a Decision Check keeps
// only its verdict on the row, so the portfolio and the level filter count AI-system reports only.
export async function completeReport(db, id, report, lastLayer = 5) {
  if (report.kind === "dispute" || report.kind === "decision") {
    const set = { status: "complete", current_layer: lastLayer, waiting_for_slot: 0, report_json: JSON.stringify(report), source: report.source, verdict: report.verdict?.verdict ?? null };
    await reports(db).updateOne({ _id: id }, { $set: set });
    return;
  }
  const score = (axis) => report.axes.find((a) => a.axis === axis).score;
  await reports(db).updateOne(
    { _id: id },
    {
      $set: {
        status: "complete",
        current_layer: lastLayer,
        waiting_for_slot: 0,
        report_json: JSON.stringify(report),
        source: report.source,
        overall_score: report.overallRiskScore,
        score_fairness: score("fairness"),
        score_privacy: score("privacy"),
        score_transparency: score("transparency"),
        score_safety: score("safety"),
        score_accountability: score("accountability"),
      },
    },
  );
}

// Remembers the fingerprint of a finished live report, so the same case can reuse it later.
export async function saveFingerprint(db, id, fingerprint) {
  await reports(db).updateOne({ _id: id }, { $set: { fingerprint } });
}

// This user's newest finished live report with the same fingerprint, or null.
export async function findReportByFingerprint(db, userId, fingerprint) {
  const row = await reports(db).findOne({ user_id: userId, fingerprint, status: "complete", source: "live" }, { sort: NEWEST_FIRST, projection: { report_json: 1 } });
  return row ? JSON.parse(row.report_json) : null;
}

// Marks a report as failed with a message the user can read.
export async function failReport(db, id, message) {
  await reports(db).updateOne({ _id: id }, { $set: { status: "failed", waiting_for_slot: 0, error_message: message } });
}

// Finds one report, only if it belongs to this user.
export async function findReport(db, id, userId) {
  return toRow(await reports(db).findOne({ _id: id, user_id: userId }));
}

// Escapes text so it is matched literally inside a regular expression.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Builds the query for the library's search and filters. Visitor text is always escaped.
function libraryFilter(userId, { q, domain, level }) {
  const filter = { user_id: userId };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: pattern }, { domain: pattern }];
  }
  if (domain) filter.domain = domain;
  if (LEVEL_RANGES[level]) {
    const [min, max] = LEVEL_RANGES[level];
    filter.overall_score = { $gte: min, $lte: max };
  }
  return filter;
}

// Lists one user's reports, newest first, as short summaries.
export async function listReports(db, userId, { limit = 20, offset = 0, q = "", domain = "", level = "" } = {}) {
  const filter = libraryFilter(userId, { q, domain, level });
  const docs = await reports(db).find(filter, { projection: { report_json: 0, input_text: 0 } }).sort(NEWEST_FIRST).skip(offset).limit(limit).toArray();
  const total = await reports(db).countDocuments(filter);
  return { total, reports: docs.map(toRow).map(summaryFromRow) };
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
    level: row.overall_score === null || row.overall_score === undefined ? null : riskLevel(row.overall_score),
    verdict: row.verdict ?? null,
    source: row.source,
    createdAt: row.created_at,
  };
}

// The portfolio strip: how many finished reports this user has at each level, and the area
// with the highest average risk across them. Mock and live reports both count.
export async function portfolioSummary(db, userId) {
  const rows = await reports(db)
    .find({ user_id: userId, status: "complete", overall_score: { $ne: null } }, { projection: { report_json: 0, input_text: 0 } })
    .toArray();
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

// Deletes one report, only if it belongs to this user. Returns true if one was deleted.
export async function deleteReport(db, id, userId) {
  return (await reports(db).deleteOne({ _id: id, user_id: userId })).deletedCount > 0;
}

// Saves which roadmap items are ticked.
export async function saveCompletedItems(db, id, userId, itemIds) {
  await reports(db).updateOne({ _id: id, user_id: userId }, { $set: { completed_item_ids: JSON.stringify(itemIds) } });
}

// Keeps only the newest reports for a user (100 by default). Reports still running are never removed.
export async function pruneReports(db, userId, keep) {
  const newest = await reports(db).find({ user_id: userId }, { projection: { _id: 1 } }).sort(NEWEST_FIRST).limit(keep).toArray();
  const result = await reports(db).deleteMany({
    user_id: userId,
    status: { $nin: RUNNING },
    _id: { $nin: newest.map((doc) => doc._id) },
  });
  return result.deletedCount;
}
