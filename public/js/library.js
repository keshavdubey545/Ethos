// The Case Library: search, filters, 20 newest with Load more, and Open, Duplicate and Delete.
import { apiRequest } from "./api.js";
import { announce, capitalise, clear, el, formatDate, levelBadge, levelOf, levelShape, skeleton, sourceDot } from "./dom.js";
import { loadCaseIntoBuilder } from "./caseBuilder.js";
import { loadDecisionCheck } from "./decisionCheck.js";
import { loadDisputeCheck } from "./disputeCheck.js";
import { loadQuickCheck } from "./quickCheck.js";

const PAGE_SIZE = 20;
const view = () => document.querySelector('[data-view="library"]');
const part = (name) => view().querySelector(`[data-library-${name}]`);

let offset = 0;
let total = 0;
let searchTimer = null;
let loading = false;

// Reads the search box and filters as query parameters.
function filterParams() {
  const form = part("filters");
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  for (const name of ["q", "domain", "level"]) {
    const value = form.elements[name].value.trim();
    if (value) params.set(name, value);
  }
  return params;
}

// Says whether any search or filter is in use.
function filtersInUse() {
  const form = part("filters");
  return ["q", "domain", "level"].some((name) => form.elements[name].value.trim() !== "");
}

const VERDICT_LABELS = { ethical: "Ethical", questionable: "Questionable", unethical: "Unethical" };

// The line under the title of an entry: domain, date and type.
function entryMeta(report) {
  if (report.mode === "dispute") return [formatDate(report.createdAt), "Dispute Check"].join(" · ");
  if (report.mode === "decision") return [formatDate(report.createdAt), "Decision Check"].join(" · ");
  const bits = [report.domain ? capitalise(report.domain) : "No domain", formatDate(report.createdAt)];
  bits.push(report.mode === "quick" ? "Text Check" : "AI Model Check");
  return bits.join(" · ");
}

// The score area of an entry: level badge for finished reports, or the status.
function entryStatus(report) {
  if (report.status === "complete" && report.mode === "dispute") return el("span", { class: "status status--dispute" }, "Issues and routes");
  if (report.status === "complete" && report.mode === "decision") return el("span", { class: "status status--dispute" }, `Verdict: ${VERDICT_LABELS[report.verdict] ?? "not recorded"}`);
  if (report.status === "complete" && report.level) return levelBadge(report.level, report.overallScore);
  if (report.status === "failed") return el("span", { class: "status status--failed" }, "Failed");
  return el("span", { class: "status" }, "Analysing");
}

// Builds the Open, Duplicate and Delete actions for one entry.
function entryActions(report, item) {
  const actions = el("div", { class: "entry__actions" });
  if (report.status === "complete") actions.append(el("a", { class: "button button--secondary button--small", href: `#report-${report.id}`, "aria-label": `Open ${report.title}` }, "Open"));
  else if (report.status !== "failed") actions.append(el("a", { class: "button button--secondary button--small", href: `#progress-${report.id}`, "aria-label": `Follow progress of ${report.title}` }, "Follow"));
  actions.append(
    el("button", { type: "button", class: "button button--secondary button--small", "aria-label": `Duplicate ${report.title}`, onclick: () => duplicate(report.id) }, "Duplicate"),
    el("button", { type: "button", class: "button button--secondary button--small", "aria-label": `Delete ${report.title}`, onclick: () => askDelete(report, item) }, "Delete"),
  );
  return actions;
}

// Builds one library entry.
function entry(report) {
  const item = el("li", { class: "entry", "data-report-id": report.id });
  item.append(
    el(
      "div",
      { class: "entry__main" },
      el("h2", { class: "entry__title" }, report.title),
      el("p", { class: "entry__meta muted" }, entryMeta(report)),
      report.tags?.length ? el("ul", { class: "entry__tags", "aria-label": "Tags" }, report.tags.map((tag) => el("li", {}, tag))) : null,
    ),
    el("div", { class: "entry__score" }, entryStatus(report), sourceDot(report.source)),
    entryActions(report, item),
  );
  return item;
}

// Replaces an entry's actions with an inline "are you sure?" question.
function askDelete(report, item) {
  const actions = item.querySelector(".entry__actions");
  const keep = el("button", { type: "button", class: "button button--secondary button--small" }, "Keep it");
  const confirm = el("button", { type: "button", class: "button button--danger button--small" }, "Delete report");
  const question = el("div", { class: "entry__confirm", role: "group", "aria-label": "Confirm delete" }, el("p", {}, "Delete this report? This cannot be undone."), confirm, keep);
  actions.replaceWith(question);
  keep.addEventListener("click", () => {
    const restored = entryActions(report, item);
    question.replaceWith(restored);
    restored.lastElementChild.focus(); // the Delete button

  });
  confirm.addEventListener("click", () => deleteReport(report, item));
  confirm.focus();
}

// Deletes a report and removes it from the list.
async function deleteReport(report, item) {
  const { ok, status, data } = await apiRequest("DELETE", `/reports/${encodeURIComponent(report.id)}`);
  if (status === 401) return location.assign("/login");
  if (!ok) return showError(data.message ?? "The report could not be deleted.");
  const next = item.nextElementSibling ?? item.previousElementSibling;
  item.remove();
  total -= 1;
  offset = Math.max(0, offset - 1);
  updateCount();
  announce(`Deleted ${report.title}.`);
  loadPortfolio();
  if (next) next.querySelector("a, button")?.focus();
  else part("filters").elements.q.focus();
  if (total === 0) showEmpty();
}

// Opens a copy of a report's case in AI Model Check or Text Check.
async function duplicate(id) {
  const { ok, status, data } = await apiRequest("GET", `/reports/${encodeURIComponent(id)}`);
  if (status === 401) return location.assign("/login");
  if (!ok || !data.case) return showError("This case could not be copied.");
  if (data.case.mode === "quick") {
    location.hash = "#quick-check";
    loadQuickCheck(data.case);
  } else if (data.case.mode === "dispute") {
    location.hash = "#dispute-check";
    loadDisputeCheck(data.case);
  } else if (data.case.mode === "decision") {
    location.hash = "#decision-check";
    loadDecisionCheck(data.case);
  } else {
    location.hash = "#new-case";
    loadCaseIntoBuilder({ ...data.case, title: `${data.case.title} (copy)`.slice(0, 120) });
  }
  announce("Case copied. Edit it and analyse again.");
}

// Shows an error above the list.
function showError(message) {
  const box = part("error");
  box.textContent = message;
  box.hidden = false;
}

// Updates the "Showing x of y" line.
function updateCount() {
  const shown = part("list").children.length;
  part("count").textContent = total > 0 ? `Showing ${shown} of ${total} ${total === 1 ? "report" : "reports"}` : "";
  part("more").hidden = shown >= total;
}

// Shows the right empty message: none at all, or none matching the filters.
function showEmpty() {
  part("empty").hidden = filtersInUse();
  part("nomatch").hidden = !filtersInUse();
}

// Loads a page of reports. reset starts again from the newest.
async function load(reset) {
  if (loading) return;
  loading = true;
  if (reset) offset = 0;
  part("error").hidden = true;
  const list = part("list");
  list.setAttribute("aria-busy", "true");
  if (reset) {
    part("count").textContent = "Loading reports...";
    // Placeholders only when the list is empty, so a filter change does not flash the old list away.
    if (list.children.length === 0) list.append(...[1, 2, 3].map(() => el("li", { class: "library__skeleton", "data-skeleton": "" }, skeleton(["55%", "35%"]))));
  }
  const { ok, status, data } = await apiRequest("GET", `/reports?${filterParams()}`);
  loading = false;
  list.removeAttribute("aria-busy");
  list.querySelectorAll("[data-skeleton]").forEach((item) => item.remove());
  if (status === 401) return location.assign("/login");
  if (!ok) {
    part("count").textContent = "";
    return showError(data.message ?? "Your reports could not be loaded. Try again.");
  }
  if (reset) clear(list);
  part("empty").hidden = true;
  part("nomatch").hidden = true;
  total = data.total;
  for (const report of data.reports) list.append(entry(report));
  offset += data.reports.length;
  updateCount();
  if (total === 0) showEmpty();
}

// ---------- Portfolio strip ----------

const LEVELS = ["low", "moderate", "high", "critical"];

// Shows the level filter for one level and reloads the list. Used by the portfolio buttons.
function filterByLevel(level) {
  const select = part("filters").elements.level;
  select.value = level;
  load(true);
  announce(`Showing ${level} reports.`);
}

// Fills the strip above the library: finished reports by level, and the weakest area.
// Hidden until there is at least one finished report.
async function loadPortfolio() {
  const strip = part("portfolio");
  const { ok, data } = await apiRequest("GET", "/reports/summary");
  if (!ok || data.total === 0) {
    strip.hidden = true;
    return;
  }
  const levels = clear(strip.querySelector("[data-portfolio-levels]"));
  for (const level of LEVELS) {
    const count = data.byLevel[level];
    const button = el(
      "button",
      { type: "button", class: `portfolio__level level--${level}`, "aria-label": `${count} ${level} ${count === 1 ? "report" : "reports"}. Show them.` },
      levelShape(level),
      el("span", { class: "portfolio__count tabular" }, String(count)),
      el("span", { class: "portfolio__word" }, capitalise(level)),
    );
    button.addEventListener("click", () => filterByLevel(level));
    levels.append(el("li", {}, button));
  }
  const weakest = data.weakestArea;
  strip.querySelector("[data-portfolio-weakest]").replaceChildren(
    `Weakest area across your ${data.total} finished ${data.total === 1 ? "report" : "reports"}: `,
    el("strong", {}, weakest.label),
    ", average ",
    levelBadge(levelOf(weakest.average), weakest.average),
  );
  strip.hidden = false;
}

// Connects the filters and Load more once.
export function initLibrary() {
  const form = part("filters");
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load(true), 250);
  });
  part("more").addEventListener("click", async () => {
    const firstNew = part("list").children.length;
    await load(false);
    part("list").children[firstNew]?.querySelector("a, button")?.focus();
  });
}

// Runs when the view is shown: always fetch fresh, since reports finish in the background.
export function showLibrary() {
  load(true);
  loadPortfolio();
}
