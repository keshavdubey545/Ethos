// Decision Check: the ethics of a decision made by people. The model predicts; EthiCheck computes the verdict.
import { describe, it, expect } from "vitest";
import { decisionSamples } from "../public/js/decisionSamples.js";
import { validateDecisionReply } from "../server/services/decisionEngine.js";
import { decisionVerdict } from "../server/services/scoring.js";
import { makeLiveApp, makeTestApp, signedInAgent, sourceIdsIn, waitForReport } from "./helpers.js";

// A Decision Check request body.
function decision(overrides = {}) {
  return {
    mode: "decision",
    status: "considering",
    description: "A company plans to lay off staff by e-mail on a Friday and keep it secret from clients until then.",
    affected: "Employees, clients",
    ...overrides,
  };
}

// A well-formed model reply, with chosen stances and area scores.
function goodReply({ stances = ["mixed", "opposes", "opposes"], scores = [70, 40, 60, 50, 40], citation = null } = {}) {
  const ids = ["utilitarian", "deontological", "virtue-care"];
  const areas = ["harm", "fairness", "honesty", "autonomy", "accountability"];
  return {
    summary: "A company plans layoffs announced by e-mail.",
    consequences: [
      { stakeholder: "Laid-off staff", effect: "Sudden loss of income.", timeframe: "short term", direction: "harm", likelihood: "likely" },
      { stakeholder: "Remaining staff", effect: "Lower trust in leadership.", timeframe: "long term", direction: "harm", likelihood: "possible" },
    ],
    theories: ids.map((theory, i) => ({ theory, stance: stances[i], reasoning: "Reasoning.", citations: citation ? [citation, "K9999"] : [] })),
    areas: areas.map((area, i) => ({ area, score: scores[i], rationale: "Rationale." })),
    alternatives: [{ option: "Tell staff in person with notice", tradeOffs: "Slower, but fairer." }],
    questionsToConsider: ["Could the leadership bonuses be returned?"],
  };
}

// Submits a Decision Check and waits for the finished report.
async function check(agent, body) {
  const start = await agent.post("/api/analyze").send(body);
  expect(start.status).toBe(202);
  return waitForReport(agent, start.body.id);
}

describe("Decision Check", () => {
  it("computes the verdict by a fixed rule, not from the model", () => {
    expect(decisionVerdict(20, ["supports", "supports", "mixed"]).verdict).toBe("ethical");
    expect(decisionVerdict(20, ["supports", "mixed", "mixed"]).verdict).toBe("questionable");
    expect(decisionVerdict(20, ["supports", "supports", "opposes"]).verdict).toBe("questionable");
    expect(decisionVerdict(40, ["supports", "supports", "supports"]).verdict).toBe("questionable");
    expect(decisionVerdict(40, ["opposes", "opposes", "supports"]).verdict).toBe("unethical");
    expect(decisionVerdict(50, ["supports", "supports", "supports"]).verdict).toBe("unethical");
  });

  it("uses a live reply: scores and verdict from scoring.js, unknown citations removed, no roadmap, Markdown export", async () => {
    const { app, client } = makeLiveApp((layer, prompt) => JSON.stringify(goodReply({ citation: sourceIdsIn(prompt)[0] ?? null })));
    const agent = await signedInAgent(app);
    const result = await check(agent, decision());
    const report = result.report;
    expect(client.calls).toHaveLength(1);
    expect(report.kind).toBe("decision");
    expect(report.source).toBe("live");
    expect(report.overallRiskScore).toBe(52); // (70 + 40 + 60 + 50 + 40) / 5
    expect(report.level).toBe("high");
    expect(report.verdict.verdict).toBe("unethical");
    expect(report.highestArea.axis).toBe("harm");
    for (const theory of report.theories) expect(theory.citations).not.toContain("K9999");

    const library = await agent.get("/api/reports");
    expect(library.body.reports[0]).toMatchObject({ mode: "decision", verdict: "unethical", overallScore: null });
    expect((await agent.get("/api/reports/summary")).body.total).toBe(0); // the portfolio counts AI-system reports only
    expect((await agent.put(`/api/reports/${result.id}/progress`).send({ completed_item_ids: [] })).status).toBe(409);

    const md = (await agent.get(`/api/reports/${result.id}/export?format=md`)).text;
    expect(md).toContain("## Verdict: Unethical");
    expect(md).toContain("EthiCheck computes the verdict, not the AI");
    expect(md).toContain("Laid-off staff");
    expect(md).toContain("AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.");
  });

  it("refuses a reply that skips or repeats a theory or an area", () => {
    const missing = goodReply();
    missing.theories[2].theory = "utilitarian";
    expect(validateDecisionReply(JSON.stringify(missing), new Set()).error).toMatch(/Each theory/);
    const badArea = goodReply();
    badArea.areas[4].area = "harm";
    expect(validateDecisionReply(JSON.stringify(badArea), new Set()).error).toMatch(/Each area/);
    const badScore = goodReply({ scores: [70, 40, 60, 50, 140] });
    expect(validateDecisionReply(JSON.stringify(badScore), new Set()).error).toBeTruthy();
  });

  it("falls back to a labelled mock with a verdict when there is no model, and validates input", async () => {
    const agent = await signedInAgent(makeTestApp());
    const report = (await check(agent, decision())).report;
    expect(report.source).toBe("mock");
    expect(["ethical", "questionable", "unethical"]).toContain(report.verdict.verdict);
    expect(report.areas.find((a) => a.axis === "honesty").score).toBeGreaterThan(50); // "secret"
    const noStatus = await agent.post("/api/analyze").send(decision({ status: "maybe" }));
    expect(noStatus.status).toBe(400);
    expect(noStatus.body.field).toBe("status");
    const short = await agent.post("/api/analyze").send(decision({ description: "Too short" }));
    expect(short.body.field).toBe("description");
  });

  it("has sample cases that are all accepted", async () => {
    const agent = await signedInAgent(makeTestApp());
    for (const sample of decisionSamples) {
      const report = (await check(agent, decision({ ...sample.case }))).report;
      expect(report.kind).toBe("decision");
    }
  });
});
