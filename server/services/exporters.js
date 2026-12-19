// Turns a finished report into files: Markdown for reading and JSON with the full record.
// Framework names, links and EU dates come from config/frameworks.js, never from the model.
import { brand } from "../../config/brand.js";
import { euDatesForTier, frameworks, getFramework } from "../../config/frameworks.js";
import { AXES } from "./schemas.js";
import { residualRisk, riskLevel } from "./scoring.js";

// Escapes characters that Markdown would treat as formatting, so text appears exactly as written.
export function escapeMarkdown(value) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/[\\`*_{}[\]()<>#!|~]/g, "\\$&")
    // "-", "+" and "1." only start a list at the beginning of a line.
    .replace(/^(\s*)([-+])/, "$1\\$2")
    .replace(/^(\s*\d+)\./, "$1\\.");
}

// How the report was made, for exports: readers outside EthiCheck see only this line.
export function sourceBadge(report) {
  return report.source === "mock" ? "Basic report, written by simple rules" : "Full report, AI-assisted";
}

// "Grounded in N sources" or "No knowledge-base sources used".
export function groundingBadge(report) {
  return report.ragUsed ? `Grounded in ${report.sources.length} sources` : "No knowledge-base sources used";
}

// The EU tier as shown to users. "limited" means transparency duties.
function tierLabel(tier) {
  return { prohibited: "Prohibited", high: "High", limited: "Limited (transparency duties)", minimal: "Minimal" }[tier] ?? tier;
}

// A label for an axis id.
const axisLabel = (id) => AXES.find((a) => a.id === id)?.label ?? id;
const e = escapeMarkdown;

// Writes a web address as a Markdown autolink, or as escaped text if it is not a plain https address.
function link(url) {
  return /^https?:\/\/[^\s<>]+$/.test(String(url ?? "")) ? `<${url}>` : e(url);
}

// Writes the citations of one claim as [K12, K3], or "unsourced" if all were removed.
function citeText(item) {
  if (item.citations?.length) return ` [${item.citations.map(e).join(", ")}]`;
  return item.unsourced ? " (unsourced)" : "";
}

// The header block: title, labels, limitations sentence and ids.
function headerSection(report, row) {
  const lines = [
    `# ${e(row.title)}`,
    "",
    `> ${e(brand.limitations)}`,
    "",
    `- ${e(brand.name)} report ${e(report.reportId)}, created ${e(report.createdAt)}`,
    `- ${e(sourceBadge(report))}`,
    `- ${e(groundingBadge(report))}`,
  ];
  if (report.notice) lines.push(`- ${e(report.notice)}`);
  if (report.reusedFrom) lines.push(`- Same case as your earlier report of ${e(report.reusedFrom)}, so that result was used again.`);
  if (report.case?.fileName) lines.push(`- From the uploaded file ${e(report.case.fileName)}`);
  return lines;
}

// The board brief: overall score, highest axis, summary, top risks and top actions.
function briefSection(report, completedIds) {
  const lines = [
    "",
    "## Board brief",
    "",
    `Overall risk: ${report.overallRiskScore} of 100, ${report.overallRiskLevel}.`,
    `Highest risk area: ${e(report.highestAxis.label)}, ${report.highestAxis.score} (${report.highestAxis.level}).`,
  ];
  if (report.axes.some((a) => riskLevel(a.score) === "critical")) lines.push("At least one area is critical, even if the average looks lower.");
  lines.push("", e(report.executiveSummary));
  if (report.humanReviewRecommended) lines.push("", "Human review is recommended before anyone acts on this report.");
  lines.push("", "| Area | Score | Level |", "|---|---|---|");
  for (const a of report.axes) lines.push(`| ${e(axisLabel(a.axis))} | ${a.score} | ${riskLevel(a.score)} |`);
  lines.push("", `Projected residual risk (estimate, not a measurement): ${residualRisk(report.overallRiskScore, report.roadmap, completedIds)}`);
  return lines;
}

// The three schools of ethics.
function theoriesSection(report) {
  const lines = ["", "## Ethical theories"];
  for (const t of report.theories) {
    lines.push("", `### ${e(t.theory)}: ${e(t.verdict)}, ${t.score}`, "", `${e(t.summary)}${citeText(t)}`);
    for (const finding of t.keyFindings) lines.push(`- ${e(finding)}`);
  }
  return lines;
}

// NIST, IEEE 7000, the EU AI Act tier with its dates, then ALTAI, UNESCO and OECD.
function standardsSection(report) {
  const s = report.standards;
  const lines = ["", "## Standards", "", `### ${e(getFramework("nist-ai-rmf").name)}`, "", "Coverage: higher is better.", ""];
  for (const n of s.nist) lines.push(`- ${e(n.function)}: coverage ${n.coverage}${citeText(n)}${n.gaps.length ? `. Gaps: ${n.gaps.map(e).join("; ")}` : ""}`);
  lines.push("", `### ${e(getFramework("ieee-7000").shortName)} review areas`, "");
  for (const i of s.ieee7000) lines.push(`- ${e(i.area)}: ${e(i.status)}. ${e(i.note)}`);
  lines.push("", `### ${e(getFramework("eu-ai-act").name)}`, "", `Indicated tier: ${e(tierLabel(s.euAiAct.tier))}${citeText(s.euAiAct)}`, "", e(s.euAiAct.reasoning));
  for (const o of s.euAiAct.obligations) lines.push(`- ${e(o)}`);
  const dates = euDatesForTier(s.euAiAct.tier);
  if (dates.length) {
    lines.push("", "Dates for this tier:");
    for (const d of dates) lines.push(`- ${d.date}: ${e(d.label)} (${d.inEffect ? "in effect" : "not yet in effect"})`);
    if (s.euAiAct.tier === "high") lines.push("", "Which date applies depends on how the system is classified.");
  }
  for (const [key, id] of [["altai", "altai"], ["unesco", "unesco"], ["oecd", "oecd"]]) {
    lines.push("", `### ${e(getFramework(id).shortName)}`, "", "| Principle | Alignment | Note |", "|---|---|---|");
    for (const p of s[key]) lines.push(`| ${e(p.name)} | ${e(p.alignment)} | ${e(p.note)}${citeText(p)} |`);
  }
  return lines;
}

// The legal perspective: each law with its relevance and questions, then the authorities.
// Reports made before the legal step have no legal section, so nothing is written for them.
function legalSection(report) {
  const legal = report.legal;
  if (!legal) return [];
  const lines = ["", "## Legal perspective", "", `> ${e(legal.note)}`, ""];
  if (!legal.regionsStated) lines.push("The case does not say where the system is used, so laws for both India and the EU are listed.", "");
  for (const law of legal.laws) {
    lines.push(`### ${e(law.shortName)}: ${e(law.relevance)}`, "", `${e(law.reasoning)}${citeText(law)}`, "");
    for (const question of law.clarityQuestions) lines.push(`- To settle: ${e(question)}`);
    lines.push("", `${e(law.name)}. ${e(law.status)}${law.penalties ? ` ${e(law.penalties)}` : ""} Checked ${law.checkedOn}. ${link(law.url)}`, "");
  }
  lines.push("### Authorities to know about", "");
  if (legal.authorities.length === 0) lines.push("No listed law seems to apply, so no authority is suggested.");
  for (const a of legal.authorities) lines.push(`- ${e(a.name)} (through ${e(a.forLaws.join(", "))}): ${e(a.role)} ${link(a.url)}`);
  return lines;
}

// Risks, trade-offs and the roadmap with ticked items.
function risksAndRoadmapSection(report, completedIds) {
  const lines = ["", "## Risks", "", "| ID | Risk | Area | Likelihood | Impact |", "|---|---|---|---|---|"];
  for (const r of report.risks) lines.push(`| ${r.id} | ${e(r.title)}${citeText(r)} | ${e(axisLabel(r.axis))} | ${r.likelihood} | ${r.impact} |`);
  if (report.tradeOffs.length) {
    lines.push("", "## Trade-offs", "");
    for (const t of report.tradeOffs) lines.push(`- ${e(t.optionA)} or ${e(t.optionB)}: ${e(t.tension)} Recommendation: ${e(t.recommendation)}`);
  }
  lines.push("", "## Roadmap", "");
  const done = new Set(completedIds);
  for (const m of report.roadmap) {
    lines.push(`- [${done.has(m.id) ? "x" : " "}] ${m.priority}: ${e(m.action)} (owner: ${e(m.owner)}, effort: ${m.effort}, about ${m.estimatedReduction} points)`);
  }
  return lines;
}

// Flagged phrases, assumptions, sources and framework links.
function closingSections(report) {
  const lines = [];
  if (report.flaggedPhrases.length) {
    lines.push("", "## Flagged phrases", "");
    for (const f of report.flaggedPhrases) lines.push(`- "${e(f.text)}": ${e(f.reason)}`);
  }
  if (report.assumptions.length) {
    lines.push("", "## Assumptions", "");
    for (const a of report.assumptions) lines.push(`- ${e(a)}`);
  }
  lines.push("", "## Sources", "");
  if (report.sources.length === 0) lines.push("No knowledge-base sources used.");
  for (const s of report.sources) lines.push(`- ${s.id}: ${e(s.title)}, "${e(s.heading)}". ${link(s.url)}`);
  lines.push("", "Passages are EthiCheck summaries, not official text.", "", "## Frameworks", "");
  for (const f of frameworks) lines.push(`- ${e(f.name)}: ${e(f.status)}${/[.!?]$/.test(f.status) ? "" : "."} Checked ${f.checkedOn}. ${link(f.url)}`);
  lines.push("", `${e(brand.limitations)}`, "");
  return lines;
}

// A Dispute Check as Markdown: note, issues, routes with their official facts, laws, and what to prepare.
function disputeToMarkdown(row, report) {
  const lines = [...headerSection(report, row), "", ...(report.urgent ? [`> **${e(report.urgent)}**`, ""] : []), `> ${e(report.note)}`, "", `## ${e(report.disputeType.name)}`, "", e(report.summary), "", "## Issues", ""];
  for (const issue of report.issues) {
    lines.push(`- **${e(issue.title)}**${citeText(issue)}: ${e(issue.explanation)}`);
    if (issue.routes.length) lines.push(`  Routes: ${issue.routes.map((r) => e(r.name)).join("; ")}`);
  }
  if (report.sides) {
    lines.push("", "## Each side's case", "", "EthiCheck does not weigh these points or say which side is stronger.", "", "**Your side**", "");
    for (const point of report.sides.person) lines.push(`- ${e(point)}`);
    lines.push("", "**The other side**", "");
    for (const point of report.sides.otherSide) lines.push(`- ${e(point)}`);
  }
  if (report.decidingFacts?.length) lines.push("", "## What will matter most", "", ...report.decidingFacts.map((f) => `- ${e(f)}`));
  lines.push("", `## Official routes (checked ${e(report.checkedOn)} unless a route says otherwise)`, "");
  if (report.stateNote) lines.push(`> ${e(report.stateNote)}`, "");
  for (const route of report.routes) {
    lines.push(`### ${e(route.name)}${route.suggested ? " (suggested for this case)" : ""}`, "", e(route.what));
    for (const fact of route.facts) lines.push(`- ${e(fact)}`);
    if (route.url) lines.push(`- Official page: ${link(route.url)}${route.checkedOn ? ` (checked ${e(route.checkedOn)})` : ""}`);
    lines.push("");
  }
  if (report.laws.length) lines.push("## Laws named on the official pages", "");
  for (const law of report.laws) lines.push(`- ${e(law.name)}. ${link(law.url)}`);
  const list = (title, items) => (items.length ? ["", `## ${title}`, "", ...items.map((item) => `- ${e(item)}`)] : []);
  lines.push(...list("Facts a lawyer will ask for", report.missingFacts), ...list("Documents to gather", report.documents), ...list("Questions for a lawyer", report.questionsForLawyer));
  lines.push("", "## Sources", "");
  if (report.sources.length === 0) lines.push("No knowledge-base sources used.");
  for (const s of report.sources) lines.push(`- ${s.id}: ${e(s.title)}, "${e(s.heading)}". ${link(s.url)}`);
  lines.push("", `${e(brand.limitations)}`, "");
  return lines.join("\n");
}

// A Decision Check as Markdown: verdict and how it was computed, areas, theories, consequences, alternatives.
function decisionToMarkdown(row, report) {
  const lines = [...headerSection(report, row), "", `## Verdict: ${e(report.verdict.label)}`, "", e(report.verdict.reason), "", `> ${e(report.verdictRule)}`, "", e(report.summary), ""];
  lines.push("## Ethical risk by area", "", `Overall: ${report.overallRiskScore} of 100 (${report.level}).`, "");
  for (const area of report.areas) lines.push(`- **${e(area.label)}**: ${area.score} (${area.level}). ${e(area.rationale)}`);
  lines.push("", "## Ethical theories", "");
  for (const theory of report.theories) lines.push(`- **${e(theory.name)}** ${theory.stance} the decision${citeText(theory)}: ${e(theory.reasoning)}`);
  lines.push("", "## Predicted consequences", "");
  for (const c of report.consequences) lines.push(`- **${e(c.stakeholder)}** (${c.timeframe}, ${c.direction}, ${c.likelihood}): ${e(c.effect)}`);
  if (report.alternatives.length) {
    lines.push("", "## Alternatives", "");
    for (const a of report.alternatives) lines.push(`- **${e(a.option)}**: ${e(a.tradeOffs)}`);
  }
  if (report.questionsToConsider.length) lines.push("", "## Questions to consider", "", ...report.questionsToConsider.map((q) => `- ${e(q)}`));
  lines.push("", "## Sources", "");
  if (report.sources.length === 0) lines.push("No knowledge-base sources used.");
  for (const s of report.sources) lines.push(`- ${s.id}: ${e(s.title)}, "${e(s.heading)}". ${link(s.url)}`);
  lines.push("", `${e(brand.limitations)}`, "");
  return lines.join("\n");
}

// The whole report as Markdown.
export function reportToMarkdown(row, report, completedIds = []) {
  if (report.kind === "dispute") return disputeToMarkdown(row, report);
  if (report.kind === "decision") return decisionToMarkdown(row, report);
  return [
    ...headerSection(report, row),
    ...briefSection(report, completedIds),
    ...theoriesSection(report),
    ...standardsSection(report),
    ...legalSection(report),
    ...risksAndRoadmapSection(report, completedIds),
    ...closingSections(report),
  ].join("\n");
}

// The full record as JSON, including what the user ticked and the residual risk.
export function reportToJson(row, report, completedIds = []) {
  return JSON.stringify(
    {
      product: brand.name,
      limitations: brand.limitations,
      sourceLabel: sourceBadge(report),
      groundingLabel: groundingBadge(report),
      title: row.title,
      completedItemIds: report.kind ? undefined : completedIds,
      projectedResidualRisk: report.kind ? undefined : residualRisk(report.overallRiskScore, report.roadmap, completedIds),
      report,
    },
    null,
    2,
  );
}
