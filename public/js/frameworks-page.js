// /frameworks: the EU AI Act timeline, the six frameworks, the laws in the legal perspective, the three
// schools of ethics and the Dispute Check routes, drawn from the files in config/ so the facts live in one place.
import { frameworks, getFramework, theories } from "/config/frameworks.js";
import { authorities, laws } from "/config/laws.js";
import { CHECKED_ON, disputeTypes } from "/config/disputes.js";
import { CRIMES_CHECKED_ON, crimeCategories, crimeLaws, crimeRoutes } from "/config/crimes.js";
import { lenses } from "./data/lens.js";
import { clear, el, formatDate } from "./dom.js";

// Today's date as YYYY-MM-DD text, which compares correctly with the dates in the file.
const todayText = new Date().toISOString().slice(0, 10);

// Groups timeline entries that share a date, keeping date order.
function groupByDate(entries) {
  const groups = [];
  for (const entry of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    const last = groups.at(-1);
    if (last && last.date === entry.date) last.entries.push(entry);
    else groups.push({ date: entry.date, entries: [entry] });
  }
  return groups;
}

// Where today falls between the dates, measured in columns from the left (0 to the number of columns).
// Each date's dot sits at the start of its column, so today sits between the two dots around it, in proportion.
function todayPosition(groups) {
  const days = (text) => Date.parse(text) / 86_400_000;
  const after = groups.findIndex((group) => group.date > todayText);
  if (after === -1) return groups.length - 1;
  if (after === 0) return 0;
  const before = groups[after - 1];
  const share = (days(todayText) - days(before.date)) / (days(groups[after].date) - days(before.date));
  return after - 1 + share;
}

// Draws the EU AI Act timeline: past dates filled, dates to come hollow, and a marker for today.
function drawTimeline(root) {
  const eu = getFramework("eu-ai-act");
  const groups = groupByDate(eu.timeline);
  const list = el("ol", { class: "timeline__list" });
  root.style.setProperty("--columns", groups.length);
  for (const group of groups) {
    const past = group.date <= todayText;
    list.append(
      el(
        "li",
        { class: `timeline__item ${past ? "is-past" : "is-future"}` },
        el("span", { class: "timeline__dot", "aria-hidden": "true" }),
        el("p", { class: "timeline__date tabular" }, formatDate(group.date)),
        el("p", { class: "timeline__state" }, past ? "In effect" : "Not yet in effect"),
        el("ul", { class: "timeline__labels" }, group.entries.map((entry) => el("li", {}, entry.label))),
      ),
    );
  }
  const marker = el(
    "div",
    { class: "timeline__today", style: `--at:${todayPosition(groups).toFixed(3)}` },
    el("span", { class: "timeline__today-label" }, `Today, ${formatDate(todayText)}`),
  );
  clear(root).append(marker, list);
  document.querySelector("[data-timeline-checked]").textContent = `Dates checked ${formatDate(eu.checkedOn)}. `;
  document.querySelector("[data-timeline-checked]").append(
    el("a", { href: eu.update.url, target: "_blank", rel: "noopener" }, "Amending regulation", el("span", { class: "visually-hidden" }, " (opens in a new tab)")),
  );
  drawWhenSeen(marker);
}

// A plain summary built only from the file's own fields: kind, issuer and named parts.
function plainSummary(framework) {
  const parts = framework.id === "eu-ai-act" ? "four risk tiers" : `${framework.principles.length} named parts`;
  return `${framework.kind} from ${framework.issuer}, organised around ${parts}.`;
}

// The list heading for a framework's named parts. IEEE 7000 names are EthiCheck's own review areas.
function partsHeading(framework) {
  if (framework.id === "ieee-7000") return "EthiCheck review areas (not quoted from the standard)";
  if (framework.id === "eu-ai-act") return "Risk tiers used by EthiCheck";
  if (framework.id === "nist-ai-rmf") return "Functions";
  return "Principles";
}

// The tier names as the interface shows them.
const TIER_LABELS = { prohibited: "Prohibited", high: "High", limited: "Limited (transparency duties)", minimal: "Minimal" };

// One framework: facts, named parts, recent update and official link.
function frameworkEntry(framework) {
  const parts = framework.id === "eu-ai-act" ? framework.principles.map((p) => TIER_LABELS[p] ?? p) : framework.principles;
  const update = framework.update
    ? el(
        "div",
        { class: "notice-box" },
        el("p", { class: "notice-box__title" }, framework.update.title),
        el("p", {}, framework.update.summary),
        framework.update.commentsClose ? el("p", { class: "muted" }, `Comments close on ${formatDate(framework.update.commentsClose)}.`) : null,
        el("a", { href: framework.update.url, target: "_blank", rel: "noopener" }, "Read the update", el("span", { class: "visually-hidden" }, ` for ${framework.shortName} (opens in a new tab)`)),
      )
    : null;
  return el(
    "article",
    { class: "framework", id: framework.id, "aria-labelledby": `${framework.id}-title` },
    el(
      "div",
      { class: "framework__head" },
      el("h3", { class: "framework__title", id: `${framework.id}-title` }, framework.shortName),
      el("p", { class: "framework__name" }, framework.name),
      el("p", { class: "muted" }, plainSummary(framework)),
    ),
    el(
      "div",
      { class: "framework__body" },
      el(
        "dl",
        { class: "facts" },
        el("div", {}, el("dt", {}, "Status"), el("dd", {}, framework.status)),
        el("div", {}, el("dt", {}, "Published"), el("dd", { class: "tabular" }, formatDate(framework.published))),
        el("div", {}, el("dt", {}, "Checked"), el("dd", { class: "tabular" }, formatDate(framework.checkedOn))),
      ),
      el("h4", { class: "framework__sub" }, partsHeading(framework)),
      el("ul", { class: "framework__parts" }, parts.map((part) => el("li", {}, part))),
      update,
      el("a", { class: "text-link", href: framework.url, target: "_blank", rel: "noopener" }, `Official source: ${framework.shortName}`, el("span", { class: "visually-hidden" }, " (opens in a new tab)")),
    ),
  );
}

// One law from the legal perspective: what it covers, its status, the check date and its official link.
function lawEntry(law) {
  const involved = law.authorities.map((id) => authorities.find((a) => a.id === id)?.name).filter(Boolean);
  return el(
    "article",
    { class: "framework", id: law.id, "aria-labelledby": `${law.id}-title` },
    el(
      "div",
      { class: "framework__head" },
      el("h3", { class: "framework__title", id: `${law.id}-title` }, law.shortName),
      el("p", { class: "framework__name" }, law.name),
      el("p", { class: "muted" }, law.covers),
    ),
    el(
      "div",
      { class: "framework__body" },
      el(
        "dl",
        { class: "facts" },
        el("div", {}, el("dt", {}, "Where"), el("dd", {}, law.region === "india" ? "India" : "European Union")),
        el("div", {}, el("dt", {}, "Kind"), el("dd", {}, law.kind)),
        el("div", {}, el("dt", {}, "Status"), el("dd", {}, law.status)),
        el("div", {}, el("dt", {}, "Checked"), el("dd", { class: "tabular" }, formatDate(law.checkedOn))),
      ),
      el("h4", { class: "framework__sub" }, "Authorities involved"),
      el("ul", { class: "framework__parts" }, involved.map((name) => el("li", {}, name))),
      el("a", { class: "text-link", href: law.url, target: "_blank", rel: "noopener" }, `Official source: ${law.shortName}`, el("span", { class: "visually-hidden" }, " (opens in a new tab)")),
    ),
  );
}

// One official route: a link to its page, or plain text when it has none (such as writing to the seller).
function routeItem(route) {
  if (!route.url) return el("li", {}, route.name);
  return el("li", {}, el("a", { href: route.url, target: "_blank", rel: "noopener" }, route.name, el("span", { class: "visually-hidden" }, " (opens in a new tab)")));
}

// One kind of dispute: its official routes, the laws those pages name, and for crime every kind of crime.
function disputeEntry(type) {
  const isCrime = type.id === "crime";
  const routes = isCrime ? [...new Map([...type.routes, ...crimeRoutes].map((route) => [route.id, route])).values()] : type.routes;
  const lawsNamed = isCrime ? [...type.laws, ...crimeLaws] : type.laws;
  const kinds = crimeCategories.filter((category) => category.id !== "other").map((category) => el("li", {}, category.name));
  return el(
    "article",
    { class: "framework", id: `dispute-${type.id}`, "aria-labelledby": `dispute-${type.id}-title` },
    el(
      "div",
      { class: "framework__head" },
      el("h3", { class: "framework__title", id: `dispute-${type.id}-title` }, type.name),
      el("p", { class: "muted" }, type.description),
      el("p", { class: "muted" }, isCrime ? `Checked ${formatDate(CHECKED_ON)}; kinds of crime and their routes, ${formatDate(CRIMES_CHECKED_ON)}` : `Checked ${formatDate(CHECKED_ON)}`),
    ),
    el(
      "div",
      { class: "framework__body" },
      isCrime ? el("h4", { class: "framework__sub" }, "Kinds of crime and loss") : null,
      isCrime ? el("ul", { class: "framework__parts" }, kinds) : null,
      el("h4", { class: "framework__sub" }, "Official routes"),
      el("ul", { class: "route-list" }, routes.map(routeItem)),
      lawsNamed.length ? el("h4", { class: "framework__sub" }, "Laws named on those pages") : null,
      lawsNamed.length ? el("ul", { class: "framework__parts" }, lawsNamed.map((law) => el("li", {}, law.name))) : null,
    ),
  );
}

// The three schools of ethics, each with its question and reference links.
function drawTheories(list) {
  for (const theory of theories) {
    const lens = lenses.find((item) => item.label === theory.lens);
    list.append(
      el(
        "div",
        { class: "readings__item" },
        el("dt", {}, el("span", { class: "readings__lens" }, theory.lens), el("span", { class: "readings__school muted" }, theory.name)),
        el("dd", {}, lens?.question ?? ""),
        el("dd", { class: "readings__links" }, theory.links.map((link) => el("a", { href: link.url, target: "_blank", rel: "noopener" }, link.label, el("span", { class: "visually-hidden" }, " (opens in a new tab)")))),
      ),
    );
  }
}

// ---------- Explorer ----------

// The themes a visitor can choose. "match" is the word looked for in each published principle name.
const THEMES = [
  { label: "Transparency", match: "transparency" },
  { label: "Accountability", match: "accountability" },
  { label: "Fairness", match: "fairness" },
  { label: "Privacy", match: "privacy" },
  { label: "Safety", match: "safety" },
  { label: "Human oversight", match: "oversight" },
];

// IEEE 7000 area names are EthiCheck's own, not published, so the explorer leaves it out.
const explorerFrameworks = frameworks.filter((framework) => framework.id !== "ieee-7000");

// The names shown in the explorer: principle names, or tier names for the EU AI Act.
function publishedNames(framework) {
  return framework.id === "eu-ai-act" ? framework.principles.map((p) => TIER_LABELS[p] ?? p) : framework.principles;
}

// Draws one column per framework, with each name as a list item.
function drawExplorerGrid(grid) {
  for (const framework of explorerFrameworks) {
    grid.append(
      el(
        "section",
        { class: "explorer__column", "aria-label": framework.shortName },
        el("h3", { class: "explorer__name" }, framework.shortName),
        // The EU AI Act's entries are EthiCheck's labels for its risk tiers, not published principle
        // names, so they are shown but never matched.
        el("ul", { class: "explorer__list" }, publishedNames(framework).map((name) => el("li", { class: "explorer__item", "data-name": framework.id === "eu-ai-act" ? "" : name.toLowerCase() }, name))),
      ),
    );
  }
}

// Highlights the names that contain the theme and says in words where it appears.
function showTheme(root, theme) {
  const found = [];
  for (const column of root.querySelectorAll(".explorer__column")) {
    let hit = false;
    for (const item of column.querySelectorAll(".explorer__item")) {
      const match = item.dataset.name.includes(theme.match);
      item.classList.toggle("is-match", match);
      hit ||= match;
    }
    column.classList.toggle("has-match", hit);
    if (hit) found.push(column.getAttribute("aria-label"));
  }
  for (const button of root.querySelectorAll("[data-theme-match]")) button.setAttribute("aria-pressed", String(button.dataset.themeMatch === theme.match));
  const where = found.length ? `: ${found.join(", ")}` : "";
  root.querySelector("[data-explorer-status]").textContent = `${theme.label} appears in the principle names of ${found.length} of ${explorerFrameworks.length} frameworks${where}.`;
}

// Builds the theme buttons and the grid, and starts on the first theme.
function initExplorer(root) {
  drawExplorerGrid(root.querySelector("[data-explorer-grid]"));
  const themes = root.querySelector("[data-explorer-themes]");
  for (const theme of THEMES) {
    const button = el("button", { type: "button", class: "explorer__theme", "data-theme-match": theme.match, "aria-pressed": "false" }, theme.label);
    button.addEventListener("click", () => showTheme(root, theme));
    themes.append(button);
  }
  showTheme(root, THEMES[0]);
}

// Shows the today marker's line growing once, when the timeline is first seen.
function drawWhenSeen(node) {
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    requestAnimationFrame(() => node.classList.add("is-drawn"));
    observer.disconnect();
  }, { threshold: 0.5 });
  observer.observe(node);
}

drawTimeline(document.querySelector("[data-timeline]"));
frameworks.forEach((framework) => document.querySelector("[data-framework-list]").append(frameworkEntry(framework)));
laws.forEach((law) => document.querySelector("[data-law-list]").append(lawEntry(law)));
drawTheories(document.querySelector("[data-theory-list]"));
disputeTypes.forEach((type) => document.querySelector("[data-dispute-list]").append(disputeEntry(type)));
initExplorer(document.querySelector("[data-explorer]"));
