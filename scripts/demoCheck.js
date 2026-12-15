// npm run demo:check: is this machine ready for a live demo? Prints one line per item:
// PASS, WARN (works, but worth fixing) or FAIL (fix before the demo), each with how to fix it.
// With a key set it makes one real generation call and one real embedding call and times them.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { frameworks } from "../config/frameworks.js";
import { engineSettings, readRateLimits } from "../config/limits.js";
import { openDatabase } from "../server/db/database.js";
import { aiUsageToday, chunksNeedingEmbedding, countChunks, recordAiCall } from "../server/db/knowledge.js";
import { isPlaceholderSecret } from "../server/middleware/requireAuth.js";
import { createEmbedder } from "../server/services/embedder.js";
import { createLlm, createTimeBudget } from "../server/services/llm.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CALLS_PER_REPORT = 4; // one report makes four generation calls
const STALE_DAYS = 90;
const results = [];

// Records and prints one result line.
function report(state, item, detail, fix = "") {
  results.push(state);
  console.log(`${state.padEnd(5)} ${item}: ${detail}${fix && state !== "PASS" ? `\n      Fix: ${fix}` : ""}`);
}

// The environment variables a live demo needs.
function checkEnvironment() {
  const missing = ["GEMINI_API_KEY", "GEMINI_MODEL", "EMBEDDING_MODEL"].filter((name) => !process.env[name]?.trim());
  if (missing.length) report("FAIL", "Environment", `not set: ${missing.join(", ")}`, "Copy .env.example to .env and fill these in from Google AI Studio.");
  else report("PASS", "Environment", `GEMINI_MODEL=${process.env.GEMINI_MODEL}, EMBEDDING_MODEL=${process.env.EMBEDDING_MODEL}`);
  if (isPlaceholderSecret(process.env.JWT_SECRET)) {
    report("FAIL", "JWT_SECRET", "missing, a placeholder or shorter than 32 characters", 'Set it to long random text, for example the output of: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  } else report("PASS", "JWT_SECRET", "set");
}

// Opens the database and makes sure it can be written to.
function checkDatabase() {
  const databasePath = process.env.DATABASE_PATH ?? path.join(rootDir, "data", "ethos.sqlite");
  try {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    const db = openDatabase(databasePath);
    // Taking the write lock and letting it go proves writes are possible without changing anything.
    db.exec("BEGIN IMMEDIATE; ROLLBACK;");
    report("PASS", "Database", `writable at ${databasePath}`);
    return db;
  } catch (error) {
    report("FAIL", "Database", `cannot open or write ${databasePath} (${error.message})`, "Check that the data folder exists and this user may write to it, or set DATABASE_PATH.");
    return null;
  }
}

// The knowledge base: passages loaded, and embedded with the current model.
function checkKnowledge(db) {
  const passages = countChunks(db);
  if (passages === 0) return report("FAIL", "Knowledge base", "no passages", "Run npm run ingest.");
  const model = process.env.EMBEDDING_MODEL;
  if (!model) return report("WARN", "Knowledge base", `${passages} passages, no embeddings (keyword search only)`, "Set EMBEDDING_MODEL and run npm run ingest.");
  const missing = chunksNeedingEmbedding(db, model).length;
  if (missing > 0) return report("FAIL", "Knowledge base", `${missing} of ${passages} passages have no embedding from ${model}`, "Run npm run ingest.");
  report("PASS", "Knowledge base", `${passages} passages, all embedded with ${model}`);
}

// Measures how long a promise takes, in seconds with one decimal.
async function timed(work) {
  const started = performance.now();
  const value = await work();
  return { value, seconds: ((performance.now() - started) / 1000).toFixed(1) };
}

// One real generation call with a tiny JSON request.
async function checkGeneration(db) {
  const llm = createLlm();
  if (!llm.isConfigured()) return report("FAIL", "Generation call", "NOT RUN: no key or no GEMINI_MODEL", "Set GEMINI_API_KEY and GEMINI_MODEL.");
  const request = {
    systemInstruction: "Reply only with JSON that matches the schema.",
    prompt: "Is this a connection test? Answer true.",
    schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
  };
  try {
    const { value, seconds } = await timed(() => llm.generate(request, createTimeBudget(), { onSend: () => recordAiCall(db, "generation") }));
    const parsed = JSON.parse(value);
    if (parsed.ok !== true) return report("FAIL", "Generation call", `answered in ${seconds}s but not as expected: ${value.slice(0, 80)}`, "Check that GEMINI_MODEL supports JSON output.");
    report("PASS", "Generation call", `${llm.modelName} answered in ${seconds}s`);
  } catch (error) {
    report("FAIL", "Generation call", error.message, "Check the key, the model name and today's quota in Google AI Studio.");
  }
}

// One real embedding call.
async function checkEmbedding(db) {
  const embedder = createEmbedder();
  if (!embedder.isConfigured()) return report("FAIL", "Embedding call", "NOT RUN: no key or no EMBEDDING_MODEL", "Set GEMINI_API_KEY and EMBEDDING_MODEL.");
  try {
    const { value, seconds } = await timed(() => embedder.embedTexts(["connection test"], "query", () => recordAiCall(db, "embedding")));
    report("PASS", "Embedding call", `${embedder.modelName} answered in ${seconds}s with ${value[0].length} numbers`);
  } catch (error) {
    report("FAIL", "Embedding call", error.message, "Check the key and the embedding model name in Google AI Studio.");
  }
}

// Rate limits must let a room of people on one shared network sign up and try it.
function checkRateLimits() {
  const limits = readRateLimits();
  const problems = [];
  if (limits.signupsPerHour < 25) problems.push(`RATE_SIGNUPS_PER_HOUR=${limits.signupsPerHour} (use at least 25)`);
  if (limits.loginFailures < 10) problems.push(`RATE_LOGIN_FAILURES=${limits.loginFailures} (use at least 10)`);
  if (limits.readsPerMinute < 60) problems.push(`RATE_READS_PER_MIN=${limits.readsPerMinute} (use at least 60)`);
  if (problems.length) return report("FAIL", "Rate limits", problems.join("; "), "Raise these in .env: everyone in the room may share one IP address.");
  report("PASS", "Rate limits", `${limits.signupsPerHour} sign-ups an hour, ${limits.analysesPerHour} analyses an hour per address`);
  if (process.env.NODE_ENV === "production" && (process.env.TRUST_PROXY ?? "0") === "0") {
    report("WARN", "TRUST_PROXY", "0 in production", "Set TRUST_PROXY=1 if the host puts a proxy in front, or every visitor shares one limit.");
  }
}

// Storage that survives a restart.
function checkStorage() {
  if (process.env.PERSISTENT_STORAGE === "true") return report("PASS", "PERSISTENT_STORAGE", "true");
  report("FAIL", "PERSISTENT_STORAGE", "not \"true\"", "Use a host or disk that keeps data/ across restarts, then set PERSISTENT_STORAGE=true.");
}

// Framework facts must have been checked recently.
function checkFrameworkDates() {
  const now = Date.now();
  const stale = frameworks.filter((f) => (now - Date.parse(f.checkedOn)) / 86_400_000 > STALE_DAYS);
  if (stale.length) return report("WARN", "Framework dates", `checked more than ${STALE_DAYS} days ago: ${stale.map((f) => `${f.shortName} (${f.checkedOn})`).join(", ")}`, "Review each official source and update checkedOn in config/frameworks.js.");
  report("PASS", "Framework dates", `all checked within ${STALE_DAYS} days`);
}

// Today's AI usage and how many reports the rest of today's allowance covers.
function printUsage(db) {
  const usage = aiUsageToday(db);
  const limit = engineSettings.geminiDailyLimit;
  const left = Math.max(0, limit - usage.generation_calls);
  const reports = Math.floor(left / CALLS_PER_REPORT);
  const state = reports >= 3 ? "PASS" : "WARN";
  report(state, "AI usage today", `${usage.generation_calls} of ${limit} generation calls used, ${usage.embedding_calls} embedding calls; enough left for ${reports} reports`, "Run the sample cases on an earlier day, or raise the quota and GEMINI_DAILY_LIMIT.");
}

// Runs every check and sets the exit code: 1 if anything failed.
async function main() {
  console.log("Ethos demo check\n");
  checkEnvironment();
  const db = checkDatabase();
  if (db) {
    checkKnowledge(db);
    await checkGeneration(db);
    await checkEmbedding(db);
  }
  checkRateLimits();
  checkStorage();
  checkFrameworkDates();
  if (db) printUsage(db);
  const failed = results.filter((r) => r === "FAIL").length;
  const warned = results.filter((r) => r === "WARN").length;
  console.log(`\n${failed} failed, ${warned} warnings, ${results.length - failed - warned} passed.`);
  process.exitCode = failed ? 1 : 0;
}

await main();
