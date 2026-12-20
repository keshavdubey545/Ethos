// Entry point. Builds the Express app (pages, static files, /api) and starts it
// when this file is run directly. Tests import createApp() instead.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { inputLimits } from "../config/limits.js";
import { openDatabase, prepareDatabase } from "./db/database.js";
import { pagesRouter, sendErrorPage } from "./routes/pages.js";
import { authRouter } from "./routes/auth.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandler.js";
import { assertSafeJwtSecret, requireAuth } from "./middleware/requireAuth.js";
import { requireJsonBody, sameOriginOnly } from "./middleware/validate.js";
import { createRateLimiters } from "./middleware/rateLimits.js";
import { analyzeRouter } from "./routes/analyze.js";
import { reportsRouter } from "./routes/reports.js";
import { exportRouter } from "./routes/export.js";
import { knowledgeRouter } from "./routes/knowledge.js";
import { contactRouter } from "./routes/contact.js";
import { documentsRouter } from "./routes/documents.js";
import { embedMissingPassages, syncKnowledgeFiles } from "./services/ingest.js";
import { createLlm } from "./services/llm.js";
import { createEmbedder } from "./services/embedder.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Builds the content security policy: scripts, styles and fonts only from this site.
function securityHeaders() {
  const isProduction = process.env.NODE_ENV === "production";
  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'"],
        "style-src": ["'self'"],
        "img-src": ["'self'", "data:"],
        "font-src": ["'self'"],
        "connect-src": ["'self'"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
        // Only ask browsers to upgrade to https where the site is actually served over https.
        "upgrade-insecure-requests": isProduction ? [] : null,
      },
    },
  });
}

// Serves the two self-hosted font packages from node_modules.
function serveFonts(app) {
  const fontDir = (name) => path.join(rootDir, "node_modules", "@fontsource-variable", name);
  const options = { maxAge: "30d", immutable: true };
  app.use("/fonts/archivo", express.static(fontDir("archivo"), options));
  app.use("/fonts/source-serif-4", express.static(fontDir("source-serif-4"), options));
}

// The MongoDB address. Production refuses to start without one, because a database that
// lives only in memory would lose every account and report on restart.
function mongoUriFromEnv() {
  const uri = (process.env.MONGODB_URI ?? "").trim();
  if (!uri && process.env.NODE_ENV === "production") {
    throw new Error("MONGODB_URI is missing. Set it to your MongoDB connection string before starting in production.");
  }
  return uri;
}

// In development with no MONGODB_URI, starts a throwaway MongoDB in memory so the app still runs.
// mongodb-memory-server is a development package, so it is loaded only here.
export async function startMemoryMongo() {
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const server = await MongoMemoryServer.create();
  console.warn("WARNING: MONGODB_URI is not set. Using a temporary in-memory MongoDB: everything is lost when the server stops.");
  return server.getUri();
}

// Applies the per-user read limit to GET requests only.
function limitReads(limiter) {
  return (req, res, next) => (req.method === "GET" ? limiter(req, res, next) : next());
}

// Adds every /api route. Anything not listed as public needs a session.
function mountApi(app, limiters) {
  app.use("/api", sameOriginOnly, requireJsonBody);

  // Public routes.
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRouter(limiters));
  app.use("/api", knowledgeRouter(limiters)); // GET /knowledge is public; its search route checks the session itself
  app.use("/api", contactRouter(limiters));

  // Everything below needs a signed-in user. Unknown routes also answer 401 to strangers,
  // so the API does not reveal which routes exist.
  app.use("/api", requireAuth, limitReads(limiters.reads));
  app.use("/api", analyzeRouter(limiters));
  app.use("/api", reportsRouter());
  app.use("/api", exportRouter());
  app.use("/api", documentsRouter(limiters));
  app.use("/api", apiNotFound);
}

// Loads any new or changed knowledge files (unchanged files are skipped by their fingerprint),
// then embeds passages in the background if an embedding model and key are set.
async function prepareKnowledgeBase(db, embedder, log) {
  const summary = await syncKnowledgeFiles(db);
  if (log && summary.added + summary.changed > 0) {
    console.log(`Knowledge base updated: ${summary.added} passages added, ${summary.changed} changed, from ${summary.files} files.`);
  }
  if (embedder.isConfigured()) {
    embedMissingPassages(db, embedder)
      .then((result) => log && result.embedded > 0 && console.log(`Embedded ${result.embedded} passages.`))
      .catch((error) => console.warn(`Embedding passages failed; keyword search will be used: ${error.message}`));
  }
}

// Runs a task again when it fails, waiting between tries, and gives up after the last one.
// A short database problem while the app wakes up then costs a few seconds, not a stopped server.
export async function withRetries(task, { attempts = 4, waitMs = 3_000 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.warn(`The database is not ready (try ${attempt} of ${attempts}): ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

// Creates the Express app without starting it.
// options.mongoUri and options.dbName choose the database (tests use a fresh one each time);
// otherwise MONGODB_URI and MONGODB_DB are used. options.llm and options.embedder let tests
// replace the Gemini services with stubs. app.locals.ready settles once the database is ready.
export function createApp(options = {}) {
  assertSafeJwtSecret();
  const uri = options.mongoUri ?? mongoUriFromEnv();
  if (!uri) throw new Error("No MongoDB address. Set MONGODB_URI (or run `npm start`, which starts a temporary one).");

  const app = express();
  app.disable("x-powered-by");
  // TRUST_PROXY tells Express how many proxies sit in front, so req.ip is the real visitor.
  app.set("trust proxy", Number.parseInt(process.env.TRUST_PROXY || "0", 10));
  const { client, db } = openDatabase(uri, options.dbName ?? process.env.MONGODB_DB ?? "ethos");
  app.locals.db = db;
  app.locals.close = () => client.close();
  // One llm per app, so every analysis shares one Gemini queue.
  app.locals.services = {
    llm: options.llm ?? createLlm(),
    embedder: options.embedder ?? createEmbedder(),
    log: process.env.NODE_ENV !== "test",
  };
  app.locals.ready = withRetries(async () => {
    await client.connect(); // after a failed try the driver stays closed until it is told to connect again
    await prepareDatabase(db);
    await prepareKnowledgeBase(db, app.locals.services.embedder, app.locals.services.log);
  });

  app.use(securityHeaders());
  // Requests wait until the indexes and knowledge base are ready (a moment after start).
  app.use((req, res, next) => app.locals.ready.then(() => next(), next));
  app.use(cookieParser());
  // Request bodies are small, except the one route that carries an uploaded document.
  const uploadJson = express.json({ limit: inputLimits.uploadBodyLimit });
  const smallJson = express.json({ limit: inputLimits.bodyLimit });
  app.use((req, res, next) => (req.path === "/api/documents/extract" ? uploadJson : smallJson)(req, res, next));

  serveFonts(app);
  // The browser reads framework facts from the same file as the server, so they live in one place.
  app.get("/config/frameworks.js", (req, res) => res.type("text/javascript").sendFile(path.join(rootDir, "config", "frameworks.js")));
  app.get("/config/disputes.js", (req, res) => res.type("text/javascript").sendFile(path.join(rootDir, "config", "disputes.js")));
  app.get("/config/crimes.js", (req, res) => res.type("text/javascript").sendFile(path.join(rootDir, "config", "crimes.js")));
  app.get("/config/laws.js", (req, res) => res.type("text/javascript").sendFile(path.join(rootDir, "config", "laws.js")));
  // Browsers keep a copy but ask every time whether it changed (the ETag answers "not modified"),
  // so a new deploy shows at once on every device instead of after a cache hour runs out.
  app.use(express.static(path.join(rootDir, "public"), { maxAge: 0, etag: true }));

  mountApi(app, createRateLimiters());

  app.use(pagesRouter);
  app.use((req, res, next) => sendErrorPage(res, 404, req).catch(next));
  app.use(errorHandler);
  return app;
}

// Starts listening when this file is the program being run (not when imported by tests).
function isRunDirectly() {
  return process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

// How long an idle connection stays open. Node closes it after 5 seconds by default, and a host's
// proxy (Render) that reuses a connection at that moment shows the visitor "502 Bad Gateway".
const KEEP_ALIVE_MS = 120_000;

// Opens the port and returns the server once it accepts connections.
export function listen(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.on("error", reject);
    server.keepAliveTimeout = KEEP_ALIVE_MS;
    server.headersTimeout = KEEP_ALIVE_MS + 5_000; // must be longer than keepAliveTimeout
  });
}

// Starts the server: connects to MongoDB (or a temporary one in development) and listens.
// The port opens first, so a visitor who arrives while the app wakes up waits for the page
// (createApp holds requests until app.locals.ready) instead of getting an error from the host.
async function startServer() {
  const port = Number.parseInt(process.env.PORT || "3000", 10);
  const mongoUri = mongoUriFromEnv() || (await startMemoryMongo());
  const app = createApp({ mongoUri });
  const started = Date.now();
  await Promise.all([listen(app, port), app.locals.ready]);
  console.log(`EthiCheck is running at http://localhost:${port} (database ready in ${((Date.now() - started) / 1000).toFixed(1)} s)`);
}

if (isRunDirectly()) {
  startServer().catch((error) => {
    console.error(`EthiCheck could not start: ${error.message}`);
    process.exit(1);
  });
}
