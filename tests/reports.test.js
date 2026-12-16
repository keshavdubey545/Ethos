// Tests 25 to 28: report ownership, the library, Markdown export and interrupted reports.
import { describe, it, expect } from "vitest";
import request from "supertest";
import { insertReport } from "../server/db/reports.js";
import { insertUser } from "../server/db/users.js";
import { escapeMarkdown } from "../server/services/exporters.js";
import { freshDbName, fullCase, makeLiveApp, makeTestApp, quickCheck, signedInAgent, waitForReport } from "./helpers.js";

// Starts an analysis and waits for it.
async function finishedReport(agent, body = quickCheck()) {
  const start = await agent.post("/api/analyze").send(body);
  return waitForReport(agent, start.body.id);
}

describe("25. Ownership", () => {
  it("stops one user reading, changing, exporting or deleting another user's report", async () => {
    const app = makeTestApp();
    const owner = await signedInAgent(app, "owner@example.com");
    const other = await signedInAgent(app, "other@example.com");
    const { id } = await finishedReport(owner);
    expect((await other.get(`/api/reports/${id}`)).status).toBe(404);
    expect((await other.put(`/api/reports/${id}/progress`).send({ completed_item_ids: [] })).status).toBe(404);
    expect((await other.get(`/api/reports/${id}/export?format=md`)).status).toBe(404);
    expect((await other.get(`/api/reports/${id}/export?format=json`)).status).toBe(404);
    expect((await other.delete(`/api/reports/${id}`)).status).toBe(404);
    expect((await other.get("/api/reports")).body.total).toBe(0);
    expect((await owner.get(`/api/reports/${id}`)).body.status).toBe("complete");
  });
});

// Adds finished reports straight to the database, oldest first, for library tests.
async function seedReports(db, userId, total) {
  for (let i = 1; i <= total; i += 1) {
    await insertReport(db, { id: `seed-${i}`, userId, title: `Seeded case ${i}`, inputText: "text", case: { mode: "quick" }, contentType: "policy", domain: i % 2 ? "finance" : "hiring" });
    const createdAt = new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString();
    await db.collection("reports").updateOne({ _id: `seed-${i}` }, { $set: { status: "failed", overall_score: i % 100, created_at: createdAt } });
  }
}

// The id of the one user in a test database.
async function onlyUserId(db) {
  return (await db.collection("users").findOne())._id;
}

// The id of the user with this email.
async function userIdFor(db, email) {
  return (await db.collection("users").findOne({ email }))._id;
}

describe("26. Case Library", () => {
  it("pages newest first, filters, and deletes", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const userId = await onlyUserId(app.locals.db);
    await seedReports(app.locals.db, userId, 25);

    const first = await agent.get("/api/reports");
    expect(first.body).toMatchObject({ total: 25, limit: 20, offset: 0 });
    expect(first.body.reports).toHaveLength(20);
    expect(first.body.reports[0].title).toBe("Seeded case 25");
    const second = await agent.get("/api/reports?limit=20&offset=20");
    expect(second.body.reports.map((r) => r.title)).toEqual(["Seeded case 5", "Seeded case 4", "Seeded case 3", "Seeded case 2", "Seeded case 1"]);
    expect((await agent.get("/api/reports?limit=500")).body.limit).toBe(50);
    expect((await agent.get("/api/reports?domain=hiring")).body.total).toBe(12);
    expect((await agent.get("/api/reports?q=case%2017")).body.reports.map((r) => r.title)).toEqual(["Seeded case 17"]);
    expect((await agent.get("/api/reports?level=low")).body.total).toBe(24); // scores 1 to 24 are low

    const del = await agent.delete("/api/reports/seed-25");
    expect(del.body).toEqual({ deleted: true });
    expect((await agent.get("/api/reports")).body.total).toBe(24);
    expect((await agent.get("/api/reports/seed-25")).status).toBe(404);
  });

  it("keeps only the newest 100 reports per user", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const userId = await onlyUserId(app.locals.db);
    await seedReports(app.locals.db, userId, 100);
    const done = await finishedReport(agent);
    const list = await agent.get("/api/reports?limit=50");
    expect(list.body.total).toBe(100);
    expect(list.body.reports[0].id).toBe(done.id);
    expect((await agent.get("/api/reports/seed-1")).status).toBe(404);
    expect((await agent.get("/api/reports/seed-2")).status).toBe(200);
  });
});

describe("27. Markdown export", () => {
  it("escapes special characters and includes sources and the limitations sentence", async () => {
    const { app } = makeLiveApp();
    const agent = await signedInAgent(app);
    const done = await finishedReport(agent, fullCase({ title: "Screener *v2* [beta](x) <b>#1</b> | test_case" }));
    const res = await agent.get(`/api/reports/${done.id}/export?format=md`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/markdown/);
    expect(res.headers["content-disposition"]).toBe(`attachment; filename="ethos-report-${done.id}.md"`);
    expect(res.text).toContain("# Screener \\*v2\\* \\[beta\\]\\(x\\) \\<b\\>\\#1\\</b\\> \\| test\\_case");
    expect(res.text).toContain("AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.");
    expect(res.text).toContain("## Sources");
    expect(res.text).toContain("Ethos summary of");
    expect(res.text).toContain("Analysed by AI \\(stub-model\\)");
  });

  it("escapes list markers only at the start", () => {
    expect(escapeMarkdown("- not a list")).toBe("\\- not a list");
    expect(escapeMarkdown("1. not a list")).toBe("1\\. not a list");
    expect(escapeMarkdown("well-known")).toBe("well-known");
  });

  it("refuses unknown formats", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const done = await finishedReport(agent);
    expect((await agent.get(`/api/reports/${done.id}/export?format=pdf`)).status).toBe(400);
  });
});

describe("28. Interrupted reports", () => {
  it("become failed at startup", async () => {
    const dbName = freshDbName();
    const first = makeTestApp({ dbName });
    await first.locals.ready;
    const userId = (await insertUser(first.locals.db, { name: null, email: "a@example.com", passwordHash: "x" })).id;
    await insertReport(first.locals.db, { id: "stuck", userId, title: "Stuck", inputText: "text", case: {}, contentType: null, domain: null });
    await first.locals.close();
    const restarted = makeTestApp({ dbName });
    await restarted.locals.ready;
    const row = await restarted.locals.db.collection("reports").findOne({ _id: "stuck" });
    expect(row.status).toBe("failed");
    expect(row.error_message).toMatch(/restarted/);
  });
});

describe("Workspace support", () => {
  it("returns the submitted case with a report, so the workspace can duplicate it", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const report = await finishedReport(agent, fullCase());
    expect(report.case.mode).toBe("case");
    expect(report.case.title).toBe(fullCase().title);
    expect(report.case.description).toBe(fullCase().description);
  });

  it("serves config/frameworks.js to the browser as JavaScript", async () => {
    const app = makeTestApp();
    const response = await request(app).get("/config/frameworks.js");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/javascript/);
    expect(response.text).toContain("export function euDatesForTier");
  });
});

describe("Portfolio strip summary", () => {
  // Adds one finished report with the given scores straight to the database.
  async function seedScored(db, userId, id, scores) {
    await insertReport(db, { id, userId, title: id, inputText: "text", case: { mode: "quick" }, contentType: "policy", domain: "hiring" });
    const overall = Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / 5);
    const fields = { status: "complete", overall_score: overall };
    for (const [axis, score] of Object.entries(scores)) fields[`score_${axis}`] = score;
    await db.collection("reports").updateOne({ _id: id }, { $set: fields });
  }

  it("counts only the user's finished reports by level and names the area with the highest average", async () => {
    const app = makeTestApp();
    const owner = await signedInAgent(app, "owner@example.com");
    const other = await signedInAgent(app, "other@example.com");
    const db = app.locals.db;
    const ownerId = await userIdFor(db, "owner@example.com");
    const otherId = await userIdFor(db, "other@example.com");
    // Overall 20 (low) and 60 (high); privacy averages (10 + 80) / 2 = 45, the highest.
    await seedScored(db, ownerId, "p-1", { fairness: 20, privacy: 10, transparency: 30, safety: 20, accountability: 20 });
    await seedScored(db, ownerId, "p-2", { fairness: 60, privacy: 80, transparency: 40, safety: 60, accountability: 60 });
    await seedScored(db, otherId, "p-3", { fairness: 90, privacy: 90, transparency: 90, safety: 90, accountability: 90 });
    await insertReport(db, { id: "p-4", userId: ownerId, title: "still running", inputText: "text", case: { mode: "quick" }, contentType: "policy", domain: "hiring" });

    const res = await owner.get("/api/reports/summary");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.byLevel).toEqual({ low: 1, moderate: 0, high: 1, critical: 0 });
    expect(res.body.weakestArea).toEqual({ axis: "privacy", label: "Privacy and data protection", average: 45 });
    expect((await other.get("/api/reports/summary")).body.byLevel.critical).toBe(1);
  });

  it("is empty for a new user and needs a session", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app, "new@example.com");
    expect((await agent.get("/api/reports/summary")).body).toEqual({ total: 0, byLevel: { low: 0, moderate: 0, high: 0, critical: 0 }, weakestArea: null });
    expect((await request(app).get("/api/reports/summary")).status).toBe(401);
  });
});
