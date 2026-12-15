// Entry point. Builds the Express app (pages, static files, /api) and starts it
// when this file is run directly. Tests import createApp() instead.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { inputLimits } from "../config/limits.js";
import { openDatabase } from "./db/database.js";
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
import { countChunks } from "./db/knowledge.js";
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

// Many free hosts wipe local files on restart, which would delete every account and report.
function warnAboutStorage() {
  if (process.env.NODE_ENV === "production" && process.env.PERSISTENT_STORAGE !== "true") {
    console.warn(
      "WARNING: PERSISTENT_STORAGE is not \"true\". If this host erases local files on restart, " +
        "all accounts and reports in the SQLite file will be lost.",
    );
  }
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
  app.use("/api", apiNotFound);
}

// Loads the knowledge base on first start (when there are no passages), then embeds
// passages in the background if an embedding model and key are set.
function prepareKnowledgeBase(db, embedder, log) {
  if (countChunks(db) === 0) {
    const summary = syncKnowledgeFiles(db);
    if (log) console.log(`Knowledge base loaded: ${summary.added} passages from ${summary.files} files.`);
  }
  if (embedder.isConfigured()) {
    embedMissingPassages(db, embedder)
      .then((result) => log && result.embedded > 0 && console.log(`Embedded ${result.embedded} passages.`))
      .catch((error) => console.warn(`Embedding passages failed; keyword search will be used: ${error.message}`));
  }
}

// Creates the Express app without starting it.
// options.databasePath lets tests use a temporary database; options.llm and options.embedder
// let tests replace the Gemini services with stubs.
export function createApp(options = {}) {
  assertSafeJwtSecret();
  warnAboutStorage();

  const app = express();
  app.disable("x-powered-by");
  // TRUST_PROXY tells Express how many proxies sit in front, so req.ip is the real visitor.
  app.set("trust proxy", Number.parseInt(process.env.TRUST_PROXY || "0", 10));
  app.locals.db = openDatabase(options.databasePath ?? process.env.DATABASE_PATH ?? path.join(rootDir, "data", "ethos.sqlite"));
  // One llm per app, so every analysis shares one Gemini queue.
  app.locals.services = {
    llm: options.llm ?? createLlm(),
    embedder: options.embedder ?? createEmbedder(),
    log: process.env.NODE_ENV !== "test",
  };
  prepareKnowledgeBase(app.locals.db, app.locals.services.embedder, app.locals.services.log);

  app.use(securityHeaders());
  app.use(cookieParser());
  app.use(express.json({ limit: inputLimits.bodyLimit }));

  serveFonts(app);
  // The browser reads framework facts from the same file as the server, so they live in one place.
  app.get("/config/frameworks.js", (req, res) => res.type("text/javascript").sendFile(path.join(rootDir, "config", "frameworks.js")));
  // Browsers keep a copy but ask every time whether it changed (the ETag answers "not modified"),
  // so a new deploy shows at once on every device instead of after a cache hour runs out.
  app.use(express.static(path.join(rootDir, "public"), { maxAge: 0, etag: true }));

  mountApi(app, createRateLimiters());

  app.use(pagesRouter);
  app.use((req, res) => sendErrorPage(res, 404, req));
  app.use(errorHandler);
  return app;
}

// Starts listening when this file is the program being run (not when imported by tests).
function isRunDirectly() {
  return process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isRunDirectly()) {
  const port = Number.parseInt(process.env.PORT || "3000", 10);
  createApp().listen(port, () => {
    console.log(`Ethos is running at http://localhost:${port}`);
  });
}
