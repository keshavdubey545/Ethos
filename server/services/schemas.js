// The shape of an EthiCheck report, defined once. The same schemas are sent to the model
// (as its required JSON output) and used here to check what comes back.
import { frameworks, theories } from "../../config/frameworks.js";
import { LAW_IDS, RELEVANCE } from "../../config/laws.js";
import { stripControlChars } from "./validators.js";

/**
 * @typedef {{ axis: string, score: number, explanation: string, confidence: number, citations: string[] }} AxisScore
 * @typedef {{ theory: string, verdict: "acceptable"|"conditional"|"problematic", score: number, summary: string,
 *   keyFindings: string[], details: { pointsFor: string[], pointsAgainst: string[] }, confidence: number, citations: string[] }} TheoryAnalysis
 * @typedef {{ name: string, alignment: "aligned"|"partial"|"gap"|"not stated", note: string, citations: string[] }} PrincipleCheck
 * @typedef {{ nist: { function: string, coverage: number, gaps: string[], citations: string[] }[],
 *   ieee7000: { area: string, status: "met"|"partial"|"gap"|"not stated", note: string }[],
 *   euAiAct: { tier: string, reasoning: string, obligations: string[], confidence: number, citations: string[] },
 *   altai: PrincipleCheck[], unesco: PrincipleCheck[], oecd: PrincipleCheck[] }} StandardsAssessment
 * @typedef {{ id: string, title: string, description: string, axis: string, likelihood: number, impact: number,
 *   affected: string[], citations: string[] }} Risk
 * @typedef {{ id: string, optionA: string, optionB: string, tension: string, recommendation: string }} TradeOff
 * @typedef {{ id: string, priority: "P0"|"P1"|"P2", action: string, owner: string, effort: "low"|"medium"|"high",
 *   riskIds: string[], estimatedReduction: number }} MitigationItem
 * @typedef {{ schemaVersion: number, reportId: string, createdAt: string, source: "live"|"mock", modelName: string|null,
 *   ragUsed: boolean, case: object, executiveSummary: string, overallRiskScore: number, overallRiskLevel: string,
 *   highestAxis: { axis: string, label: string, score: number, level: string }, humanReviewRecommended: boolean,
 *   axes: AxisScore[], theories: TheoryAnalysis[], standards: StandardsAssessment, legal: object, risks: Risk[], tradeOffs: TradeOff[],
 *   roadmap: MitigationItem[], flaggedPhrases: { text: string, reason: string, start: number, end: number }[],
 *   assumptions: string[], sources: { id: string, title: string, url: string, excerpt: string }[] }} AnalysisReport
 */

// Version 2 added the legal perspective (layer 4); reports from version 1 have no legal section.
export const SCHEMA_VERSION = 2;

// The five risk axes, in display order.
export const AXES = [
  { id: "fairness", label: "Fairness and non-discrimination" },
  { id: "privacy", label: "Privacy and data protection" },
  { id: "transparency", label: "Transparency and explainability" },
  { id: "safety", label: "Safety and robustness" },
  { id: "accountability", label: "Accountability and human oversight" },
];
export const AXIS_IDS = AXES.map((a) => a.id);

// Names that the model must use exactly, read from config/frameworks.js.
const names = (id) => frameworks.find((f) => f.id === id).principles;
export const NAMES = {
  theories: theories.map((t) => t.id),
  nist: names("nist-ai-rmf"),
  ieee7000: names("ieee-7000"),
  euTiers: names("eu-ai-act"),
  altai: names("altai"),
  unesco: names("unesco"),
  oecd: names("oecd"),
  laws: LAW_IDS,
};

// Small builders that keep the schemas below readable.
const text = { type: "string" };
const textList = (max) => ({ type: "array", items: { type: "string" }, maxItems: max });
const score = { type: "integer", minimum: 0, maximum: 100 };
const confidence = { type: "number", minimum: 0, maximum: 1 };
const citations = { type: "array", items: { type: "string" }, maxItems: 5 };
const oneOf = (values) => ({ type: "string", enum: values });
const exactly = (item, count) => ({ type: "array", items: item, minItems: count, maxItems: count });
function object(properties) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}
const principleCheck = (allowedNames) =>
  object({ name: oneOf(allowedNames), alignment: oneOf(["aligned", "partial", "gap", "not stated"]), note: text, citations });
const flaggedPhrases = { type: "array", maxItems: 8, items: object({ text, reason: text }) };

// Layer 1: the three schools of ethics.
export const layer1Schema = object({
  theories: exactly(
    object({
      theory: oneOf(NAMES.theories),
      verdict: oneOf(["acceptable", "conditional", "problematic"]),
      score,
      summary: text,
      keyFindings: textList(5),
      details: object({ pointsFor: textList(4), pointsAgainst: textList(4) }),
      confidence,
      citations,
    }),
    3,
  ),
});

// Layer 2: NIST AI RMF functions and IEEE 7000 review areas.
export const layer2Schema = object({
  nist: exactly(object({ function: oneOf(NAMES.nist), coverage: score, gaps: textList(4), citations }), 4),
  ieee7000: exactly(object({ area: oneOf(NAMES.ieee7000), status: oneOf(["met", "partial", "gap", "not stated"]), note: text }), 5),
});

// Layer 3: EU AI Act tier, ALTAI, UNESCO and OECD.
export const layer3Schema = object({
  euAiAct: object({ tier: oneOf(NAMES.euTiers), reasoning: text, obligations: textList(8), confidence, citations }),
  altai: exactly(principleCheck(NAMES.altai), NAMES.altai.length),
  unesco: exactly(principleCheck(NAMES.unesco), NAMES.unesco.length),
  oecd: exactly(principleCheck(NAMES.oecd), NAMES.oecd.length),
});

// Layer 4: how relevant each law in config/laws.js seems, and what the team must clarify.
// The model never names authorities, sections, dates or penalties; EthiCheck adds those from config/laws.js.
export const layer4Schema = object({
  legal: exactly(
    object({ law: oneOf(NAMES.laws), relevance: oneOf(RELEVANCE), reasoning: text, clarityQuestions: textList(4), citations }),
    NAMES.laws.length,
  ),
});

// Layer 5: synthesis of the earlier layers into scores, risks and a plan.
export const layer5Schema = object({
  executiveSummary: text,
  axes: exactly(object({ axis: oneOf(AXIS_IDS), score, explanation: text, confidence, citations }), 5),
  risks: {
    type: "array",
    minItems: 1,
    maxItems: 8,
    items: object({
      id: text,
      title: text,
      description: text,
      axis: oneOf(AXIS_IDS),
      likelihood: { type: "integer", minimum: 1, maximum: 5 },
      impact: { type: "integer", minimum: 1, maximum: 5 },
      affected: textList(5),
      citations,
    }),
  },
  tradeOffs: { type: "array", maxItems: 4, items: object({ id: text, optionA: text, optionB: text, tension: text, recommendation: text }) },
  roadmap: {
    type: "array",
    minItems: 1,
    maxItems: 9,
    items: object({
      id: text,
      priority: oneOf(["P0", "P1", "P2"]),
      action: text,
      owner: text,
      effort: oneOf(["low", "medium", "high"]),
      riskIds: textList(5),
      estimatedReduction: { type: "number", minimum: 0, maximum: 100 },
    }),
  },
  flaggedPhrases,
  assumptions: textList(6),
});

export const LAYER_SCHEMAS = { 1: layer1Schema, 2: layer2Schema, 3: layer3Schema, 4: layer4Schema, 5: layer5Schema };

// Gemini refuses schemas with "too many states": long enum names, list lengths and number ranges.
// So the model gets a lighter copy of each schema (same fields and types), and every reply is
// still checked against the full schema above. The prompt lists the exact names, and the system
// instruction gives the score ranges, so the model has the same guidance.
const LONG_ENUM_CHARS = 20; // enums with a value longer than this are left to the prompt and the check

// Returns a copy of a schema without the parts that make it too complex for the model to serve.
export function lighterSchema(schema) {
  if (Array.isArray(schema)) return schema.map(lighterSchema);
  if (!schema || typeof schema !== "object") return schema;
  const copy = {};
  for (const [key, value] of Object.entries(schema)) {
    if (["minItems", "maxItems", "minimum", "maximum"].includes(key)) continue;
    if (key === "enum" && value.some((v) => String(v).length > LONG_ENUM_CHARS)) continue;
    copy[key] = key === "properties" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, lighterSchema(v)])) : lighterSchema(value);
  }
  return copy;
}

// The schemas sent to the model, one per layer.
export const MODEL_SCHEMAS = Object.fromEntries(Object.entries(LAYER_SCHEMAS).map(([layer, schema]) => [layer, lighterSchema(schema)]));

// Checks a value against the subset of JSON Schema used above. Returns a list of problems.
export function schemaErrors(value, schema, where = "reply") {
  if (schema.enum && !schema.enum.includes(value)) return [`${where} must be one of: ${schema.enum.join(", ")}`];
  switch (schema.type) {
    case "object":
      return objectErrors(value, schema, where);
    case "array":
      return arrayErrors(value, schema, where);
    case "string":
      return typeof value === "string" ? [] : [`${where} must be text`];
    case "integer":
    case "number":
      return numberErrors(value, schema, where);
    default:
      return [];
  }
}

// Checks an object's required fields and each known field.
function objectErrors(value, schema, where) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [`${where} must be an object`];
  const errors = [];
  for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${where}.${key} is missing`);
  for (const [key, child] of Object.entries(schema.properties ?? {})) {
    if (key in value) errors.push(...schemaErrors(value[key], child, `${where}.${key}`));
  }
  return errors;
}

// Checks an array's length and each item.
function arrayErrors(value, schema, where) {
  if (!Array.isArray(value)) return [`${where} must be a list`];
  const errors = [];
  if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${where} needs at least ${schema.minItems} items`);
  if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${where} allows at most ${schema.maxItems} items`);
  value.forEach((item, i) => errors.push(...schemaErrors(item, schema.items, `${where}[${i}]`)));
  return errors;
}

// Checks a number and its range.
function numberErrors(value, schema, where) {
  if (typeof value !== "number" || !Number.isFinite(value)) return [`${where} must be a number`];
  if (schema.minimum !== undefined && value < schema.minimum) return [`${where} must be at least ${schema.minimum}`];
  if (schema.maximum !== undefined && value > schema.maximum) return [`${where} must be at most ${schema.maximum}`];
  return [];
}

// Says whether a list covers each allowed name exactly once (e.g. all seven ALTAI requirements).
function coversEachOnce(list, key, allowedNames) {
  const seen = list.map((item) => item[key]);
  return seen.length === allowedNames.length && allowedNames.every((name) => seen.includes(name));
}

// Checks that each fixed list names every expected item once. Returns a list of problems.
function coverageErrors(layer, data) {
  const checks = {
    1: [["theories", "theory", NAMES.theories]],
    2: [["nist", "function", NAMES.nist], ["ieee7000", "area", NAMES.ieee7000]],
    3: [["altai", "name", NAMES.altai], ["unesco", "name", NAMES.unesco], ["oecd", "name", NAMES.oecd]],
    4: [["legal", "law", NAMES.laws]],
    5: [["axes", "axis", AXIS_IDS]],
  }[layer];
  return checks.filter(([list, key, allowed]) => !coversEachOnce(data[list], key, allowed)).map(([list]) => `${list} must name each item once`);
}

// Removes control characters from every string and caps very long ones.
export function cleanStrings(value) {
  if (typeof value === "string") return stripControlChars(value).trim().slice(0, 2000);
  if (Array.isArray(value)) return value.map(cleanStrings);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, cleanStrings(child)]));
  }
  return value;
}

// Removes every citation whose ID was not in this call's retrieved set.
// A claim left with no citations after removal is marked unsourced. Returns how many were removed.
export function removeUnknownCitations(value, allowedIds) {
  let removed = 0;
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node.citations)) {
      const kept = node.citations.filter((id) => allowedIds.has(id));
      if (kept.length < node.citations.length) {
        removed += node.citations.length - kept.length;
        if (kept.length === 0) node.unsourced = true;
      }
      node.citations = [...new Set(kept)];
    }
    Object.values(node).forEach(visit);
  };
  visit(value);
  return removed;
}

// Turns raw model text into an object, repairing common slips: code fences,
// text around the JSON, and trailing commas. Returns null if it still cannot be read.
export function parseModelJson(raw) {
  let textValue = String(raw ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const first = textValue.indexOf("{");
  const last = textValue.lastIndexOf("}");
  if (first === -1 || last <= first) return null;
  textValue = textValue.slice(first, last + 1);
  for (const candidate of [textValue, textValue.replace(/,\s*([}\]])/g, "$1")]) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try the repaired version next
    }
  }
  return null;
}

// Parses, checks and cleans one layer's reply. Returns { value } or { error }.
export function validateLayer(layer, raw, allowedIds) {
  const parsed = parseModelJson(raw);
  if (!parsed) return { error: "The reply was not valid JSON." };
  const errors = schemaErrors(parsed, LAYER_SCHEMAS[layer]);
  if (errors.length === 0) errors.push(...coverageErrors(layer, parsed));
  if (errors.length > 0) return { error: errors.slice(0, 5).join("; ") };
  const value = cleanStrings(parsed);
  const removedCitations = removeUnknownCitations(value, allowedIds);
  return { value, removedCitations };
}
