// Dispute Check: issues from the model, routes and facts only from config/disputes.js, never a verdict.
import { describe, it, expect } from "vitest";
import { crimeCategories, crimeRoutes } from "../config/crimes.js";
import { CRIME_CATEGORY_IDS, DISPUTE_NOTE, EMERGENCY_NOTE, DISPUTE_TYPE_IDS, disputeKindFor, disputeTypeById } from "../config/disputes.js";
import { disputeSamples } from "../public/js/disputeSamples.js";
import { validateDisputeReply } from "../server/services/disputeEngine.js";
import { DISPUTE_SOURCES, retrieve } from "../server/services/retriever.js";
import { makeLiveApp, makeTestApp, quickCheck, readyTestApp, signedInAgent, sourceIdsIn, waitForReport } from "./helpers.js";

// A Dispute Check request body.
function dispute(overrides = {}) {
  return {
    mode: "dispute",
    disputeType: "consumer",
    description: "I bought a washing machine online on 2 March. It stopped working after a week and the seller refuses a refund or repair.",
    outcome: "A refund",
    acknowledged: true,
    ...overrides,
  };
}

// A well-formed model reply for a consumer dispute.
function goodReply(overrides = {}) {
  return {
    summary: "A washing machine stopped working soon after purchase and the seller refused to help.",
    issues: [{ title: "Faulty goods", explanation: "The machine stopped working within a week.", routeIds: ["consumer-nch", "consumer-commission"], citations: [] }],
    sides: { person: ["The machine failed within a week"], otherSide: ["The seller may say the warranty is with the manufacturer"] },
    decidingFacts: ["What the warranty says"],
    missingFacts: ["The price paid"],
    documents: ["The invoice"],
    questionsForLawyer: ["Is a repair or a refund the better request?"],
    ...overrides,
  };
}

// Submits a Dispute Check and waits for the finished report.
async function check(agent, body) {
  const start = await agent.post("/api/analyze").send(body);
  expect(start.status).toBe(202);
  return waitForReport(agent, start.body.id);
}

describe("Dispute Check", () => {
  it("without a key gives a labelled mock report with routes and facts from config/disputes.js and no scores", async () => {
    const agent = await signedInAgent(makeTestApp());
    const result = await check(agent, dispute());
    const report = result.report;
    expect(report.kind).toBe("dispute");
    expect(report.source).toBe("mock");
    expect(report.note).toBe(DISPUTE_NOTE);
    expect(report.overallRiskScore).toBeUndefined();
    const config = disputeTypeById("consumer");
    expect(report.routes.map((r) => r.id)).toEqual(config.routes.map((r) => r.id));
    for (const route of report.routes) expect(route.facts).toEqual(config.routes.find((r) => r.id === route.id).facts);
    expect(report.issues.map((i) => i.title)).toContain("A refund, return or cancellation");
    expect(report.routes.find((r) => r.id === "consumer-commission").suggested).toBe(true);

    const library = await agent.get("/api/reports");
    expect(library.body.reports[0]).toMatchObject({ mode: "dispute", overallScore: null, level: null });
    const summary = await agent.get("/api/reports/summary");
    expect(summary.body.total).toBe(0); // the portfolio counts AI-system reports only
    expect((await agent.put(`/api/reports/${result.id}/progress`).send({ completed_item_ids: [] })).status).toBe(409);

    const md = (await agent.get(`/api/reports/${result.id}/export?format=md`)).text;
    expect(md).toContain(DISPUTE_NOTE);
    expect(md).toContain("e-jagriti.gov.in");
    expect(md).toContain("Basic report, written by simple rules");
    expect(md).toContain("AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.");
  });

  it("refuses an unknown kind of dispute and a request without the not-legal-advice confirmation", async () => {
    const agent = await signedInAgent(makeTestApp());
    const noAck = await agent.post("/api/analyze").send(dispute({ acknowledged: undefined }));
    expect(noAck.status).toBe(400);
    expect(noAck.body.field).toBe("acknowledged");
    const badType = await agent.post("/api/analyze").send(dispute({ disputeType: "divorce" }));
    expect(badType.status).toBe(400);
    expect(badType.body.field).toBe("disputeType");
  });

  it("uses a live reply, keeping only routes of the chosen kind of dispute and citing only sources it was sent", async () => {
    const { app, client } = makeLiveApp((layer, prompt) => {
      const firstSource = sourceIdsIn(prompt)[0];
      const reply = goodReply();
      reply.issues[0].routeIds.push("workplace-posh"); // a route from another kind of dispute
      reply.issues[0].citations = firstSource ? [firstSource, "K9999"] : ["K9999"];
      return JSON.stringify(reply);
    });
    await app.locals.ready;
    const agent = await signedInAgent(app);
    const report = (await check(agent, dispute())).report;
    expect(report.source).toBe("live");
    expect(client.calls).toHaveLength(1);
    expect(report.issues[0].routes.map((r) => r.id)).toEqual(["consumer-nch", "consumer-commission"]);
    expect(report.issues[0].citations).not.toContain("K9999");
    expect(client.calls[0].prompt).toContain("<CASE>");
    expect(client.calls[0].prompt).not.toContain("workplace-posh");
  });

  it("refuses a reply that says who will win, and falls back to a labelled mock", async () => {
    const verdict = goodReply({ summary: "You will win this case easily." });
    expect(validateDisputeReply(JSON.stringify(verdict), disputeTypeById("consumer"), new Set()).error).toMatch(/judged the case/);
    const { app, client } = makeLiveApp(() => JSON.stringify(verdict));
    const agent = await signedInAgent(app);
    const report = (await check(agent, dispute())).report;
    expect(client.calls).toHaveLength(2); // one retry
    expect(report.source).toBe("mock");
    expect(JSON.stringify(report)).not.toContain("You will win");
  });

  it("keeps dispute passages out of AI-system reports and AI-system passages out of disputes", async () => {
    const app = await readyTestApp();
    const db = app.locals.db;
    const query = "consumer refund seller washing machine salary employer fraud bank personal data AI system";
    const disputeFiles = DISPUTE_SOURCES;
    const synthesis = await retrieve(db, { queryText: query, layer: 5 });
    expect(synthesis.passages.some((p) => disputeFiles.includes(p.fileName))).toBe(false);
    const forDispute = await retrieve(db, { queryText: query, layer: "dispute" });
    expect(forDispute.passages.length).toBeGreaterThan(0);
    expect(forDispute.passages.every((p) => disputeFiles.includes(p.fileName))).toBe(true);
  });

  it("covers crime with the emergency note first, and insurance and government services, each with free legal aid", async () => {
    const agent = await signedInAgent(makeTestApp());
    const crime = (await check(agent, dispute({ disputeType: "crime", description: "Two men snatched my phone on the street last night and hit me when I tried to stop them. I cannot afford a lawyer." }))).report;
    expect(crime.urgent).toBe(EMERGENCY_NOTE);
    expect(crime.routes[0].id).toBe("crime-emergency");
    expect(crime.routes.find((r) => r.id === "crime-police").suggested).toBe(true);
    expect(crime.routes.find((r) => r.id === "legal-aid").suggested).toBe(true); // "cannot afford a lawyer"
    const crimeMd = (await agent.get(`/api/reports/${crime.reportId}/export?format=md`)).text;
    expect(crimeMd).toContain(EMERGENCY_NOTE);

    const insurance = (await check(agent, dispute({ disputeType: "insurance", description: "My health insurance claim was rejected last month and the insurer gave no clear reason." }))).report;
    expect(insurance.urgent).toBeNull();
    expect(insurance.routes.find((r) => r.id === "insurance-ombudsman").suggested).toBe(true);
    expect(insurance.routes.find((r) => r.id === "legal-aid").suggested).toBe(false);

    const government = (await check(agent, dispute({ disputeType: "government", description: "My pension application has been pending at the office for eight months with no reply." }))).report;
    expect(government.routes.map((r) => r.id)).toEqual(["gov-cpgrams", "gov-rti", "legal-aid"]);
    expect(government.laws).toEqual([]);
    const govMd = (await agent.get(`/api/reports/${government.reportId}/export?format=md`)).text;
    expect(govMd).not.toContain("Laws named on the official pages");
  });

  it("shows each side's case and the facts that matter most, and refuses a reply that weighs the sides", async () => {
    const { app } = makeLiveApp(() => JSON.stringify(goodReply()));
    const agent = await signedInAgent(app);
    const report = (await check(agent, dispute())).report;
    expect(report.sides).toEqual({ person: ["The machine failed within a week"], otherSide: ["The seller may say the warranty is with the manufacturer"] });
    expect(report.decidingFacts).toEqual(["What the warranty says"]);
    const md = (await agent.get(`/api/reports/${report.reportId}/export?format=md`)).text;
    expect(md).toContain("## Each side's case");
    expect(md).toContain("The seller may say the warranty is with the manufacturer");

    const weighed = goodReply({ sides: { person: ["You have the stronger case."], otherSide: [] } });
    expect(validateDisputeReply(JSON.stringify(weighed), disputeTypeById("consumer"), new Set()).error).toMatch(/judged the case/);
    const missing = goodReply();
    delete missing.sides;
    expect(validateDisputeReply(JSON.stringify(missing), disputeTypeById("consumer"), new Set()).error).toBeTruthy();
  });

  it("covers family and housing with a note that the rules depend on the State or personal law", async () => {
    const agent = await signedInAgent(makeTestApp());
    const housing = (await check(agent, dispute({ disputeType: "housing", description: "The builder has not handed over my flat three years after the promised date of possession." }))).report;
    expect(housing.stateNote).toMatch(/State law/);
    expect(housing.routes.find((r) => r.id === "housing-rera").suggested).toBe(true);
    expect(housing.routes.find((r) => r.id === "housing-tenancy").suggested).toBe(false);
    expect(housing.sides.person.length).toBeGreaterThan(0);
    const family = (await check(agent, dispute({ disputeType: "family", description: "My son has stopped supporting my elderly mother, who has no income of her own." }))).report;
    expect(family.urgent).toBe(EMERGENCY_NOTE);
    expect(family.routes.find((r) => r.id === "family-senior-citizens").suggested).toBe(true);
  });

  it("refuses a reply that says someone is guilty or will be convicted", async () => {
    const crimeType = disputeTypeById("crime");
    for (const summary of ["The neighbour is guilty of theft.", "The accused will be convicted."]) {
      const reply = goodReply({ summary, issues: [{ title: "Theft", explanation: "A phone was taken.", routeIds: ["crime-police"], citations: [] }] });
      expect(validateDisputeReply(JSON.stringify(reply), crimeType, new Set()).error).toMatch(/judged the case/);
    }
  });

  it("has a sample case for every kind, each accepted and matched to at least one route of its kind", async () => {
    expect([...new Set(disputeSamples.map((s) => s.case.disputeType))].sort()).toEqual([...DISPUTE_TYPE_IDS].sort());
    const agent = await signedInAgent(makeTestApp());
    for (const sample of disputeSamples) {
      const report = (await check(agent, dispute({ ...sample.case }))).report;
      expect(report.disputeType.id).toBe(sample.case.disputeType);
      // The mock's word rules recognise each sample, so it does not fall back to "the usual routes".
      expect(report.issues.some((issue) => issue.title !== disputeTypeById(sample.case.disputeType).name)).toBe(true);
    }
  });

  it("gives every kind of crime known routes, with the police and free legal aid", () => {
    expect(new Set(CRIME_CATEGORY_IDS).size).toBe(CRIME_CATEGORY_IDS.length);
    for (const category of crimeCategories) {
      const kind = disputeKindFor({ disputeType: "crime", crimeCategory: category.id });
      expect(kind.routes.every(Boolean), category.id).toBe(true);
      expect(kind.laws.every(Boolean), category.id).toBe(true);
      expect(kind.routes.some((r) => ["crime-police", "lost-police"].includes(r.id)), category.id).toBe(true);
      expect(kind.routes.at(-1).id).toBe("legal-aid");
      // The emergency number comes first whenever the 112 line is shown.
      expect(kind.routes[0].id === "crime-emergency", category.id).toBe(kind.urgent !== null);
    }
    const used = new Set(crimeCategories.flatMap((c) => c.routes));
    for (const route of crimeRoutes) expect(used.has(route.id), route.id).toBe(true);
  });

  it("helps with a lost marksheet and driving licence, suggesting only the documents named", async () => {
    const agent = await signedInAgent(makeTestApp());
    const sample = disputeSamples.find((s) => s.id === "crime-lost-documents");
    const report = (await check(agent, dispute({ ...sample.case }))).report;
    expect(report.disputeType.name).toBe("Crime: Lost or stolen document");
    expect(report.urgent).toBeNull();
    expect(report.laws).toEqual([]);
    const suggested = report.routes.filter((r) => r.suggested).map((r) => r.id);
    expect(suggested).toEqual(expect.arrayContaining(["lost-police", "doc-marksheet", "doc-driving-licence"]));
    expect(suggested).not.toContain("doc-passport");
    expect(suggested).not.toContain("online-cybercrime"); // the text does not mention misuse
    expect(report.routes.map((r) => r.id)).toContain("doc-passport"); // still listed, not suggested
    const md = (await agent.get(`/api/reports/${report.reportId}/export?format=md`)).text;
    expect(md).toContain("Form 2");
    expect(md).toContain("(checked 2026-12-19)");
  });

  it("refuses an unknown kind of crime, and treats a crime without one as before", async () => {
    const agent = await signedInAgent(makeTestApp());
    const bad = await agent.post("/api/analyze").send(dispute({ disputeType: "crime", crimeCategory: "piracy" }));
    expect(bad.status).toBe(400);
    expect(bad.body.field).toBe("crimeCategory");
    const old = disputeKindFor({ disputeType: "crime" });
    expect(old.name).toBe("Crime");
    expect(old.routes).toEqual(disputeTypeById("crime").routes);
  });

  it("does not change Quick Check", async () => {
    const agent = await signedInAgent(makeTestApp());
    const report = (await check(agent, quickCheck())).report;
    expect(report.kind).toBeUndefined();
    expect(typeof report.overallRiskScore).toBe("number");
  });
});
