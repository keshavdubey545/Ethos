// Tests 22 and 23: ingest and retrieval, plus the public knowledge route.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import request from "supertest";
import { insertReport } from "../server/db/reports.js";
import { insertUser } from "../server/db/users.js";
import { chunkKnowledgeFile, splitIntoPassages } from "../server/services/chunker.js";
import { defaultKnowledgeDir, ingestKnowledge, syncKnowledgeFiles } from "../server/services/ingest.js";
import { retrieve, selectPassages } from "../server/services/retriever.js";
import { createEmbedder } from "../server/services/embedder.js";
import { makeLiveApp, makeTestApp, quickCheck, signedInAgent, testDb, waitForReport } from "./helpers.js";

// Counts the "## " headings in every knowledge file except README.md.
function headingCount(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .reduce((sum, f) => sum + (fs.readFileSync(path.join(dir, f), "utf8").match(/^## /gm) ?? []).length, 0);
}

// Copies the knowledge folder to a temporary folder that a test may change.
function copyKnowledge() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ethos-kb-"));
  for (const f of fs.readdirSync(defaultKnowledgeDir)) fs.copyFileSync(path.join(defaultKnowledgeDir, f), path.join(dir, f));
  return dir;
}

// Counts the records in a collection.
const count = (db, collection) => db.collection(collection).countDocuments();

describe("22. Ingest", () => {
  it("makes one passage per heading, and running it again changes nothing", async () => {
    const db = await testDb();
    const first = await syncKnowledgeFiles(db);
    expect(first.files).toBe(19);
    expect(await count(db, "kb_chunks")).toBe(headingCount(defaultKnowledgeDir));
    expect(await count(db, "kb_chunks")).toBe(79);
    const again = await syncKnowledgeFiles(db);
    expect(again).toMatchObject({ unchanged: 19, added: 0, changed: 0, removed: 0 });
    expect(await count(db, "kb_chunks")).toBe(79);
  });

  it("keeps the title and heading, and takes the Source line out of the text", () => {
    const text = fs.readFileSync(path.join(defaultKnowledgeDir, "nist-ai-rmf.md"), "utf8");
    const { meta, passages } = chunkKnowledgeFile(text);
    expect(meta.title).toBe("NIST AI Risk Management Framework (AI RMF 1.0)");
    expect(passages[0].heading).toBe("What the framework is");
    expect(passages[0].sourceLink).toBe("https://www.nist.gov/itl/ai-risk-management-framework");
    expect(passages.every((p) => !p.text.includes("Source:"))).toBe(true);
  });

  it("skips TODO sections, updates changed sections, removes deleted ones, and leaves users and reports alone", async () => {
    const dir = copyKnowledge();
    const db = await testDb();
    const userId = (await insertUser(db, { name: "A", email: "a@example.com", passwordHash: "x" })).id;
    await insertReport(db, { id: "r1", userId, title: "Kept", inputText: "text", case: {}, contentType: null, domain: null });
    await db.collection("reports").updateOne({ _id: "r1" }, { $set: { status: "complete" } });
    await syncKnowledgeFiles(db, dir);

    const file = path.join(dir, "altai.md");
    const original = fs.readFileSync(file, "utf8");
    const sections = original.split(/^## /m);
    // Change the first section's text, mark the second as TODO and drop the last.
    sections[1] = sections[1].replace("self-assessment checklist", "self-assessment checklist (edited)");
    sections[2] = sections[2].replace("\n", "\nTODO: rewrite this.\n");
    fs.writeFileSync(file, sections.slice(0, -1).join("## "));

    const summary = await syncKnowledgeFiles(db, dir);
    expect(summary.changed).toBe(1);
    expect(summary.removed).toBe(2);
    expect(summary.skippedTodo).toHaveLength(1);
    expect(await count(db, "kb_chunks")).toBe(77);
    expect(await count(db, "users")).toBe(1);
    const reports = await db.collection("reports").find({}, { projection: { _id: 0, title: 1, status: 1 } }).toArray();
    expect(reports).toEqual([{ title: "Kept", status: "complete" }]);
  });

  it("splits only long sections, with overlap", () => {
    const words = Array.from({ length: 900 }, (_, i) => `w${i}`).join(" ");
    const pieces = splitIntoPassages(words, 400, 40);
    expect(pieces).toHaveLength(3);
    expect(pieces[1].split(" ")[0]).toBe("w360");
    expect(splitIntoPassages("short text", 400, 40)).toEqual(["short text"]);
  });

  it("embeds passages with a stub embedder and re-embeds when the model changes", async () => {
    const db = await testDb();
    const fakeClient = (dims) => ({
      models: { embedContent: async ({ contents }) => ({ embeddings: contents.map(() => ({ values: Array(dims).fill(0.5) })) }) },
    });
    const first = await ingestKnowledge(db, { embedder: createEmbedder({ client: fakeClient(3), model: "model-a" }) });
    expect(first.embedding.embedded).toBe(79);
    const same = await ingestKnowledge(db, { embedder: createEmbedder({ client: fakeClient(3), model: "model-a" }) });
    expect(same.embedding.embedded).toBe(0);
    const switched = await ingestKnowledge(db, { embedder: createEmbedder({ client: fakeClient(4), model: "model-b" }) });
    expect(switched.embedding.embedded).toBe(79);
    const chunks = await db.collection("kb_chunks").find().toArray();
    const kinds = [...new Set(chunks.map((c) => `${c.embedding_model}/${c.embedding_dimension}`))];
    expect(kinds).toEqual(["model-b/4"]);
  });
});

describe("23. Retrieval", () => {
  it("works by keywords without vectors and searches only the layer's sources", async () => {
    const db = await testDb();
    await syncKnowledgeFiles(db);
    const result = await retrieve(db, { queryText: "Employment recruiting CV screening candidate ranking high-risk Annex III duties", layer: 3 });
    expect(result.method).toBe("keyword");
    expect(result.passages.length).toBeGreaterThan(0);
    expect(result.passages[0].fileName).toBe("eu-ai-act.md");
    expect(result.passages.every((p) => ["eu-ai-act.md", "altai.md", "unesco-recommendation.md", "oecd-ai-principles.md"].includes(p.fileName))).toBe(true);
    expect(result.passages[0].label).toBe("EthiCheck summary of EU Artificial Intelligence Act");
  });

  it("lets each source contribute its best passage before filling the top 5", () => {
    const item = (file, score) => ({ chunk: { file_name: file }, score });
    const scored = [item("a", 0.9), item("a", 0.8), item("a", 0.7), item("a", 0.6), item("a", 0.55), item("b", 0.4), item("c", 0.01)];
    const chosen = selectPassages(scored, 0.05, 5);
    expect(chosen.map((c) => c.chunk.file_name)).toEqual(["a", "a", "a", "a", "b"]);
  });

  it("lets the analysis carry on when retrieval fails", async () => {
    const { app } = makeLiveApp();
    await app.locals.ready;
    // From now on, reading passages fails, as if that collection were broken.
    const db = app.locals.db;
    const realCollection = db.collection.bind(db);
    db.collection = (name, ...rest) => {
      if (name === "kb_chunks") throw new Error("passages unavailable");
      return realCollection(name, ...rest);
    };
    const agent = await signedInAgent(app);
    const start = await agent.post("/api/analyze").send(quickCheck());
    const done = await waitForReport(agent, start.body.id);
    expect(done.status).toBe("complete");
    expect(done.report.source).toBe("live");
    expect(done.report.ragUsed).toBe(false);
    expect(done.report.sources).toEqual([]);
  });
});

describe("Knowledge routes", () => {
  it("GET /api/knowledge is public and gives totals only", async () => {
    const res = await request(makeTestApp()).get("/api/knowledge");
    expect(res.status).toBe(200);
    expect(res.body.totals).toMatchObject({ documents: 19, passages: 79, embeddedPassages: 0 });
    expect(res.body.documents[0]).toHaveProperty("label");
    expect(JSON.stringify(res.body)).not.toMatch(/email|password/i);
  });

  it("POST /api/knowledge/search needs a session and returns scored passages", async () => {
    const app = makeTestApp();
    expect((await request(app).post("/api/knowledge/search").send({ query: "bias testing" })).status).toBe(401);
    const agent = await signedInAgent(app);
    const res = await agent.post("/api/knowledge/search").send({ query: "measure bias across groups after launch" });
    expect(res.status).toBe(200);
    expect(res.body.method).toBe("keyword");
    expect(res.body.passages[0]).toHaveProperty("score");
  });
});
