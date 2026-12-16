// npm run screenshots: captures every public page and the main workspace views at 360, 1280
// and 1920px wide, in light and dark, into screenshots/. Uses Playwright with the installed
// Microsoft Edge (or Playwright's own Chromium if that is installed).
// It runs its own copy of the app on a temporary database, with a throwaway account and one
// mock report, so it never touches real accounts or reports.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(rootDir, "screenshots");
const WIDTHS = [360, 1280, 1920];
const THEMES = ["light", "dark"];
const WORKSPACE_VIEWS = ["new-case", "quick-check", "library", "profile", "engine", "sources"];

// No AI calls and quiet logs for the copy of the app started here.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET ??= crypto.randomBytes(48).toString("hex");
process.env.GEMINI_API_KEY = "";
process.env.EMBEDDING_MODEL = "";
const { createApp, startMemoryMongo } = await import("../server/index.js");
const { pages } = await import("../server/routes/pages.js");

// Starts the app on a free port with an empty temporary database.
async function startApp() {
  const app = createApp({ mongoUri: await startMemoryMongo() });
  await app.locals.ready;
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return { base: `http://localhost:${server.address().port}`, server };
}

// Opens Edge, or Playwright's Chromium if Edge is missing. Returns null if neither starts.
async function openBrowser() {
  for (const options of [{ channel: "msedge" }, {}]) {
    try {
      return await chromium.launch(options);
    } catch {
      // try the next one
    }
  }
  return null;
}

// Signs up a throwaway account in the temporary database and makes one mock report. Returns its id.
async function prepareAccount(context, base) {
  const password = crypto.randomBytes(18).toString("base64url");
  await context.request.post(`${base}/api/auth/register`, { data: { email: "screenshots@example.test", password, name: "Screenshot account" } });
  const start = await context.request.post(`${base}/api/analyze`, {
    data: { mode: "quick", contentType: "project-idea", text: "A retailer plans an AI model that ranks graduate job applications and rejects the lowest scores automatically. Applicants are not told, and nobody reviews the rejections." },
  });
  const { id } = await start.json();
  for (let i = 0; i < 40; i += 1) {
    const report = await (await context.request.get(`${base}/api/reports/${id}`)).json();
    if (report.status === "complete") return id;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("The sample report did not finish.");
}

// Takes one screenshot after the page has settled. Public pages are captured whole; workspace
// views only at window size, because fixed parts (bottom bar, report dialog) repeat or drift
// in a full-page capture.
async function capture(page, url, file, fullPage = true) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, file), fullPage });
}

// Captures every page and view for one width and theme.
async function captureSet(browser, base, width, theme, signedInState, reportId) {
  const options = { viewport: { width, height: width === 360 ? 780 : 1000 }, colorScheme: theme, reducedMotion: "reduce" };
  // Visitors see the public pages; a fresh context keeps the header in its signed-out form.
  const visitor = await browser.newContext(options);
  await visitor.addInitScript((value) => localStorage.setItem("ethos-theme", value), theme);
  const page = await visitor.newPage();
  for (const p of pages.filter((item) => item.route !== "/app")) {
    const name = p.route === "/" ? "home" : p.route.slice(1).replace(/\//g, "-");
    await capture(page, base + p.route, `${name}-${width}-${theme}.png`);
  }
  await capture(page, `${base}/login`, `login-${width}-${theme}.png`);
  await visitor.close();

  const member = await browser.newContext({ ...options, storageState: signedInState });
  await member.addInitScript((value) => localStorage.setItem("ethos-theme", value), theme);
  const app = await member.newPage();
  for (const view of WORKSPACE_VIEWS) await capture(app, `${base}/app#${view}`, `app-${view}-${width}-${theme}.png`, false);
  await capture(app, `${base}/app#report-${reportId}`, `app-report-${width}-${theme}.png`, false);
  await member.close();
}

// Runs everything and prints where the images went.
async function main() {
  const browser = await openBrowser();
  if (!browser) {
    console.log("NOT RUN: no browser could be started. Install Microsoft Edge, or run: npx playwright install chromium");
    process.exitCode = 1;
    return;
  }
  const { base, server } = await startApp();
  fs.mkdirSync(outDir, { recursive: true });
  try {
    const setup = await browser.newContext();
    const reportId = await prepareAccount(setup, base);
    const signedInState = await setup.storageState();
    await setup.close();
    for (const width of WIDTHS) {
      for (const theme of THEMES) {
        await captureSet(browser, base, width, theme, signedInState, reportId);
        console.log(`Captured ${width}px ${theme}`);
      }
    }
    console.log(`Done: ${fs.readdirSync(outDir).filter((f) => f.endsWith(".png")).length} images in ${outDir}`);
  } finally {
    await browser.close();
    server.close();
  }
}

await main();
// The temporary MongoDB runs as a separate program; ending here stops it too.
process.exit();
