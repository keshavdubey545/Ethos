// Serves the HTML pages. Each page template in views/ includes shared partials
// ({{> header}}) and values ({{title}}, {{brand.name}}) that are filled in here,
// on the server, so the navigation never flashes in late.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { brand } from "../../config/brand.js";
import { EMERGENCY_NOTE, disputeTypes } from "../../config/disputes.js";
import { VERDICT_RULE } from "../services/scoring.js";
import { crimeCategories } from "../../config/crimes.js";
import { engineSettings, inputLimits, ragSettings } from "../../config/limits.js";
import { readSessionUser } from "../middleware/requireAuth.js";
import { asyncRoute } from "../middleware/asyncRoute.js";

const viewsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../views");

// Every public page: its address, template, title and description.
export const pages = [
  { route: "/", view: "index", title: `${brand.name}: check an AI system, a text, a dispute or a decision`, description: "Check an AI system, a piece of text, a dispute in India or a decision made by people, and get a clear report you can check." },
  { route: "/platform", view: "platform", title: `Platform | ${brand.name}`, description: "How AI Model Check, Text Check, Dispute Check and Decision Check work, and what a human still decides." },
  { route: "/solutions", view: "solutions", title: `Solutions | ${brand.name}`, description: "Examples for AI systems, texts, disputes in India and decisions made by people." },
  { route: "/frameworks", view: "frameworks", title: `Frameworks | ${brand.name}`, description: "The frameworks, laws, schools of ethics and official Indian routes behind each EthiCheck check." },
  { route: "/trust", view: "trust", title: `Trust | ${brand.name}`, description: "How EthiCheck handles your information, its security controls and its known limits." },
  { route: "/about", view: "about", title: `About | ${brand.name}`, description: "Why EthiCheck exists, its principles and its method." },
  { route: "/about/technology", view: "about-technology", title: `How the engine works | ${brand.name}`, description: "How EthiCheck looks things up before it answers, and shows you where it looked." },
  { route: "/about/sources", view: "about-sources", title: `Knowledge and sources | ${brand.name}`, description: "Every document in the EthiCheck knowledge base, with its version and official link." },
  { route: "/contact", view: "contact", title: `Contact | ${brand.name}`, description: "Ask about a pilot of EthiCheck." },
  { route: "/legal/privacy", view: "legal-privacy", title: `Privacy | ${brand.name}`, description: "Draft privacy notice for EthiCheck." },
  { route: "/legal/terms", view: "legal-terms", title: `Terms | ${brand.name}`, description: "Draft terms of use for EthiCheck." },
  { route: "/login", view: "login", title: `Sign in | ${brand.name}`, description: "Sign in to EthiCheck or create an account." },
  { route: "/app", view: "app", title: `Workspace | ${brand.name}`, description: "The EthiCheck workspace." },
];

const errorPages = {
  404: { view: "404", title: `Page not found | ${brand.name}`, description: "This page does not exist." },
  500: { view: "500", title: `Something went wrong | ${brand.name}`, description: "An error occurred." },
};

// Templates are read once and kept in memory in production; in development they are re-read so edits show at once.
const cache = new Map();

// Reads a template file from views/.
function readView(name) {
  const useCache = process.env.NODE_ENV === "production";
  if (useCache && cache.has(name)) return cache.get(name);
  const text = fs.readFileSync(path.join(viewsDir, `${name}.html`), "utf8");
  if (useCache) cache.set(name, text);
  return text;
}

// Escapes text so it is safe to place inside HTML.
export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// The <option> list for "What kind of crime or loss is it?", built from config/crimes.js.
function crimeOptions() {
  return crimeCategories.map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("\n");
}

// Replaces every {{> partial}} with its file ({{> crime-options}} is built from config instead). Partials may include other partials,
// so this repeats, stopping after a few rounds in case two partials include each other.
function expandPartials(html) {
  const pattern = /\{\{>\s*([\w-]+)\s*\}\}/g;
  let result = html;
  for (let round = 0; round < 5 && result.includes("{{>"); round++) {
    result = result.replace(pattern, (match, partial) => (partial === "crime-options" ? crimeOptions() : readView(`partials/${partial}`)));
  }
  return result;
}

const GEMINI_TERMS_UNPAID = "https://aistudio.google.com/docs/terms#data-use-unpaid";
const GEMINI_TERMS_PAID = "https://aistudio.google.com/docs/terms#data-use-paid";

// The data-use notice, which depends on whether the Gemini key is on a paid account (GEMINI_PAID_TIER).
function geminiNotice() {
  if (engineSettings.geminiPaidTier) {
    return "Case text is sent to Google's Gemini API on a paid account. Google's terms say it does not use text sent to paid services to improve its products, and keeps it for a limited time to detect misuse.";
  }
  return "Case text is sent to Google's Gemini API on free quota. Google's terms say text sent this way may be used to improve its products and may be read by human reviewers. Do not enter company, confidential or personal information.";
}

// The name of one consumer route in config/disputes.js, for the Dispute Check example on the home page.
function consumerRouteName(routeId) {
  return disputeTypes.find((type) => type.id === "consumer").routes.find((route) => route.id === routeId).name;
}

// Fills a template: first the partials, then the {{values}}. Unknown values become empty.
export function renderPage(viewName, values) {
  const withPartials = expandPartials(readView(viewName));
  const allValues = {
    "brand.name": brand.name,
    "brand.tagline": brand.tagline,
    "brand.contactEmail": brand.contactEmail,
    "brand.legalEntity": brand.legalEntity,
    "brand.limitations": brand.limitations,
    "brand.privacyNote": brand.privacyNote,
    year: String(new Date().getFullYear()),
    // RAG settings shown in "How the engine works", read from config/limits.js.
    "rag.maxPassageWords": String(ragSettings.maxPassageWords),
    "rag.overlapWords": String(ragSettings.overlapWords),
    "rag.topK": String(ragSettings.topK),
    "rag.vectorThreshold": String(ragSettings.vectorThreshold),
    "rag.keywordThreshold": String(ragSettings.keywordThreshold),
    // The data-use notice on /trust and beside every submit button. Worded from the Gemini API
    // Additional Terms of Service (effective 23 March 2026), read on 15 December 2026.
    "gemini.notice": geminiNotice(),
    // The emergency line on the Dispute Check form, from config/disputes.js.
    "disputes.emergency": EMERGENCY_NOTE,
    // The Decision Check verdict rule, shown on /frameworks exactly as it is on a report.
    "decision.rule": VERDICT_RULE,
    "disputes.helplineName": consumerRouteName("consumer-nch"),
    "disputes.commissionName": consumerRouteName("consumer-commission"),
    "gemini.termsUrl": engineSettings.geminiPaidTier ? GEMINI_TERMS_PAID : GEMINI_TERMS_UNPAID,
    // Form limits for the workspace scripts, as JSON in a data attribute (escaped like any value).
    limitsJson: JSON.stringify(inputLimits),
    "limits.freeTextMax": String(inputLimits.freeTextMax),
    ...values,
  };
  return withPartials.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key) => escapeHtml(allValues[key] ?? ""));
}

// Header values. Visitors see a "Sign in" link and a "Start an assessment" button; signed-in
// users see only an "Open workspace" button. Worked out on the server so the right one shows from the first paint.
function sessionValues(user) {
  return user
    ? { sessionLinkHidden: "hidden", ctaHref: "/app", ctaLabel: "Open workspace", userEmail: user.email }
    : { sessionLinkHidden: "", ctaHref: "/login?mode=signup", ctaLabel: "Start an assessment", userEmail: "" };
}

// Sends the styled 404 or 500 page.
export async function sendErrorPage(res, status, req) {
  const page = errorPages[status] ?? errorPages[500];
  let user = null;
  try {
    user = req ? await readSessionUser(req) : null;
  } catch {
    // The 500 page must still render even if the database is the thing that failed.
  }
  const values = { title: page.title, description: page.description, path: "", ...sessionValues(user) };
  res.status(status).type("html").send(renderPage(page.view, values));
}

export const pagesRouter = express.Router();

// Where a page sends people instead of showing itself, or null to show it.
// Signed-in visitors skip the sign-in page; signed-out visitors cannot open the workspace.
function redirectFor(route, user) {
  // No "#" here, so the browser keeps the check chosen on the home page.
  if (route === "/login" && user) return "/app";
  if (route === "/app" && !user) return "/login";
  return null;
}

// One GET route per page in the list above.
for (const page of pages) {
  pagesRouter.get(page.route, asyncRoute(async (req, res) => {
    const user = await readSessionUser(req);
    const redirect = redirectFor(page.route, user);
    if (redirect) return res.redirect(303, redirect);
    const heading = page.title.split(" | ")[0];
    const values = { title: page.title, heading, description: page.description, path: page.route, ...sessionValues(user) };
    res.type("html").send(renderPage(page.view, values));
  }));
}
