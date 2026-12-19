// Runs one analysis: retrieve passages, call the model for five layers in order, check every
// reply, then compute the scores. If any live layer fails, the whole report comes from the
// rule-based mock instead. Live and mock results are never mixed in one report.
import crypto from "node:crypto";
import { brand } from "../../config/brand.js";
import { engineSettings } from "../../config/limits.js";
import { allChunks, recordAiCall } from "../db/knowledge.js";
import { completeReport, failReport, insertReport, pruneReports, saveFingerprint, setLayer, setWaiting } from "../db/reports.js";
import { DailyLimitError, MOCK_NOTICES, ModelBusyError, noticeForError, createTimeBudget } from "./llm.js";
import { runDecisionAnalysis } from "./decisionEngine.js";
import { runDisputeAnalysis } from "./disputeEngine.js";
import { buildLegalSection } from "./legal.js";
import { mockLayers } from "./mockAnalyzer.js";
import { SYSTEM_INSTRUCTION, layerPrompt } from "./prompts.js";
import { retrieve } from "./retriever.js";
import { caseFingerprint, copyEarlierReport } from "./reuse.js";
import { AXES, MODEL_SCHEMAS, NAMES, SCHEMA_VERSION, validateLayer } from "./schemas.js";
import {
  clamp,
  highestAxis,
  humanReviewRecommended,
  locateFlaggedPhrases,
  normaliseReductions,
  overallScore,
  riskLevel,
} from "./scoring.js";
import { caseToText } from "./validators.js";

export const LAYER_NAMES = ["Retrieving sources", "Ethical theories", "Operational standards", "Governance principles", "Legal perspective", "Synthesis"];
export const LAYERS = [1, 2, 3, 4, 5];
const SYNTHESIS = 5;
const noPassages = () => Object.fromEntries(LAYERS.map((layer) => [layer, []]));

// A random id that cannot be guessed, such as "Xk3v9QpL2mZa".
function newReportId() {
  return crypto.randomBytes(9).toString("base64url");
}

// Embeds the case once (if an embedding model is set) and finds passages for each of the five layers.
// If anything fails, the analysis carries on without sources.
async function retrieveForAllLayers(db, embedder, caseText, log) {
  try {
    let queryVector = null;
    if (embedder?.isConfigured()) {
      try {
        [queryVector] = await embedder.embedTexts([caseText], "query", () => countCall(db, "embedding"));
      } catch (error) {
        if (log) console.warn(`[retrieval] case embedding failed, using keywords: ${error.message}`);
      }
    }
    const byLayer = {};
    const chunks = await allChunks(db); // read once and shared, not once per layer
    for (const layer of LAYERS) {
      byLayer[layer] = (await retrieve(db, { chunks, queryText: caseText, queryVector, embeddingModel: embedder?.modelName ?? null, layer, log })).passages;
    }
    return byLayer;
  } catch (error) {
    if (log) console.warn(`[retrieval] failed, continuing without sources: ${error.message}`);
    return noPassages();
  }
}

// Counts one AI call for today. Counting must never stop an analysis, so a failed write is ignored.
export function countCall(db, kind) {
  recordAiCall(db, kind).catch(() => {});
}

// Prints how long a step took, so slow steps show in the server log.
function logTime(log, reportId, step, startedAt) {
  if (log) console.info(`[timing] ${reportId}: ${step} took ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
}

// Runs one layer: ask, check, and ask once more if the reply is unusable.
async function runLayer(llm, layer, prompt, allowedIds, budget, hooks) {
  let lastProblem = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await llm.generate({ systemInstruction: SYSTEM_INSTRUCTION, prompt, schema: MODEL_SCHEMAS[layer] }, budget, hooks);
      const checked = validateLayer(layer, raw, allowedIds);
      if (checked.value) return checked.value;
      lastProblem = checked.error;
    } catch (error) {
      if (error instanceof DailyLimitError || error instanceof ModelBusyError) throw error;
      lastProblem = error.message;
    }
  }
  throw new Error(`Layer ${layer} failed twice: ${lastProblem}`);
}

// Runs the five live layers. Layers 1 to 4 do not need each other, so they run at the same time.
// Layer 5 waits for them, because it combines their checked results.
async function runLiveLayers(db, llm, reportId, caseText, passagesByLayer, log) {
  const budget = createTimeBudget();
  const hooks = {
    onWaiting: (waiting) => setWaiting(db, reportId, waiting).catch(() => {}),
    onSend: () => countCall(db, "generation"),
  };
  const results = {};
  const runStep = async (layer, earlier = null) => {
    const startedAt = Date.now();
    const passages = passagesByLayer[layer];
    const prompt = layerPrompt(layer, caseText, passages, earlier);
    results[layer] = await runLayer(llm, layer, prompt, new Set(passages.map((p) => p.id)), budget, hooks);
    logTime(log, reportId, `step ${layer} (${LAYER_NAMES[layer]})`, startedAt);
  };
  try {
    await setLayer(db, reportId, 1);
    await Promise.all(LAYERS.filter((layer) => layer !== SYNTHESIS).map((layer) => runStep(layer)));
    await setLayer(db, reportId, SYNTHESIS);
    await runStep(SYNTHESIS, { theories: results[1].theories, ...results[2], ...results[3], ...results[4] });
  } catch (error) {
    budget.stop(); // one failed step makes the whole report a mock, so the others must not send more calls
    throw error;
  }
  return results;
}

// Puts a list in a fixed order by one of its keys, e.g. the seven ALTAI names in published order.
function inOrder(list, key, order) {
  return order.map((name) => list.find((item) => item[key] === name)).filter(Boolean);
}

// Rounds a score and keeps it between 0 and 100.
const cleanScore = (value) => clamp(Math.round(value), 0, 100);

// Gives risks, trade-offs and actions simple ids (R1, T1, M1) and keeps action-to-risk links valid.
function renumber(synthesis) {
  const riskIdMap = new Map();
  const risks = synthesis.risks.map((risk, i) => {
    riskIdMap.set(risk.id, `R${i + 1}`);
    return { ...risk, id: `R${i + 1}`, likelihood: clamp(Math.round(risk.likelihood), 1, 5), impact: clamp(Math.round(risk.impact), 1, 5) };
  });
  const roadmap = synthesis.roadmap.map((item, i) => ({
    ...item,
    id: `M${i + 1}`,
    riskIds: item.riskIds.map((id) => riskIdMap.get(id)).filter(Boolean),
  }));
  const tradeOffs = synthesis.tradeOffs.map((item, i) => ({ ...item, id: `T${i + 1}` }));
  return { risks, roadmap, tradeOffs };
}

// The first 280 characters of a passage, cut at a word.
function excerpt(textValue) {
  if (textValue.length <= 280) return textValue;
  return `${textValue.slice(0, 280).replace(/\s+\S*$/, "")}...`;
}

// Lists every passage that was sent to the model, marking the ones a finding cites.
function sourcesUsed(passagesByLayer, layers) {
  const cited = new Set(JSON.stringify(layers).match(/"K\d+"/g)?.map((id) => id.slice(1, -1)) ?? []);
  const byId = new Map();
  for (const passages of Object.values(passagesByLayer)) for (const p of passages) byId.set(p.id, p);
  return [...byId.values()].map((p) => ({
    id: p.id,
    title: p.label,
    heading: p.heading,
    url: p.url,
    excerpt: excerpt(p.text),
    cited: cited.has(p.id),
  }));
}

// Builds the final report from five checked layers (live or mock). Every score here is computed by EthiCheck.
export function assembleReport({ reportId, input, layers, source, modelName, passagesByLayer, notice = null }) {
  const synthesis = layers[SYNTHESIS];
  const axes = inOrder(synthesis.axes, "axis", AXES.map((a) => a.id)).map((a) => ({
    ...a,
    score: cleanScore(a.score),
    confidence: clamp(a.confidence, 0, 1),
  }));
  const overall = overallScore(axes);
  const { risks, roadmap, tradeOffs } = renumber(synthesis);
  const sources = source === "live" ? sourcesUsed(passagesByLayer, layers) : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    reportId,
    createdAt: new Date().toISOString(),
    source,
    modelName: source === "live" ? modelName : null,
    ragUsed: sources.length > 0,
    notice,
    limitations: brand.limitations,
    case: input.case,
    executiveSummary: synthesis.executiveSummary,
    overallRiskScore: overall,
    overallRiskLevel: riskLevel(overall),
    highestAxis: highestAxis(axes),
    humanReviewRecommended: humanReviewRecommended(axes, risks),
    axes,
    theories: inOrder(layers[1].theories, "theory", NAMES.theories).map((t) => ({ ...t, score: cleanScore(t.score) })),
    standards: {
      nist: inOrder(layers[2].nist, "function", NAMES.nist).map((n) => ({ ...n, coverage: cleanScore(n.coverage) })),
      ieee7000: inOrder(layers[2].ieee7000, "area", NAMES.ieee7000),
      euAiAct: layers[3].euAiAct,
      altai: inOrder(layers[3].altai, "name", NAMES.altai),
      unesco: inOrder(layers[3].unesco, "name", NAMES.unesco),
      oecd: inOrder(layers[3].oecd, "name", NAMES.oecd),
    },
    legal: buildLegalSection(input.case, input.inputText, layers[4]),
    risks,
    tradeOffs,
    roadmap: normaliseReductions(roadmap, overall),
    flaggedPhrases: locateFlaggedPhrases(input.inputText, synthesis.flaggedPhrases),
    assumptions: synthesis.assumptions,
    sources,
  };
}

// Runs the whole analysis for a report that has already been saved as running.
// services: { llm, embedder, log }. Never throws: problems end in a mock report or a failed status.
export async function runAnalysis(db, services, reportId, input) {
  if (input.mode === "dispute") return runDisputeAnalysis(db, services, reportId, input);
  if (input.mode === "decision") return runDecisionAnalysis(db, services, reportId, input);
  const { llm, embedder, log = false } = services;
  try {
    const startedAt = Date.now();
    const caseText = caseToText(input.case);
    await setLayer(db, reportId, 0);
    const passagesByLayer = await retrieveForAllLayers(db, embedder, caseText, log);
    let layers = null;
    let notice = null;
    if (!llm?.isConfigured()) {
      notice = MOCK_NOTICES.noModel;
    } else {
      try {
        layers = await runLiveLayers(db, llm, reportId, caseText, passagesByLayer, log);
      } catch (error) {
        notice = noticeForError(error);
        if (log) console.warn(`[analysis] ${reportId}: live analysis failed, using mock. ${error.message}`);
      }
    }
    const source = layers ? "live" : "mock";
    const report = assembleReport({
      reportId,
      input,
      layers: layers ?? mockLayers(input.case, input.inputText),
      source,
      modelName: llm?.modelName ?? null,
      passagesByLayer,
      notice,
    });
    await completeReport(db, reportId, report, SYNTHESIS);
    logTime(log, reportId, `whole ${source} report`, startedAt);
    return report;
  } catch (error) {
    if (log) console.error(`[analysis] ${reportId} failed: ${error.message}`);
    await failReport(db, reportId, "The analysis could not be completed. Try again.").catch(() => {});
    return null;
  }
}

// Reuses this person's earlier result if the case is unchanged; otherwise runs the analysis.
// Only live reports are reused. If the check itself fails, the case is simply analysed again.
async function reuseOrRun(db, services, userId, id, input) {
  const { llm, log = false } = services;
  if (!llm?.isConfigured()) return runAnalysis(db, services, id, input);
  let fingerprint = null;
  try {
    fingerprint = await caseFingerprint(db, llm.modelName, input);
    const copy = await copyEarlierReport(db, userId, fingerprint, id);
    if (copy) {
      await completeReport(db, id, copy, copy.kind ? 1 : SYNTHESIS); // Dispute and Decision Checks have one step
      await saveFingerprint(db, id, fingerprint);
      return copy;
    }
  } catch (error) {
    if (log) console.warn(`[reuse] ${id}: could not look for an earlier result. ${error.message}`);
  }
  const report = await runAnalysis(db, services, id, input);
  if (fingerprint && report?.source === "live") {
    await saveFingerprint(db, id, fingerprint).catch((error) => log && console.warn(`[reuse] ${id}: ${error.message}`));
  }
  return report;
}

// Saves a new report as running and starts its analysis in the background.
// Returns the id at once, and `done`, a promise that settles when the analysis ends (used by tests).
export async function startAnalysis(db, services, userId, input) {
  const id = newReportId();
  await insertReport(db, {
    id,
    userId,
    title: input.title,
    inputText: input.inputText,
    case: input.case,
    contentType: input.contentType,
    domain: input.domain,
    fileName: input.fileName,
  });
  await pruneReports(db, userId, engineSettings.reportsKeptPerUser);
  const done = reuseOrRun(db, services, userId, id, input);
  return { id, done };
}
