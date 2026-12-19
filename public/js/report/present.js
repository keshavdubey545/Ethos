// Presentation mode: the report one idea per screen, in large type, for a projector.
// Opens as a layer inside the report dialog. Arrow keys, Page Up and Page Down, Home and End
// move between screens; Esc or the Close button returns to the report.
import { AXIS_LABELS, riskBadge } from "./charts.js";
import { rankedActions, rankedRisks } from "./tabs.js";
import { el, levelBadge, levelOf, sourceDot } from "../dom.js";

const LIMITATIONS = "AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.";
const TIER_LABELS = { prohibited: "Prohibited", high: "High", limited: "Limited (transparency duties)", minimal: "Minimal" };

// One screen: a short label above, then the content.
function slide(label, ...content) {
  return el("section", { class: "present__slide", "aria-roledescription": "slide", "aria-label": label }, el("p", { class: "present__label" }, label), ...content);
}

// Builds every screen from the report, in the order a presenter would talk through it.
function buildSlides(data) {
  const report = data.report;
  const highest = report.highestAxis;
  const eu = report.standards?.euAiAct;
  return [
    slide("Report", el("h2", { class: "present__title" }, data.title), el("div", { class: "present__badges" }, sourceDot(report.source)), report.notice ? el("p", { class: "present__small" }, report.notice) : null, el("p", { class: "present__small" }, LIMITATIONS)),
    slide(
      "Overall risk",
      el("p", { class: "present__score tabular" }, String(report.overallRiskScore)),
      levelBadge(levelOf(report.overallRiskScore)),
      el("p", { class: "present__text" }, `Highest single area: ${highest.label}, `, levelBadge(highest.level, highest.score)),
    ),
    slide("In three sentences", el("p", { class: "present__text present__text--long" }, report.executiveSummary)),
    slide(
      "Top risks",
      el(
        "ol",
        { class: "present__list" },
        rankedRisks(report)
          .slice(0, 3)
          .map((risk) => el("li", {}, el("span", { class: "present__item" }, risk.title), el("span", { class: "present__meta" }, riskBadge(risk), ` ${AXIS_LABELS[risk.axis]}`))),
      ),
    ),
    slide(
      "Risk by area",
      el(
        "ul",
        { class: "present__areas" },
        report.axes.map((axis) => el("li", {}, el("span", {}, AXIS_LABELS[axis.axis]), levelBadge(levelOf(axis.score), axis.score))),
      ),
    ),
    eu
      ? slide(
          "EU AI Act",
          el("p", { class: "present__text" }, "Indicated tier: ", el("strong", {}, TIER_LABELS[eu.tier] ?? eu.tier)),
          el("p", { class: "present__small" }, "An indication for legal review, not a legal conclusion."),
        )
      : null,
    report.legal
      ? slide(
          "Legal perspective",
          el(
            "ul",
            { class: "present__areas" },
            report.legal.laws.map((law) => el("li", {}, el("span", {}, law.shortName), el("span", { class: `relevance relevance--${law.relevance.replaceAll(" ", "-")}` }, law.relevance))),
          ),
          el("p", { class: "present__small" }, report.legal.note),
        )
      : null,
    slide(
      "Top actions",
      el(
        "ol",
        { class: "present__list" },
        rankedActions(report)
          .slice(0, 3)
          .map((action) => el("li", {}, el("span", { class: "present__item" }, el("span", { class: `priority priority--${action.priority}` }, action.priority), ` ${action.action}`), el("span", { class: "present__meta" }, `Owner: ${action.owner}`))),
      ),
    ),
    slide(
      "Before anyone acts",
      el(
        "p",
        { class: "present__text" },
        report.humanReviewRecommended ? "Human review recommended: confidence is low or a risk is critical." : "A qualified person should review this report before anyone acts on it.",
      ),
      el("p", { class: "present__small" }, LIMITATIONS),
    ),
  ].filter(Boolean);
}

// Opens presentation mode inside the report dialog. onClose runs after it closes.
export function openPresentation(dialog, data, onClose) {
  const slides = buildSlides(data);
  let index = 0;
  const counter = el("p", { class: "present__counter tabular", "aria-live": "polite" });
  const previous = el("button", { type: "button", class: "button button--secondary" }, "Previous");
  const next = el("button", { type: "button", class: "button button--primary" }, "Next");
  const close = el("button", { type: "button", class: "button button--secondary" }, "Close presentation");
  const layer = el(
    "div",
    { class: "present", role: "region", "aria-label": "Presentation", tabindex: "-1" },
    el("div", { class: "present__stage" }, slides),
    el("div", { class: "present__controls" }, previous, counter, next, close),
  );

  // Shows one screen and hides the rest.
  const show = (to) => {
    index = Math.max(0, Math.min(slides.length - 1, to));
    slides.forEach((s, i) => (s.hidden = i !== index));
    counter.textContent = `${index + 1} of ${slides.length}: ${slides[index].getAttribute("aria-label")}`;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  };

  // Removes the layer and gives control back to the report.
  const finish = () => {
    layer.remove();
    dialog.removeEventListener("keydown", onKey, true);
    onClose();
  };

  // Keys for the whole dialog while presenting. Captured first so the report's own keys do not run.
  const onKey = (event) => {
    const moves = { ArrowRight: index + 1, ArrowDown: index + 1, PageDown: index + 1, " ": index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, PageUp: index - 1, Home: 0, End: slides.length - 1 };
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return finish();
    }
    // Space on a focused button should press it, not move the slide.
    if (event.key === " " && event.target.closest("button")) return;
    if (!(event.key in moves)) return;
    event.preventDefault();
    show(moves[event.key]);
  };

  previous.addEventListener("click", () => show(index - 1));
  next.addEventListener("click", () => show(index + 1));
  close.addEventListener("click", finish);
  dialog.addEventListener("keydown", onKey, true);
  dialog.append(layer);
  show(0);
  layer.focus();
}
