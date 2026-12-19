// The tabs of a Dispute Check report: Overview, Official routes and Prepare.
// Routes, facts and laws come from config/disputes.js on the server; the model wrote only
// the summary, the issues and the lists of facts, documents and questions.
import { el, formatDate } from "../dom.js";
import { citations } from "./tabs.js";

// A section with a heading inside a tab.
function section(title, ...children) {
  return el("section", { class: "report-section" }, el("h3", { class: "report-section__title" }, title), ...children);
}

// A plain bulleted list, or nothing when it is empty.
function list(items) {
  return items.length ? el("ul", { class: "plain-list" }, items.map((item) => el("li", {}, item))) : el("p", { class: "muted" }, "None listed.");
}

// A link that opens an official page in a new tab.
function officialLink(url, label) {
  return el("a", { href: url, target: "_blank", rel: "noopener" }, label, el("span", { class: "visually-hidden" }, " (opens in a new tab)"));
}

// One issue: title, explanation, the routes that fit it, and its citations.
function issuePanel(issue, report) {
  return el(
    "article",
    { class: "issue panel" },
    el("h4", { class: "issue__title" }, issue.title),
    el("p", {}, issue.explanation),
    issue.routes.length ? el("p", { class: "issue__routes muted" }, `Routes that fit: ${issue.routes.map((r) => r.name).join("; ")}.`) : null,
    citations(issue, report),
  );
}

// Each side's case: the fair points for each side, side by side, never weighed.
function sidesSection(report) {
  if (!report.sides) return null; // reports made before this section existed
  const column = (title, points) => el("div", { class: "side panel" }, el("h4", { class: "issue__title" }, title), list(points));
  return section(
    "Each side's case",
    el("p", { class: "muted" }, "The strongest fair points each side could make. EthiCheck does not weigh them or say which side is stronger."),
    el("div", { class: "sides" }, column("Your side", report.sides.person), column("The other side", report.sides.otherSide)),
  );
}

// Overview: the note, the kind of dispute, the summary, the issues and the facts still missing.
export function disputeOverviewTab(report) {
  return el(
    "div",
    {},
    report.urgent ? el("p", { class: "review-notice review-notice--strong" }, report.urgent) : null,
    el("p", { class: "review-notice" }, report.note),
    el("p", { class: "legal-regions muted" }, `${report.disputeType.name}, India.${report.case?.outcome ? ` Outcome wanted: ${report.case.outcome}` : ""}`),
    section("Summary", el("p", { class: "human-text" }, report.summary)),
    section("Issues", el("div", { class: "issues" }, report.issues.map((issue) => issuePanel(issue, report)))),
    sidesSection(report),
    report.decidingFacts ? section("What will matter most", list(report.decidingFacts)) : null,
    section("Facts a lawyer will ask for", list(report.missingFacts)),
    section("Original text", el("p", { class: "human-text original-text" }, report.case?.description ?? "")),
  );
}

// One official route: what it is, the checked facts, and its official page.
function routePanel(route, step) {
  return el(
    "article",
    { class: "route panel" },
    el(
      "div",
      { class: "law__head" },
      el("h4", { class: "law__name" }, `${step}. ${route.name}`),
      route.suggested ? el("span", { class: "relevance relevance--likely-applies" }, "Suggested for this case") : null,
    ),
    el("p", {}, route.what),
    route.facts.length ? el("ul", { class: "plain-list" }, route.facts.map((fact) => el("li", {}, fact))) : null,
    route.url ? el("p", { class: "framework-foot muted" }, "Official page: ", officialLink(route.url, route.urlLabel), route.checkedOn ? `. Checked ${formatDate(route.checkedOn)}.` : "") : null,
  );
}

// Official routes: every route for this kind of dispute, in the usual order, then the laws.
export function disputeRoutesTab(report) {
  return el(
    "div",
    {},
    el("p", { class: "muted" }, `The usual order is from first to last; free legal aid can help at any stage. Facts were checked on official Government of India pages on ${formatDate(report.checkedOn)}, unless a route shows another date. Rules change, so confirm them on the official page before you act.`),
    report.stateNote ? el("p", { class: "review-notice" }, report.stateNote) : null,
    el("div", { class: "laws" }, report.routes.map((route, i) => routePanel(route, i + 1))),
    report.laws.length
      ? section(
          "Laws named on the official pages",
          el("ul", { class: "plain-list" }, report.laws.map((law) => el("li", {}, `${law.name}. `, officialLink(law.url, law.urlLabel)))),
        )
      : null,
  );
}

// Prepare: documents to gather and questions for a lawyer.
export function disputePrepareTab(report) {
  return el(
    "div",
    {},
    section("Documents to gather", list(report.documents)),
    section("Questions for a lawyer", list(report.questionsForLawyer)),
    el("p", { class: "muted" }, "Keep copies of everything you send and receive, with dates."),
  );
}
