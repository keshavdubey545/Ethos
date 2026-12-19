// The same case gives the same scores: an unchanged case reuses the person's earlier live report.
import { describe, it, expect } from "vitest";
import { createLlm } from "../server/services/llm.js";
import { caseFingerprint } from "../server/services/reuse.js";
import { validateAnalysisInput } from "../server/services/validators.js";
import { goodLayerReply, makeLiveApp, makeTestApp, quickCheck, readyTestApp, signedInAgent, waitForReport } from "./helpers.js";

// A stub model that, like a real one, gives different scores every time it is asked.
function changingModel() {
  let asked = 0;
  return (layer, prompt) => {
    const reply = JSON.parse(goodLayerReply(layer, prompt));
    if (layer === 5) {
      asked += 1;
      for (const axis of reply.axes) axis.score = 20 + asked * 10;
    }
    return JSON.stringify(reply);
  };
}

// Sends a case and returns the finished report.
async function run(agent, body) {
  const start = await agent.post("/api/analyze").send(body);
  expect(start.status).toBe(202);
  return (await waitForReport(agent, start.body.id)).report;
}

describe("Running the same case again", () => {
  it("gives identical scores without asking the model again, and says the result was reused", async () => {
    const { app, client } = makeLiveApp(changingModel());
    const agent = await signedInAgent(app);
    const first = await run(agent, quickCheck());
    const calls = client.calls.length;
    const second = await run(agent, quickCheck());
    const third = await run(agent, quickCheck());
    expect(client.calls).toHaveLength(calls);
    for (const repeat of [second, third]) {
      expect(repeat.reportId).not.toBe(first.reportId);
      expect(repeat.overallRiskScore).toBe(first.overallRiskScore);
      expect(repeat.axes).toEqual(first.axes);
      expect(repeat.risks).toEqual(first.risks);
      expect(repeat.reusedFrom).toBe(first.createdAt);
    }
    expect(first.reusedFrom).toBeUndefined();
    const md = (await agent.get(`/api/reports/${second.reportId}/export?format=md`)).text;
    expect(md).toContain("Same case as your earlier report");
    // The copy is a full report of its own in the library.
    expect((await agent.get("/api/reports/summary")).body.total).toBe(3);
  });

  it("analyses afresh when the case changes, for another person, and after the earlier reports are deleted", async () => {
    const { app, client } = makeLiveApp(changingModel());
    const agent = await signedInAgent(app);
    const first = await run(agent, quickCheck());
    const perReport = client.calls.length;
    await run(agent, quickCheck("Our chatbot answers questions about loans and also approves them automatically."));
    expect(client.calls).toHaveLength(perReport * 2);
    const other = await run(await signedInAgent(app, "other@example.com"), quickCheck());
    expect(other.reusedFrom).toBeUndefined();
    expect(client.calls).toHaveLength(perReport * 3);
    await agent.delete(`/api/reports/${first.reportId}`);
    expect((await run(agent, quickCheck())).reusedFrom).toBeUndefined();
    expect(client.calls).toHaveLength(perReport * 4);
  });

  it("never reuses a basic report, so the AI is asked as soon as it is back", async () => {
    let working = false;
    const { app } = makeLiveApp((layer, prompt) => {
      if (!working) throw new Error("model is down");
      return goodLayerReply(layer, prompt);
    });
    const agent = await signedInAgent(app);
    expect((await run(agent, quickCheck())).source).toBe("mock");
    working = true;
    const live = await run(agent, quickCheck());
    expect(live.source).toBe("live");
    expect(live.reusedFrom).toBeUndefined();
  });

  it("makes a new fingerprint when the model or the knowledge base changes", async () => {
    const app = await readyTestApp();
    const db = app.locals.db;
    const input = validateAnalysisInput(quickCheck()).value;
    const before = await caseFingerprint(db, "model-a", input);
    expect(await caseFingerprint(db, "model-a", input)).toBe(before);
    expect(await caseFingerprint(db, "model-b", input)).not.toBe(before);
    await db.collection("kb_documents").updateOne({ file_name: "altai.md" }, { $set: { file_hash: "changed" } });
    expect(await caseFingerprint(db, "model-a", input)).not.toBe(before);
  });

  it("reuses Decision Check and Dispute Check results too", async () => {
    const decision = { summary: "S.", consequences: [{ stakeholder: "Staff", effect: "E.", timeframe: "short term", direction: "harm", likelihood: "likely" }], theories: ["utilitarian", "deontological", "virtue-care"].map((theory) => ({ theory, stance: "mixed", reasoning: "R.", citations: [] })), areas: ["harm", "fairness", "honesty", "autonomy", "accountability"].map((area) => ({ area, score: 40, rationale: "R." })), alternatives: [], questionsToConsider: [] };
    const dispute = { summary: "S.", issues: [{ title: "T", explanation: "E.", routeIds: ["consumer-nch"], citations: [] }], sides: { person: ["P."], otherSide: ["O."] }, decidingFacts: [], missingFacts: [], documents: [], questionsForLawyer: [] };
    const calls = [];
    const respond = async ({ contents }) => {
      calls.push(contents);
      return { text: JSON.stringify(contents.includes("analyse the ethics of the decision") ? decision : dispute) };
    };
    const llm = createLlm({ client: { models: { generateContent: respond } }, model: "stub-model", maxRpm: 1000 });
    const agent = await signedInAgent(makeTestApp({ llm }));
    const bodies = [
      { mode: "decision", status: "considering", description: "We plan to move every worker to night shifts from next month." },
      { mode: "dispute", disputeType: "consumer", description: "The shop refuses to repair the fridge I bought last month.", acknowledged: true },
    ];
    for (const body of bodies) {
      calls.length = 0;
      const first = await run(agent, body);
      expect(first.source).toBe("live");
      const second = await run(agent, body);
      expect(calls).toHaveLength(1);
      expect(second.reusedFrom).toBe(first.createdAt);
      expect(second.verdict).toEqual(first.verdict);
    }
  });
});
