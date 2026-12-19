// npm run check:links: requests every link on the public site and prints its status.
// Internal links (and the #anchor they point to) are checked against a copy of the app started
// here on a temporary database. External links are requested once each. Some official sites
// refuse automated requests; those are reported as "check by hand", not as broken.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { frameworks, theories } from "../config/frameworks.js";
import { allLaws, allRoutes } from "../config/disputes.js";
import { authorities, laws } from "../config/laws.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIMEOUT_MS = 20_000;
const PARALLEL = 4;
const BLOCKED_STATUSES = new Set([401, 403, 405, 406, 429, 999]); // typical answers to bots
const BROKEN_STATUSES = new Set([404, 410]);

// The app reads these when it is imported, so set them first: no AI calls, quiet logs.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET ??= "link-check-secret-0123456789-abcdefghijklmnopqrstuvwxyz";
process.env.GEMINI_API_KEY = "";
process.env.EMBEDDING_MODEL = "";
const { createApp, startMemoryMongo } = await import("../server/index.js");
const { pages } = await import("../server/routes/pages.js");

// Starts the app on a free port with an empty temporary database. Returns its address and server.
async function startApp() {
  const app = createApp({ mongoUri: await startMemoryMongo() });
  await app.locals.ready;
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return { base: `http://localhost:${server.address().port}`, server };
}

// Every href in a page, with HTML entities in it decoded.
function hrefsIn(html) {
  return [...html.matchAll(/\shref="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
}

// Every id in a page, so "#anchor" links can be checked.
function idsIn(html) {
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

// The name of every workspace view.
function workspaceViews() {
  const html = fs.readFileSync(path.join(rootDir, "views", "app.html"), "utf8");
  return new Set([...html.matchAll(/\sdata-view="([^"]+)"/g)].map((m) => m[1]));
}

// Links that scripts draw into pages, read from the files they come from.
function scriptLinks() {
  const links = [];
  for (const f of frameworks) {
    links.push({ url: f.url, from: "config/frameworks.js" });
    if (f.update?.url) links.push({ url: f.update.url, from: "config/frameworks.js (update)" });
  }
  for (const t of theories) for (const link of t.links) links.push({ url: link.url, from: "config/frameworks.js (theories)" });
  for (const item of [...laws, ...authorities]) links.push({ url: item.url, from: "config/laws.js" });
  for (const item of [...allRoutes, ...allLaws]) if (item.url) links.push({ url: item.url, from: "config/disputes.js" });
  const knowledgeDir = path.join(rootDir, "knowledge");
  for (const file of fs.readdirSync(knowledgeDir).filter((n) => n.endsWith(".md"))) {
    const text = fs.readFileSync(path.join(knowledgeDir, file), "utf8");
    for (const m of text.matchAll(/https?:\/\/[^\s)>\]]+/g)) links.push({ url: m[0].replace(/[.,;]$/, ""), from: `knowledge/${file}` });
  }
  return links;
}

// Requests one external address. Returns { status, result } where result is ok, broken or "check by hand".
async function checkExternal(url) {
  const options = { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "Mozilla/5.0 (link check)", Accept: "text/html,*/*" } };
  try {
    let res = await fetch(url, { ...options, method: "HEAD" });
    // Some servers do not answer HEAD properly; ask again with GET before judging.
    if (res.status >= 400) res = await fetch(url, { ...options, method: "GET" });
    if (res.status < 400) return { status: res.status, result: "ok" };
    if (BROKEN_STATUSES.has(res.status)) return { status: res.status, result: "broken" };
    if (BLOCKED_STATUSES.has(res.status)) return { status: res.status, result: "check by hand" };
    return { status: res.status, result: "check by hand" };
  } catch (error) {
    return { status: error.name === "TimeoutError" ? "timeout" : "no answer", result: "check by hand" };
  }
}

// Checks an internal link: the page must answer 200 and any #anchor must exist on it.
async function checkInternal(base, href, pageIds) {
  const [pathPart, anchor] = href.split("#");
  const target = pathPart || null;
  let ids = pageIds;
  if (target) {
    const res = await fetch(new URL(target, base), { redirect: "manual" });
    if (res.status >= 400) return { status: res.status, result: "broken" };
    // /login and /app answer with a page or a redirect; both are fine for a visitor.
    if (!anchor) return { status: res.status, result: "ok" };
    const html = await res.text();
    // "/login#dispute-check" opens that workspace view after sign-in, so look for the view in app.html.
    ids = target.startsWith("/login") ? workspaceViews() : idsIn(html);
  }
  if (anchor && !ids.has(anchor)) return { status: "missing #" + anchor, result: "broken" };
  return { status: 200, result: "ok" };
}

// Runs tasks a few at a time and keeps their results in order.
async function inBatches(items, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function lane() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

// Collects every link, checks each address once, and prints the results grouped by outcome.
async function main() {
  const { base, server } = await startApp();
  const internal = [];
  const external = new Map(); // url -> list of places it appears
  const addExternal = (url, from) => external.set(url, [...(external.get(url) ?? []), from]);

  for (const page of pages.filter((p) => p.route !== "/app")) {
    const html = await (await fetch(base + page.route)).text();
    const ids = idsIn(html);
    for (const href of new Set(hrefsIn(html))) {
      if (/^https?:/.test(href)) addExternal(href, page.route);
      else if (href.startsWith("mailto:")) continue;
      else internal.push({ href, from: page.route, ids });
    }
  }
  for (const link of scriptLinks()) addExternal(link.url, link.from);

  const internalResults = await inBatches(internal, (link) => checkInternal(base, link.href, link.ids));
  const urls = [...external.keys()];
  console.log(`Checking ${internal.length} internal links and ${urls.length} external addresses...`);
  const externalResults = await inBatches(urls, checkExternal);
  server.close();

  const rows = [
    ...internal.map((link, i) => ({ url: link.href, from: link.from, ...internalResults[i] })),
    ...urls.map((url, i) => ({ url, from: external.get(url).slice(0, 2).join(", "), ...externalResults[i] })),
  ];
  for (const result of ["broken", "check by hand", "ok"]) {
    const group = rows.filter((row) => row.result === result);
    if (group.length === 0) continue;
    console.log(`\n${result.toUpperCase()} (${group.length})`);
    // Internal ok links are many and repetitive, so only external ones are listed.
    for (const row of group.filter((r) => result !== "ok" || /^https?:/.test(r.url))) console.log(`  ${String(row.status).padEnd(12)} ${row.url}   [${row.from}]`);
  }
  const broken = rows.filter((row) => row.result === "broken").length;
  const byHand = rows.filter((row) => row.result === "check by hand").length;
  console.log(`\n${broken} broken, ${byHand} to check by hand, ${rows.length - broken - byHand} ok.`);
  process.exitCode = broken > 0 ? 1 : 0;
}

await main();
// The temporary MongoDB runs as a separate program; ending here stops it too.
process.exit();
