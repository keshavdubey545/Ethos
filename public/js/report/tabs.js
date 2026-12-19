// The content of each report tab, built with DOM calls only (no innerHTML).
// Framework names, links, dates and check dates come from config/frameworks.js.
import { euDatesForTier, getFramework, theories } from "/config/frameworks.js";
import { capitalise, clear, el, formatDate, levelBadge, levelOf } from "../dom.js";
import { AXIS_LABELS, axisBars, coverageBars, riskBadge, riskGauge, riskMap, riskRadar } from "./charts.js";

const TIER_LABELS = { prohibited: "Prohibited", high: "High", limited: "Limited (transparency duties)", minimal: "Minimal" };
const PRIORITY_WORDS = { P0: "Do first", P1: "Next", P2: "Later" };
const STATUS_WORDS = { met: "Met", partial: "Partial", gap: "Gap", "not stated": "Not stated", aligned: "Aligned" };

// A section with a heading inside a tab.
function section(title, ...children) {
  return el("section", { class: "report-section" }, el("h3", { class: "report-section__title" }, title), ...children);
}

// ---------- Citations ----------

// Shows a claim's citations as small disclosures that open to the source passage,
// or says the claim is unsourced when its citations were removed.
export function citations(item, report) {
  const ids = item?.citations ?? [];
  if (ids.length === 0) return item?.unsourced ? el("p", { class: "unsourced" }, "Unsourced: the citation given did not match a retrieved passage, so it was removed.") : null;
  const list = el("div", { class: "cites" });
  for (const id of ids) {
    const source = report.sources.find((s) => s.id === id);
    if (!source) continue;
    list.append(
      el(
        "details",
        { class: "cite" },
        el("summary", { class: "cite__summary" }, `Source ${id}`),
        el(
          "div",
          { class: "cite__body" },
          el("p", { class: "cite__title" }, source.title),
          el("p", { class: "cite__heading muted" }, `Section: ${source.heading}`),
          el("p", { class: "cite__excerpt" }, source.excerpt),
          source.url ? el("a", { href: source.url, target: "_blank", rel: "noopener" }, "Official source", el("span", { class: "visually-hidden" }, " (opens in a new tab)")) : null,
        ),
      ),
    );
  }
  return list;
}

// A framework's official link and the date EthiCheck last checked its facts.
function frameworkFooter(id) {
  const f = getFramework(id);
  return el(
    "p",
    { class: "framework-foot muted" },
    `${f.status}${f.status.endsWith(".") ? "" : "."} Checked ${formatDate(f.checkedOn)}. `,
    el("a", { href: f.url, target: "_blank", rel: "noopener" }, `Official source: ${f.shortName}`, el("span", { class: "visually-hidden" }, " (opens in a new tab)")),
  );
}

// A framework's recent change, shown as a short notice.
function updateNotice(id) {
  const f = getFramework(id);
  if (!f.update) return null;
  return el("div", { class: "update-notice" }, el("p", { class: "update-notice__title" }, f.update.title), el("p", {}, f.update.summary));
}

// ---------- Flagged phrases ----------

// Finds the findings whose words mention a flagged phrase.
function findingsMentioning(phrase, report) {
  const needle = phrase.text.toLowerCase();
  return report.risks.filter((r) => `${r.title} ${r.description}`.toLowerCase().includes(needle));
}

// The original text with each flagged phrase as a button that jumps to its note, and the notes,
// each with a link back to the text. Links work in both directions.
function originalText(report, inputText, idPrefix) {
  const paragraph = el("p", { class: "original__text human-text" });
  let cursor = 0;
  report.flaggedPhrases.forEach((phrase, i) => {
    if (phrase.start < cursor) return; // overlapping phrase: the note still lists it
    paragraph.append(inputText.slice(cursor, phrase.start));
    paragraph.append(
      el(
        "mark",
        { class: "flag" },
        el("a", { class: "flag__link", href: `#${idPrefix}-note-${i}`, id: `${idPrefix}-text-${i}`, onclick: jumpTo(`${idPrefix}-note-${i}`) }, inputText.slice(phrase.start, phrase.end), el("span", { class: "visually-hidden" }, ` (flagged, note ${i + 1})`)),
      ),
    );
    cursor = phrase.end;
  });
  paragraph.append(inputText.slice(cursor));
  const notes = el("ol", { class: "flag-notes" });
  report.flaggedPhrases.forEach((phrase, i) => {
    const related = findingsMentioning(phrase, report);
    notes.append(
      el(
        "li",
        { id: `${idPrefix}-note-${i}`, tabindex: "-1", class: "flag-notes__item" },
        el("q", { class: "human-text" }, phrase.text),
        " ",
        phrase.reason,
        related.length ? el("span", { class: "muted" }, ` Related: ${related.map((r) => `${r.id} ${r.title}`).join("; ")}.`) : null,
        " ",
        el("a", { href: `#${idPrefix}-text-${i}`, class: "flag-notes__back", onclick: jumpTo(`${idPrefix}-text-${i}`) }, "Show in the text"),
      ),
    );
  });
  return el(
    "div",
    { class: "original" },
    paragraph,
    report.flaggedPhrases.length ? el("div", {}, el("h4", { class: "original__notes-title" }, "Flagged phrases"), notes) : el("p", { class: "muted" }, "No phrases were flagged."),
  );
}

// Moves focus to an element inside the dialog without changing the address hash.
function jumpTo(id) {
  return (event) => {
    event.preventDefault();
    const target = document.getElementById(id);
    target?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    target?.focus({ preventScroll: true });
  };
}

// ---------- Board brief ----------

// The risks in order of likelihood x impact, worst first.
export function rankedRisks(report) {
  return [...report.risks].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact);
}

// The actions in priority order.
export function rankedActions(report) {
  return [...report.roadmap].sort((a, b) => a.priority.localeCompare(b.priority));
}

// One screen a general manager can act on, then the charts, the original text and the assumptions.
export function briefTab(report, inputText) {
  const highest = report.highestAxis;
  const anyCritical = report.axes.some((a) => levelOf(a.score) === "critical");
  const top = el(
    "div",
    { class: "brief" },
    el(
      "div",
      { class: "brief__score" },
      riskGauge(report.overallRiskScore),
      el(
        "div",
        { class: "brief__highest" },
        el("p", { class: "brief__label" }, "Highest single risk area"),
        el("p", { class: "brief__axis" }, highest.label),
        levelBadge(highest.level, highest.score),
        anyCritical ? el("p", { class: "brief__warning" }, "At least one area is critical. The overall average can hide it.") : null,
      ),
    ),
    el(
      "div",
      { class: "brief__text" },
      el("p", { class: "brief__summary" }, report.executiveSummary),
      el("h3", { class: "brief__list-title" }, "Top risks"),
      el(
        "ol",
        { class: "brief__list" },
        rankedRisks(report)
          .slice(0, 3)
          .map((r) => el("li", {}, riskBadge(r), " ", el("strong", {}, r.title), el("span", { class: "muted" }, ` ${AXIS_LABELS[r.axis]}`))),
      ),
      el("h3", { class: "brief__list-title" }, "Top actions"),
      el(
        "ol",
        { class: "brief__list" },
        rankedActions(report)
          .slice(0, 3)
          .map((m) => el("li", {}, el("span", { class: `priority priority--${m.priority}` }, m.priority), " ", m.action, el("span", { class: "muted" }, ` Owner: ${m.owner}`))),
      ),
      legalBriefLine(report),
      el(
        "p",
        { class: `review-notice${report.humanReviewRecommended ? " review-notice--strong" : ""}` },
        report.humanReviewRecommended
          ? "Human review recommended. Confidence is low or a risk is critical, so a qualified person should check this before anyone acts on it."
          : "Have a qualified person review this report before anyone acts on it.",
      ),
    ),
  );
  return el(
    "div",
    {},
    top,
    section(
      "Risk by area",
      el(
        "div",
        { class: "brief__charts" },
        riskRadar(report.axes),
        axisBars(report.axes, {
          onExplain: (a) =>
            el("details", { class: "explain" }, el("summary", {}, "Why this score?"), el("p", {}, a.explanation), el("p", { class: "muted" }, `Confidence ${Math.round(a.confidence * 100)}%`), citations(a, report)),
        }),
      ),
    ),
    section("Original text", originalText(report, inputText, "brief")),
    section("Assumptions", report.assumptions.length ? el("ul", { class: "plain-list" }, report.assumptions.map((a) => el("li", {}, a))) : el("p", { class: "muted" }, "None recorded.")),
  );
}

// ---------- Theories ----------

// Three panels: verdict, score, summary, findings, points for and against, and the evidence.
export function theoriesTab(report) {
  const panels = report.theories.map((t) => {
    const meta = theories.find((x) => x.id === t.theory);
    return el(
      "article",
      { class: "theory panel" },
      el("p", { class: "theory__lens muted" }, meta?.lens ?? ""),
      el("h3", { class: "theory__name" }, meta?.name ?? t.theory),
      el("div", { class: "theory__verdict" }, el("span", { class: `verdict verdict--${t.verdict}` }, capitalise(t.verdict)), levelBadge(levelOf(t.score), t.score)),
      el("p", {}, t.summary),
      el("h4", { class: "theory__sub" }, "Key findings"),
      el("ul", { class: "plain-list" }, t.keyFindings.map((f) => el("li", {}, f))),
      el(
        "details",
        { class: "explain" },
        el("summary", {}, "Why this score?"),
        el("h4", { class: "theory__sub" }, "Points for"),
        el("ul", { class: "plain-list" }, (t.details?.pointsFor ?? []).map((p) => el("li", {}, p))),
        el("h4", { class: "theory__sub" }, "Points against"),
        el("ul", { class: "plain-list" }, (t.details?.pointsAgainst ?? []).map((p) => el("li", {}, p))),
        el("p", { class: "muted" }, `Confidence ${Math.round(t.confidence * 100)}%`),
        citations(t, report),
      ),
      meta ? el("p", { class: "theory__refs" }, meta.links.map((link) => el("a", { href: link.url, target: "_blank", rel: "noopener" }, link.label, el("span", { class: "visually-hidden" }, " (opens in a new tab)")))) : null,
    );
  });
  return el("div", { class: "theories" }, panels);
}

// ---------- Standards ----------

// A table of principles with alignment and note.
function principleTable(caption, rows, report) {
  return el(
    "div",
    { class: "table-wrap" },
    el(
      "table",
      { class: "data-table" },
      el("caption", { class: "visually-hidden" }, caption),
      el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Principle"), el("th", { scope: "col" }, "Alignment"), el("th", { scope: "col" }, "Note"))),
      el(
        "tbody",
        {},
        rows.map((p) =>
          el("tr", {}, el("th", { scope: "row" }, p.name), el("td", {}, el("span", { class: `status-word status-word--${p.alignment.replace(" ", "-")}` }, STATUS_WORDS[p.alignment] ?? p.alignment)), el("td", {}, p.note, citations(p, report))),
        ),
      ),
    ),
  );
}

// The EU AI Act tier, its reasoning, obligations and the dates that matter for it.
function euSection(eu, report) {
  const dates = euDatesForTier(eu.tier);
  const dateList = dates.length
    ? el(
        "ul",
        { class: "eu-dates" },
        dates.map((d) =>
          el("li", { class: d.inEffect ? "eu-dates__item is-past" : "eu-dates__item" }, el("span", { class: "eu-dates__date tabular" }, formatDate(d.date)), el("span", { class: "eu-dates__state" }, d.inEffect ? "In effect" : "Not yet in effect"), el("span", {}, d.label)),
        ),
      )
    : el("p", { class: "muted" }, "No application dates are listed for this tier.");
  return section(
    getFramework("eu-ai-act").name,
    updateNotice("eu-ai-act"),
    el("p", { class: "eu-tier" }, "Indicated tier: ", el("strong", {}, TIER_LABELS[eu.tier] ?? eu.tier), el("span", { class: "muted" }, ` (confidence ${Math.round(eu.confidence * 100)}%)`)),
    el("p", {}, eu.reasoning),
    citations(eu, report),
    eu.obligations.length ? el("div", {}, el("h4", { class: "theory__sub" }, "Main obligations"), el("ul", { class: "plain-list" }, eu.obligations.map((o) => el("li", {}, o)))) : null,
    el("h4", { class: "theory__sub" }, "Dates for this tier"),
    dateList,
    eu.tier === "high" ? el("p", { class: "muted" }, "Which date applies depends on how the system is classified: a stand-alone use listed in Annex III, or AI in a regulated product.") : null,
    el("p", { class: "muted" }, "This is an indication for legal review, not a legal conclusion."),
    frameworkFooter("eu-ai-act"),
  );
}

// NIST bars and gaps, IEEE 7000 checklist, EU AI Act, then ALTAI, UNESCO and OECD.
export function standardsTab(report) {
  const s = report.standards;
  return el(
    "div",
    {},
    section(
      getFramework("nist-ai-rmf").name,
      updateNotice("nist-ai-rmf"),
      el("p", { class: "muted" }, "Coverage shows how well the case shows each function in place. Higher is better, unlike every risk score."),
      coverageBars(s.nist),
      el("ul", { class: "plain-list gaps" }, s.nist.flatMap((n) => n.gaps.map((g) => el("li", {}, el("strong", {}, `${n.function}: `), g)))),
      s.nist.map((n) => citations(n, report)),
      frameworkFooter("nist-ai-rmf"),
    ),
    section(
      `${getFramework("ieee-7000").shortName} review areas`,
      el("p", { class: "muted" }, "EthiCheck review areas based on IEEE's public description of the standard. Not quoted from the standard."),
      el(
        "ul",
        { class: "checklist" },
        s.ieee7000.map((i) => el("li", { class: `checklist__item checklist__item--${i.status.replace(" ", "-")}` }, el("span", { class: "checklist__status" }, STATUS_WORDS[i.status]), el("span", { class: "checklist__area" }, i.area), el("span", { class: "checklist__note muted" }, i.note))),
      ),
      frameworkFooter("ieee-7000"),
    ),
    euSection(s.euAiAct, report),
    section(getFramework("altai").name, principleTable("ALTAI requirements", s.altai, report), frameworkFooter("altai")),
    section(getFramework("unesco").name, principleTable("UNESCO principles", s.unesco, report), frameworkFooter("unesco")),
    section(getFramework("oecd").name, principleTable("OECD principles", s.oecd, report), frameworkFooter("oecd")),
  );
}

// ---------- Legal perspective ----------

const REGION_NAMES = { india: "India", eu: "the EU" };

// One line for the Board brief: which laws seem to apply. Reports made before the legal step have none.
function legalBriefLine(report) {
  if (!report.legal) return null;
  const likely = report.legal.laws.filter((law) => law.relevance === "likely applies").map((law) => law.shortName);
  const maybe = report.legal.laws.filter((law) => law.relevance === "may apply").map((law) => law.shortName);
  const parts = [];
  if (likely.length) parts.push(`likely applies: ${likely.join(", ")}`);
  if (maybe.length) parts.push(`may apply: ${maybe.join(", ")}`);
  return el("p", { class: "brief__legal" }, el("strong", {}, "Legal perspective. "), parts.length ? `${capitalise(parts.join("; "))}.` : "No listed law seems to apply.", " See the Legal tab.");
}

// The relevance word as a small label. These are not risk levels, so they use no risk colours.
function relevanceLabel(relevance) {
  return el("span", { class: `relevance relevance--${relevance.replaceAll(" ", "-")}` }, capitalise(relevance));
}

// One law: relevance, reasoning, questions to settle, and the checked facts from config/laws.js.
function lawPanel(law, report) {
  return el(
    "article",
    { class: "law panel" },
    el("div", { class: "law__head" }, el("h3", { class: "law__name" }, law.shortName), relevanceLabel(law.relevance)),
    el("p", { class: "law__full muted" }, `${law.name}. ${law.kind}.`),
    el("p", {}, law.reasoning),
    citations(law, report),
    law.clarityQuestions.length ? el("div", {}, el("h4", { class: "theory__sub" }, "Questions to settle"), el("ul", { class: "plain-list" }, law.clarityQuestions.map((q) => el("li", {}, q)))) : null,
    el(
      "details",
      { class: "explain" },
      el("summary", {}, "Status and official source"),
      el("p", {}, law.status),
      law.penalties ? el("p", {}, law.penalties) : null,
      el(
        "p",
        { class: "framework-foot muted" },
        `Checked ${formatDate(law.checkedOn)}. `,
        el("a", { href: law.url, target: "_blank", rel: "noopener" }, `Official source: ${law.shortName}`, el("span", { class: "visually-hidden" }, " (opens in a new tab)")),
      ),
    ),
  );
}

// The authorities that the laws judged likely or possibly applicable involve.
function authorityList(authorities) {
  if (authorities.length === 0) return el("p", { class: "muted" }, "No listed law seems to apply, so no authority is suggested.");
  return el(
    "ul",
    { class: "authorities" },
    authorities.map((a) =>
      el(
        "li",
        { class: "authority" },
        el("p", { class: "authority__name" }, a.name),
        el("p", {}, a.role),
        el("p", { class: "muted" }, `Involved through: ${a.forLaws.join(", ")}. `, el("a", { href: a.url, target: "_blank", rel: "noopener" }, a.urlLabel, el("span", { class: "visually-hidden" }, " (opens in a new tab)"))),
      ),
    ),
  );
}

// The Legal tab: laws for the case's regions, then the authorities to know about.
export function legalTab(report) {
  const legal = report.legal;
  if (!legal) {
    return el("p", { class: "muted" }, "This report was made before EthiCheck added the legal perspective. Duplicate the case and run it again to get one.");
  }
  const regionText = legal.regionsStated
    ? `Laws for ${legal.regions.map((r) => REGION_NAMES[r]).join(" and ")}, where the case says the system is used.`
    : "The case does not say where the system is used, so EthiCheck shows laws for both India and the EU.";
  return el(
    "div",
    {},
    el("p", { class: "review-notice" }, legal.note),
    el("p", { class: "legal-regions muted" }, regionText),
    section("Laws", el("div", { class: "laws" }, legal.laws.map((law) => lawPanel(law, report)))),
    section("Authorities to know about", authorityList(legal.authorities)),
  );
}

// ---------- Risks and trade-offs ----------

// The 5x5 map, the details of the selected risk, the risk table and the trade-offs.
export function risksTab(report) {
  const detail = el("div", { class: "risk-detail panel", tabindex: "-1", "aria-live": "polite" }, el("p", { class: "muted" }, "Select a marker to read a risk."));
  const showRisk = (risk) => {
    // el() skips empty parts; replaceChildren() would print "null", so build through el().
    clear(detail).append(el("div", {},
      el("h4", { class: "risk-detail__title" }, `${risk.id}: ${risk.title}`),
      el("div", { class: "risk-detail__meta" }, riskBadge(risk), el("span", { class: "muted" }, ` Likelihood ${risk.likelihood} of 5, impact ${risk.impact} of 5. ${AXIS_LABELS[risk.axis]}.`)),
      el("p", {}, risk.description),
      risk.affected.length ? el("p", { class: "muted" }, `Affected: ${risk.affected.join(", ")}`) : null,
      citations(risk, report),
    ));
    detail.focus();
  };
  const table = el(
    "div",
    { class: "table-wrap" },
    el(
      "table",
      { class: "data-table" },
      el("caption", { class: "visually-hidden" }, "Risks"),
      el("thead", {}, el("tr", {}, ["ID", "Risk", "Area", "Likelihood", "Impact", "Level"].map((h) => el("th", { scope: "col" }, h)))),
      el(
        "tbody",
        {},
        report.risks.map((r) =>
          el("tr", {}, el("td", { class: "tabular" }, r.id), el("th", { scope: "row" }, r.title), el("td", {}, AXIS_LABELS[r.axis]), el("td", { class: "num tabular" }, String(r.likelihood)), el("td", { class: "num tabular" }, String(r.impact)), el("td", {}, riskBadge(r))),
        ),
      ),
    ),
  );
  const tradeOffs = report.tradeOffs.length
    ? el(
        "div",
        { class: "table-wrap" },
        el(
          "table",
          { class: "data-table" },
          el("caption", { class: "visually-hidden" }, "Trade-offs"),
          el("thead", {}, el("tr", {}, ["Option A", "Option B", "The tension", "Recommendation"].map((h) => el("th", { scope: "col" }, h)))),
          el("tbody", {}, report.tradeOffs.map((t) => el("tr", {}, el("td", {}, t.optionA), el("td", {}, t.optionB), el("td", {}, t.tension), el("td", {}, t.recommendation)))),
        ),
      )
    : el("p", { class: "muted" }, "No trade-offs were identified.");
  return el(
    "div",
    {},
    section("Likelihood and impact", el("div", { class: "risks-layout" }, riskMap(report.risks, showRisk), detail)),
    section("All risks", table),
    section("Trade-offs", tradeOffs),
  );
}

// ---------- Roadmap ----------

// P0, P1 and P2 actions with checkboxes. Ticking one lowers the projected residual risk at once.
// onToggle(ids) saves the new list on the server.
export function roadmapTab(report, completedIds, onToggle) {
  const done = new Set(completedIds);
  const residualValue = el("span", { class: "residual__value tabular" });
  const residualLevel = el("span", {});
  const update = () => {
    const removed = report.roadmap.filter((m) => done.has(m.id)).reduce((sum, m) => sum + m.estimatedReduction, 0);
    const value = Math.max(0, Math.round(report.overallRiskScore - removed));
    residualValue.textContent = String(value);
    residualLevel.replaceChildren(levelBadge(levelOf(value)));
    return value;
  };
  const residual = el(
    "div",
    { class: "residual", role: "status", "aria-live": "polite" },
    el("p", { class: "residual__label" }, "Projected residual risk (estimate, not a measurement)"),
    el("p", { class: "residual__numbers" }, residualValue, el("span", { class: "muted" }, ` from ${report.overallRiskScore}`), residualLevel),
  );
  const groups = ["P0", "P1", "P2"].map((priority) => {
    const items = report.roadmap.filter((m) => m.priority === priority);
    if (items.length === 0) return null;
    return el(
      "section",
      { class: "roadmap-group" },
      el("h3", { class: "roadmap-group__title" }, el("span", { class: `priority priority--${priority}` }, priority), ` ${PRIORITY_WORDS[priority]}`),
      el(
        "ul",
        { class: "roadmap" },
        items.map((m) => {
          const box = el("input", { type: "checkbox", id: `action-${m.id}`, ".checked": done.has(m.id) });
          box.addEventListener("change", () => {
            if (box.checked) done.add(m.id);
            else done.delete(m.id);
            update();
            onToggle([...done], () => {
              // Saving failed: undo the tick.
              box.checked = !box.checked;
              if (box.checked) done.add(m.id);
              else done.delete(m.id);
              update();
            });
          });
          const risks = m.riskIds.map((id) => report.risks.find((r) => r.id === id)).filter(Boolean);
          return el(
            "li",
            { class: "roadmap__item" },
            box,
            el(
              "label",
              { for: `action-${m.id}`, class: "roadmap__text" },
              el("span", { class: "roadmap__action" }, m.action),
              el("span", { class: "roadmap__meta muted" }, `Owner: ${m.owner} · Effort: ${m.effort} · About ${m.estimatedReduction} points${risks.length ? ` · Lowers ${risks.map((r) => r.id).join(", ")}` : ""}`),
            ),
          );
        }),
      ),
    );
  });
  update();
  return el("div", {}, residual, groups, el("p", { class: "muted roadmap__foot" }, "Reductions are estimates. Together they can remove at most 80% of the overall score, because no plan removes all risk."));
}

