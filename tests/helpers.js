// Shared test setup: each call gives a fresh app on its own empty database.
import crypto from "node:crypto";
import request from "supertest";
import { inject } from "vitest";
import { createApp } from "../server/index.js";
import { openDatabase, prepareDatabase } from "../server/db/database.js";
import { createLlm } from "../server/services/llm.js";
import { createEmbedder } from "../server/services/embedder.js";
import { mockLayers } from "../server/services/mockAnalyzer.js";
import { MODEL_SCHEMAS } from "../server/services/schemas.js";

// A long, non-placeholder secret so sessions are signed the same way as in production.
process.env.JWT_SECRET ??= "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz";

// A new database name, so each test app starts empty.
export function freshDbName() {
  return `ethos_test_${crypto.randomBytes(6).toString("hex")}`;
}

// Creates an app with an empty database on the test MongoDB. With no options it has no Gemini key
// at all, even if the developer's .env has one, so tests never call the real API.
// options.dbName reuses a database, to check that data survives a restart.
export function makeTestApp(options = {}) {
  return createApp({
    mongoUri: inject("mongoUri"),
    dbName: options.dbName ?? freshDbName(),
    llm: options.llm ?? createLlm({ apiKey: "", model: "" }),
    embedder: options.embedder ?? createEmbedder({ apiKey: "", model: "" }),
  });
}

// A fresh, empty, ready database without an app, for tests of the database code itself.
// The knowledge base is not loaded.
export async function testDb() {
  const { db } = openDatabase(inject("mongoUri"), freshDbName());
  await prepareDatabase(db);
  return db;
}

// Like makeTestApp, but waits until indexes and the knowledge base are ready, for tests that
// use the database directly instead of through a request.
export async function readyTestApp(options = {}) {
  const app = makeTestApp(options);
  await app.locals.ready;
  return app;
}

// Finds which layer (1 to 5) a request is for, from the schema it sends.
export function layerOf(config) {
  return Number(Object.keys(MODEL_SCHEMAS).find((layer) => MODEL_SCHEMAS[layer] === config.responseJsonSchema));
}

// Reads the passage ids listed in a prompt's SOURCES block, such as "K12".
export function sourceIdsIn(prompt) {
  return [...prompt.matchAll(/^\[(K\d+)\]/gm)].map((m) => m[1]);
}

// A good live answer for one layer: the rule-based layers, marked as live, citing the first source offered.
export function goodLayerReply(layer, prompt) {
  const layers = mockLayers({ mode: "quick", contentType: "ai-output", text: "" }, "");
  const reply = structuredClone(layers[layer]);
  const firstSource = sourceIdsIn(prompt)[0];
  if (layer === 1) reply.theories[0].summary = "LIVE answer from the stub model.";
  if (layer === 5 && firstSource) reply.axes[0].citations = [firstSource];
  return JSON.stringify(reply);
}

// A stand-in for the Gemini SDK client. respond(layer, prompt, config) returns reply text or throws.
// Every call is recorded in client.calls.
export function stubClient(respond = goodLayerReply) {
  const client = {
    calls: [],
    models: {
      generateContent: async ({ contents, config }) => {
        const layer = layerOf(config);
        client.calls.push({ layer, prompt: contents, config, at: Date.now() });
        return { text: await respond(layer, contents, config) };
      },
    },
  };
  return client;
}

// An app whose "live" model is the stub client, with a generous queue so tests do not wait.
export function makeLiveApp(respond, llmOptions = {}) {
  const client = stubClient(respond);
  const llm = createLlm({ client, model: "stub-model", maxRpm: 1000, ...llmOptions });
  return { app: makeTestApp({ llm }), client };
}

// Signs a new user up and returns a supertest agent that keeps the session cookie.
export async function signedInAgent(app, email = "user@example.com") {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({ email, password: "correct horse battery" });
  if (res.status !== 201) throw new Error(`Sign up failed: ${res.status}`);
  return agent;
}

// Asks for a report until it is complete or failed.
export async function waitForReport(agent, id, timeoutMs = 10_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const res = await agent.get(`/api/reports/${id}`);
    if (res.body.status === "complete" || res.body.status === "failed") return res.body;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("The report did not finish in time.");
}

// A Quick Check body.
export function quickCheck(text = "Our chatbot answers customer questions about loans and credit limits automatically.") {
  return { mode: "quick", contentType: "ai-output", text };
}

// A full case body with every field filled.
export function fullCase(overrides = {}) {
  return {
    mode: "case",
    title: "AI resume screener",
    domain: "hiring",
    tags: ["recruitment", "screening"],
    description: "The tool ranks job applicants and automatically rejects the lowest scores using historical hiring data and postcodes.",
    modelType: "classifier",
    automation: "fully automated",
    dataSources: ["CVs", "past hiring decisions"],
    sensitivity: ["personal"],
    trainingDataOrigin: "Ten years of internal hiring records.",
    safeguards: "None stated.",
    affectedGroups: ["job applicants"],
    scope: "group",
    reversibility: "partly",
    regions: ["EU"],
    scaleEstimate: "20,000 applicants a year",
    ...overrides,
  };
}

// Finds the session cookie in a response's Set-Cookie headers.
export function sessionCookie(res) {
  return (res.headers["set-cookie"] ?? []).find((c) => c.startsWith("ethos_session="));
}
