// The legal perspective (layer 4): laws chosen by region, facts and authorities only from config/laws.js.
import { describe, it, expect } from "vitest";
import request from "supertest";
import { authorities, laws, LEGAL_NOTE } from "../config/laws.js";
import { buildLegalSection, caseRegions } from "../server/services/legal.js";
import { validateLayer } from "../server/services/schemas.js";
import { fullCase, goodLayerReply, makeLiveApp, makeTestApp, quickCheck, signedInAgent, waitForReport } from "./helpers.js";

// Submits an analysis and waits for the finished report.
async function analyse(agent, body) {
  const start = await agent.post("/api/analyze").send(body);
  expect(start.status).toBe(202);
  return waitForReport(agent, start.body.id);
}

// A layer 4 reply giving every law the same relevance.
function legalReply(relevance = "likely applies", reasoning = "Because the case says so.") {
  return { legal: laws.map((law) => ({ law: law.id, relevance, reasoning, clarityQuestions: ["Where are users?"], citations: [] })) };
}

describe("Legal perspective", () => {
  it("is part of a live report, with authorities taken from config/laws.js and never from the model's text", async () => {
    const { app } = makeLiveApp((layer, prompt) => {
      if (layer !== 4) return goodLayerReply(layer, prompt);
      return JSON.stringify(legalReply("likely applies", "Report this to the Imaginary Data Authority within 2 days."));
    });
    const agent = await signedInAgent(app);
    const result = await analyse(agent, fullCase()); // regions: ["EU"]
    const legal = result.report.legal;
    expect(result.report.source).toBe("live");
    expect(legal.note).toBe(LEGAL_NOTE);
    expect(legal.regions).toEqual(["eu"]);
    expect(legal.laws.map((l) => l.id).sort()).toEqual(["eu-ai-act", "eu-gdpr"]);
    const expectedIds = ["eu-dpa", "edpb", "eu-ai-office", "eu-msa"];
    expect(legal.authorities.map((a) => a.id).sort()).toEqual([...expectedIds].sort());
    for (const authority of legal.authorities) {
      const { name, role, url } = authorities.find((a) => a.id === authority.id);
      expect(authority).toMatchObject({ name, role, url });
    }
    expect(JSON.stringify(legal.authorities)).not.toContain("Imaginary");
    const gdpr = legal.laws.find((l) => l.id === "eu-gdpr");
    expect(gdpr.status).toBe(laws.find((l) => l.id === "eu-gdpr").status);
  });

  it("rejects a reply that invents a law, skips one or uses an unknown relevance word", () => {
    const good = legalReply();
    expect(validateLayer(4, JSON.stringify(good), new Set()).value).toBeTruthy();
    const invented = structuredClone(good);
    invented.legal[0].law = "made-up-law";
    expect(validateLayer(4, JSON.stringify(invented), new Set()).error).toBeTruthy();
    const missing = { legal: good.legal.slice(1) };
    expect(validateLayer(4, JSON.stringify(missing), new Set()).error).toBeTruthy();
    const wrongWord = structuredClone(good);
    wrongWord.legal[0].relevance = "definitely illegal";
    expect(validateLayer(4, JSON.stringify(wrongWord), new Set()).error).toBeTruthy();
  });

  it("finds India and the EU in the case, and shows both when neither is named", () => {
    expect(caseRegions({ regions: ["Mumbai"] })).toEqual({ regions: ["india"], stated: true });
    expect(caseRegions({ text: "Used by banks in Germany and India" })).toEqual({ regions: ["india", "eu"], stated: true });
    expect(caseRegions({ text: "A chatbot for our customers." })).toEqual({ regions: ["india", "eu"], stated: false });
    expect(caseRegions({ text: "We eat out on Sundays" }).stated).toBe(false); // "eu" must be a whole word
  });

  it("shows the finance-only RBI guidance only for finance cases or when judged relevant", () => {
    const unlikely = legalReply("unlikely");
    const india = { mode: "quick", text: "Used across India.", domain: "hiring" };
    expect(buildLegalSection(india, "", unlikely).laws.map((l) => l.id)).not.toContain("india-rbi-ai");
    const finance = { ...india, domain: "finance" };
    expect(buildLegalSection(finance, "", unlikely).laws.map((l) => l.id)).toContain("india-rbi-ai");
    expect(buildLegalSection(india, "", legalReply("may apply")).laws.map((l) => l.id)).toContain("india-rbi-ai");
  });

  it("lists no authorities when no law seems to apply", () => {
    const section = buildLegalSection({ mode: "quick", text: "India" }, "", legalReply("unlikely"));
    expect(section.laws.length).toBeGreaterThan(0);
    expect(section.authorities).toEqual([]);
  });

  it("is in the Markdown export, with the note and the authorities", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const result = await analyse(agent, fullCase({ sensitivity: ["personal"] }));
    const md = (await agent.get(`/api/reports/${result.id}/export?format=md`)).text;
    expect(md).toContain("## Legal perspective");
    expect(md).toContain(LEGAL_NOTE);
    expect(md).toContain("### Authorities to know about");
    expect(md).toContain("European Data Protection Board \\(EDPB\\)");
  });

  it("is part of a mock report too, labelled mock", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const result = await analyse(agent, quickCheck("Our lending app in India decides loans for customers using their personal data."));
    expect(result.report.source).toBe("mock");
    const ids = result.report.legal.laws.map((l) => l.id);
    expect(ids).toEqual(expect.arrayContaining(["india-dpdp", "india-rbi-ai"]));
    expect(ids.some((id) => id.startsWith("eu-"))).toBe(false);
    expect(result.report.legal.authorities.map((a) => a.id)).toEqual(expect.arrayContaining(["dpb-india", "rbi"]));
  });

  it("serves config/laws.js to the browser, so the frameworks page lists the laws from the same file", async () => {
    const res = await request(makeTestApp()).get("/config/laws.js");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/javascript/);
    expect(res.text).toContain("export const laws");
  });
});
