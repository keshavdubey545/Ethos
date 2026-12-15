// Tests 17 to 19 (scoring rules) plus unit checks for flagged phrases and citations.
import { describe, it, expect } from "vitest";
import {
  highestAxis,
  humanReviewRecommended,
  locateFlaggedPhrases,
  normaliseReductions,
  overallScore,
  residualRisk,
  riskLevel,
} from "../server/services/scoring.js";
import { parseModelJson, removeUnknownCitations } from "../server/services/schemas.js";
import { fullCase, makeLiveApp, signedInAgent, waitForReport } from "./helpers.js";

// Five axes with the given scores and confidences.
function axes(scores, confidence = 0.8) {
  const ids = ["fairness", "privacy", "transparency", "safety", "accountability"];
  return ids.map((axis, i) => ({ axis, score: scores[i], confidence }));
}

describe("17. Risk levels", () => {
  it("are right at 24, 25, 49, 50, 74 and 75", () => {
    expect(riskLevel(24)).toBe("low");
    expect(riskLevel(25)).toBe("moderate");
    expect(riskLevel(49)).toBe("moderate");
    expect(riskLevel(50)).toBe("high");
    expect(riskLevel(74)).toBe("high");
    expect(riskLevel(75)).toBe("critical");
  });
});

describe("18. Overall score, highest axis and human review", () => {
  it("averages and rounds the five axes", () => {
    expect(overallScore(axes([10, 20, 30, 40, 51]))).toBe(30); // 30.2
    expect(overallScore(axes([10, 20, 30, 40, 53]))).toBe(31); // 30.6
  });

  it("names the highest axis", () => {
    expect(highestAxis(axes([10, 80, 30, 40, 50]))).toEqual({ axis: "privacy", label: "Privacy and data protection", score: 80, level: "critical" });
  });

  it("recommends review for low confidence, a critical axis or a critical risk", () => {
    const calm = axes([10, 20, 30, 40, 50], 0.8);
    const lowRisk = [{ likelihood: 3, impact: 3 }];
    expect(humanReviewRecommended(calm, lowRisk)).toBe(false);
    expect(humanReviewRecommended(axes([10, 20, 30, 40, 50], 0.49), lowRisk)).toBe(true);
    expect(humanReviewRecommended(axes([10, 20, 30, 40, 75], 0.8), lowRisk)).toBe(true);
    expect(humanReviewRecommended(calm, [{ likelihood: 4, impact: 5 }])).toBe(true);
    expect(humanReviewRecommended(calm, [{ likelihood: 3, impact: 6 }])).toBe(false); // 18 is below 20
  });
});

describe("19. Roadmap", () => {
  it("limits each reduction to 20 and the plan to 80% of the overall score", () => {
    const plan = normaliseReductions(
      [{ id: "M1", estimatedReduction: 50 }, { id: "M2", estimatedReduction: 20 }, { id: "M3", estimatedReduction: -5 }],
      40,
    );
    expect(plan.map((m) => m.estimatedReduction)).toEqual([16, 16, 0]); // 20+20 = 40 > 32, scaled by 0.8
    const total = plan.reduce((sum, m) => sum + m.estimatedReduction, 0);
    expect(total).toBeLessThanOrEqual(40 * 0.8);
    expect(residualRisk(40, plan, ["M1", "M2", "M3"])).toBe(8);
    expect(residualRisk(40, plan, [])).toBe(40);
  });

  it("saves ticked items on the server and updates the residual risk", async () => {
    const { app } = makeLiveApp();
    const agent = await signedInAgent(app);
    const start = await agent.post("/api/analyze").send(fullCase());
    const done = await waitForReport(agent, start.body.id);
    const plan = done.report.roadmap;
    const total = plan.reduce((sum, m) => sum + m.estimatedReduction, 0);
    expect(total).toBeLessThanOrEqual(done.report.overallRiskScore * 0.8);
    expect(done.residualRisk).toBe(done.report.overallRiskScore);

    const saved = await agent.put(`/api/reports/${start.body.id}/progress`).send({ completed_item_ids: [plan[0].id] });
    expect(saved.status).toBe(200);
    expect(saved.body.residualRisk).toBe(Math.round(done.report.overallRiskScore - plan[0].estimatedReduction));

    const again = await agent.get(`/api/reports/${start.body.id}`);
    expect(again.body.completedItemIds).toEqual([plan[0].id]);
    expect(again.body.residualRisk).toBe(saved.body.residualRisk);

    const bad = await agent.put(`/api/reports/${start.body.id}/progress`).send({ completed_item_ids: ["M999"] });
    expect(bad.status).toBe(400);
  });
});

describe("20. Flagged phrases (unit)", () => {
  it("keeps only phrases found in the text, with exact positions, ignoring case", () => {
    const text = "Applicants are Automatically Rejected below a cut-off.";
    const found = locateFlaggedPhrases(text, [
      { text: "automatically rejected", reason: "a" },
      { text: "not in the text", reason: "b" },
      { text: "cut-off.", reason: "c" },
    ]);
    expect(found).toEqual([
      { text: "Automatically Rejected", reason: "a", start: 15, end: 37 },
      { text: "cut-off.", reason: "c", start: 46, end: 54 },
    ]);
  });

  it("highlights whole words when a phrase ends inside a word", () => {
    const [found] = locateFlaggedPhrases("Applicants are automatically rejected by score.", [{ text: "automatically reject", reason: "a" }]);
    expect(found.text).toBe("automatically rejected");
  });
});

describe("21. Citations (unit)", () => {
  it("removes ids outside the retrieved set and marks the claim unsourced", () => {
    const value = { axes: [{ citations: ["K1", "K2"] }, { citations: ["K7"] }, { citations: [] }] };
    const removed = removeUnknownCitations(value, new Set(["K1"]));
    expect(removed).toBe(2);
    expect(value.axes[0]).toEqual({ citations: ["K1"] });
    expect(value.axes[1]).toEqual({ citations: [], unsourced: true });
    expect(value.axes[2]).toEqual({ citations: [] });
  });

  it("repairs model JSON with code fences and trailing commas", () => {
    expect(parseModelJson('```json\n{"a": [1, 2,],}\n```')).toEqual({ a: [1, 2] });
    expect(parseModelJson("no json here")).toBeNull();
  });
});
