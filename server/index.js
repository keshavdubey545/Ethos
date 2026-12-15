// Entry point. Builds the Express app (pages, static files, /api) and starts it
// when this file is run directly. Tests import createApp() instead.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { inputLimits } from "../config/limits.js";
import { pagesRouter, sendErrorPage } from "./routes/pages.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandler.js";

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

// Creates the Express app without starting it.
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // TRUST_PROXY tells Express how many proxies sit in front, so req.ip is the real visitor.
  app.set("trust proxy", Number.parseInt(process.env.TRUST_PROXY || "0", 10));

  app.use(securityHeaders());
  app.use(cookieParser());
  app.use(express.json({ limit: inputLimits.bodyLimit }));

  serveFonts(app);
  app.use(express.static(path.join(rootDir, "public"), { maxAge: "1h" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api", apiNotFound);

  app.use(pagesRouter);
  app.use((req, res) => sendErrorPage(res, 404));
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
