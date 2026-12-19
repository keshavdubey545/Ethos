// Every number in a report that is computed by EthiCheck, never by the model.
// All scores mean risk: higher is worse. (NIST coverage is the one exception and is labelled "Coverage".)
import { AXES } from "./schemas.js";

export const MAX_ITEM_REDUCTION = 20; // one action lowers the risk by at most 20 points
export const MAX_PLAN_SHARE = 0.8; // a whole plan removes at most 80% of the overall score
export const CRITICAL_RISK_PRODUCT = 20; // likelihood x impact at or above this is critical

// Turns a score (0 to 100) into a level: 0-24 low, 25-49 moderate, 50-74 high, 75-100 critical.
export function riskLevel(score) {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "moderate";
  return "low";
}

// Keeps a number inside a range.
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// The overall score: the rounded average of the five axis scores.
export function overallScore(axes) {
  const total = axes.reduce((sum, axis) => sum + axis.score, 0);
  return Math.round(total / axes.length);
}

// The single worst axis. An average can hide one severe problem, so this is always shown beside it.
export function highestAxis(axes) {
  const worst = axes.reduce((top, axis) => (axis.score > top.score ? axis : top), axes[0]);
  const label = AXES.find((a) => a.id === worst.axis)?.label ?? worst.axis;
  return { axis: worst.axis, label, score: worst.score, level: riskLevel(worst.score) };
}

// Says whether a risk is critical: likelihood times impact of 20 or more.
export function isCriticalRisk(risk) {
  return risk.likelihood * risk.impact >= CRITICAL_RISK_PRODUCT;
}

// Human review is recommended when the model is unsure (average confidence below 0.5)
// or when any axis or any risk is critical.
export function humanReviewRecommended(axes, risks) {
  const averageConfidence = axes.reduce((sum, a) => sum + a.confidence, 0) / axes.length;
  return averageConfidence < 0.5 || axes.some((a) => riskLevel(a.score) === "critical") || risks.some(isCriticalRisk);
}

// Limits each action's reduction to 0-20, then scales them all down if together they
// would remove more than 80% of the overall score. No plan removes all risk.
export function normaliseReductions(roadmap, overall) {
  const capped = roadmap.map((item) => ({ ...item, estimatedReduction: clamp(Number(item.estimatedReduction) || 0, 0, MAX_ITEM_REDUCTION) }));
  const total = capped.reduce((sum, item) => sum + item.estimatedReduction, 0);
  const allowed = overall * MAX_PLAN_SHARE;
  if (total <= allowed || total === 0) return capped;
  const factor = allowed / total;
  // Round down to one decimal so rounding can never push the total over the limit.
  return capped.map((item) => ({ ...item, estimatedReduction: Math.floor(item.estimatedReduction * factor * 10) / 10 }));
}

// Projected residual risk: the overall score minus the reductions of the completed actions.
export function residualRisk(overall, roadmap, completedIds) {
  const done = new Set(completedIds);
  const removed = roadmap.filter((item) => done.has(item.id)).reduce((sum, item) => sum + item.estimatedReduction, 0);
  return Math.max(0, Math.round(overall - removed));
}

// Makes text safe to use inside a regular expression by escaping its special characters.
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// How many letters follow a position before the word ends.
function wordRestLength(text, position) {
  return /^[\p{L}\p{N}]*/u.exec(text.slice(position))[0].length;
}

// Finds each flagged phrase in the original text, ignoring case, and records where it is.
// Phrases that do not appear in the text are dropped. Returns the text exactly as written there.
export function locateFlaggedPhrases(originalText, phrases) {
  const found = [];
  for (const phrase of phrases) {
    const wanted = String(phrase.text ?? "").trim();
    if (!wanted) continue;
    // A case-insensitive search on the original text, so positions match what the reader sees.
    const match = new RegExp(escapeRegExp(wanted), "i").exec(originalText);
    if (!match) continue;
    const start = match.index;
    // Highlight whole words: "reject" found inside "rejected" highlights "rejected".
    const end = start + match[0].length + wordRestLength(originalText, start + match[0].length);
    if (found.some((f) => f.start === start && f.end === end)) continue;
    found.push({ text: originalText.slice(start, end), reason: phrase.reason, start, end });
  }
  return found.sort((a, b) => a.start - b.start);
}

// ---------- Decision Check: the verdict on a human decision ----------

// The five areas of ethical risk in a human decision. Scores mean risk: higher is worse.
export const DECISION_AREAS = [
  { id: "harm", label: "Harm to people" },
  { id: "fairness", label: "Fairness" },
  { id: "honesty", label: "Honesty and openness" },
  { id: "autonomy", label: "Respect for choice and dignity" },
  { id: "accountability", label: "Accountability" },
];

export const VERDICT_WORDS = { ethical: "Ethical", questionable: "Questionable", unethical: "Unethical" };

// The verdict, computed by EthiCheck from the area scores and the three theories' stances, never by the model.
// Unethical: overall risk 50 or more, or two or more theories oppose the decision.
// Ethical: overall risk below 25, no theory opposes, and at least two support it.
// Questionable: everything in between.
export function decisionVerdict(overall, stances) {
  const opposes = stances.filter((stance) => stance === "opposes").length;
  const supports = stances.filter((stance) => stance === "supports").length;
  let verdict = "questionable";
  if (overall >= 50 || opposes >= 2) verdict = "unethical";
  else if (overall < 25 && opposes === 0 && supports >= 2) verdict = "ethical";
  const reason = `Overall ethical risk ${overall} of 100 (${riskLevel(overall)}). Of three ethical theories, ${supports} support the decision, ${opposes} oppose it and ${stances.length - supports - opposes} are mixed.`;
  return { verdict, label: VERDICT_WORDS[verdict], reason };
}

// The rule above in words, shown on every Decision Check report.
export const VERDICT_RULE =
  "EthiCheck computes the verdict, not the AI: Unethical if the overall ethical risk is 50 or more, or if two or more theories oppose the decision. " +
  "Ethical if the overall risk is below 25, no theory opposes it and at least two support it. Otherwise Questionable.";
