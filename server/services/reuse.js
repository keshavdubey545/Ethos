// Gives the same case the same result. An AI model can answer the same question a little differently
// each time, so when a person sends a case they have already had analysed, EthiCheck copies that
// report instead of asking the model again. The report says so, and uses no AI quota.
import crypto from "node:crypto";
import { laws } from "../../config/laws.js";
import { disputeKindFor } from "../../config/disputes.js";
import { knowledgeFingerprints } from "../db/knowledge.js";
import { findReportByFingerprint } from "../db/reports.js";
import { DECISION_SYSTEM_INSTRUCTION, decisionPrompt } from "./decisionEngine.js";
import { DISPUTE_SYSTEM_INSTRUCTION, disputePrompt } from "./disputeEngine.js";
import { SYSTEM_INSTRUCTION, layerPrompt } from "./prompts.js";
import { SCHEMA_VERSION } from "./schemas.js";

// The instructions EthiCheck would send for this kind of case, with the case itself left out.
function instructionsFor(input) {
  if (input.mode === "decision") return [DECISION_SYSTEM_INSTRUCTION, decisionPrompt("", [])];
  if (input.mode === "dispute") {
    const kind = disputeKindFor(input.case);
    return [DISPUTE_SYSTEM_INSTRUCTION, disputePrompt(kind, "", []), kind];
  }
  return [SYSTEM_INSTRUCTION, ...[1, 2, 3, 4, 5].map((layer) => layerPrompt(layer, "", [])), laws];
}

// A short code for everything that shapes a result: the case, the model, the instructions and the
// knowledge files. If any of them changes, the code changes and the case is analysed afresh.
export async function caseFingerprint(db, modelName, input) {
  const parts = [SCHEMA_VERSION, input.mode, input.case, modelName, instructionsFor(input), await knowledgeFingerprints(db)];
  return crypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

// Finds this person's earlier live report on the same case and copies it under the new id, or returns null.
export async function copyEarlierReport(db, userId, fingerprint, reportId) {
  const earlier = await findReportByFingerprint(db, userId, fingerprint);
  if (!earlier) return null;
  // reusedFrom keeps the date of the original analysis, even when this is a copy of a copy.
  return { ...earlier, reportId, createdAt: new Date().toISOString(), reusedFrom: earlier.reusedFrom ?? earlier.createdAt };
}
