// The tabs of a Decision Check report: Verdict, Consequences, Theories and Alternatives.
// The scores and the verdict were computed by EthiCheck (server/services/scoring.js); the model wrote
// the predictions, the theory views, the area rationales and the alternatives.
import { el, levelBadge } from "../dom.js";
import { citations } from "./tabs.js";

const STANCE_WORDS = { supports: "Supports the decision", mixed: "Mixed", opposes: "Opposes the decision" };

// A section with a heading inside a tab.
function section(title, ...children) {
  return el("section", { class: "report-section" }, el("h3", { class: "report-section__title" }, title), ...children);
}

// A plain bulleted list, or a note when it is empty.
function list(items) {
  return items.length ? el("ul", { class: "plain-list" }, items.map((item) => el("li", {}, item))) : el("p", { class: "muted" }, "None listed.");
}

// One area of ethical risk: its name, level and score, and the reason.
function areaRow(area) {
  return el("li", { class: "area" }, el("div", { class: "law__head" }, el("h4", { class: "issue__title" }, area.label), levelBadge(area.level, area.score)), el("p", {}, area.rationale));
}

// Verdict: the computed verdict and why, the rule, the summary, and the risk in each area.
export function decisionVerdictTab(report) {
  return el(
    "div",
    {},
    el(
      "div",
      { class: "verdict panel" },
      el("p", { class: "verdict__label" }, "Verdict"),
      el("p", { class: "verdict__word" }, report.verdict.label),
      el("p", {}, report.verdict.reason),
      el("p", { class: "muted" }, report.verdictRule),
    ),
    section("Summary", el("p", { class: "human-text" }, report.summary)),
    section(
      "Ethical risk by area",
      el("p", {}, "Overall ethical risk: ", levelBadge(report.level, report.overallRiskScore), ` Highest area: ${report.highestArea.label}.`),
      el("ul", { class: "areas" }, report.areas.map(areaRow)),
    ),
    section("The decision as described", el("p", { class: "human-text original-text" }, report.case?.description ?? "")),
  );
}

// Consequences: each predicted effect, grouped by short and long term.
export function decisionConsequencesTab(report) {
  const group = (timeframe) => report.consequences.filter((c) => c.timeframe === timeframe);
  const card = (c) =>
    el(
      "article",
      { class: "issue panel" },
      el("h4", { class: "issue__title" }, c.stakeholder),
      el("p", {}, c.effect),
      el("p", { class: "muted" }, `${c.direction === "benefit" ? "Benefit" : c.direction === "harm" ? "Harm" : "Mixed"}, ${c.likelihood}.`),
    );
  return el(
    "div",
    {},
    el("p", { class: "muted" }, "Predicted by the AI from the description. Predictions can be wrong; check them against what you know."),
    section("Short term", el("div", { class: "issues" }, group("short term").map(card))),
    section("Long term", el("div", { class: "issues" }, group("long term").map(card))),
  );
}

// Theories: each ethical theory's stance on the decision, with its reasoning and sources.
export function decisionTheoriesTab(report) {
  return el(
    "div",
    { class: "issues" },
    report.theories.map((theory) =>
      el(
        "article",
        { class: "issue panel" },
        el("div", { class: "law__head" }, el("h4", { class: "issue__title" }, `${theory.name} (${theory.lens.toLowerCase()})`), el("span", { class: "relevance relevance--likely-applies" }, STANCE_WORDS[theory.stance])),
        el("p", {}, theory.reasoning),
        citations(theory, report),
      ),
    ),
  );
}

// Alternatives: other options with their trade-offs, and questions to answer first.
export function decisionAlternativesTab(report) {
  return el(
    "div",
    {},
    section(
      "Other options",
      report.alternatives.length
        ? el("div", { class: "issues" }, report.alternatives.map((a) => el("article", { class: "issue panel" }, el("h4", { class: "issue__title" }, a.option), el("p", {}, a.tradeOffs))))
        : el("p", { class: "muted" }, "None listed."),
    ),
    section("Questions to answer before acting", list(report.questionsToConsider)),
  );
}
