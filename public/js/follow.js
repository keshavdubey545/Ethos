// "Follow one case" on the Platform page: the home page's hiring case moves through the engine in four steps.
// Each step becomes active once when it scrolls into view; then its picture fills in.
// The layout (pinned on wide screens, a plain sequence on phones) is done in CSS.
import { followActions, followAxes, followPassages } from "./data/follow.js";
import { lenses, lensText } from "./data/lens.js";
import { el, levelBadge, levelOf } from "./dom.js";

// The overall score, worked out as in the real report: the rounded average of the five axes.
const overall = Math.round(followAxes.reduce((sum, axis) => sum + axis.score, 0) / followAxes.length);

// Splits the case text into plain text and marked phrases (every phrase any lens notes).
function caseText() {
  const phrases = [...new Set(lenses.flatMap((lens) => lens.notes.map((note) => note.phrase)))];
  const parts = [];
  let rest = lensText;
  while (rest) {
    const hits = phrases.map((phrase) => ({ phrase, at: rest.indexOf(phrase) })).filter((hit) => hit.at >= 0);
    if (hits.length === 0) break;
    const first = hits.reduce((a, b) => (b.at < a.at ? b : a));
    parts.push(rest.slice(0, first.at), el("mark", { class: "follow-mark" }, first.phrase));
    rest = rest.slice(first.at + first.phrase.length);
  }
  parts.push(rest);
  return el("p", { class: "follow-case human-text" }, parts);
}

// Step 2: the three passages found for the case, each with its match score.
function passageList() {
  return el(
    "ol",
    { class: "follow-passages" },
    followPassages.map((passage) =>
      el(
        "li",
        { class: "follow-passages__item" },
        el("p", { class: "follow-passages__label" }, passage.label),
        el("p", { class: "muted" }, `Section: ${passage.heading}`),
        el("p", { class: "follow-passages__score tabular" }, `Match ${passage.score.toFixed(2)}`),
      ),
    ),
  );
}

// Step 3: the five risk scores as bars that grow when the step becomes active.
function scoreBars() {
  const rows = followAxes.map((axis, index) => {
    const bar = el("span", { class: `follow-bar__fill follow-bar__fill--${levelOf(axis.score)}` });
    // The fill length is data, so it is set through element.style (the CSP blocks style attributes).
    bar.style.setProperty("--value", axis.score / 100);
    bar.style.setProperty("--delay", `${index * 90}ms`);
    return el(
      "li",
      { class: "follow-bar" },
      el("span", { class: "follow-bar__label" }, axis.label),
      el("span", { class: "follow-bar__track", "aria-hidden": "true" }, bar),
      levelBadge(levelOf(axis.score), axis.score),
    );
  });
  return el(
    "div",
    {},
    el("p", { class: "follow-overall" }, el("span", { class: "follow-overall__value tabular" }, String(overall)), " overall ", levelBadge(levelOf(overall))),
    el("ul", { class: "follow-bars" }, rows),
  );
}

// Step 4: the roadmap. Ticking an action lowers the projected residual risk at once.
function roadmap() {
  const done = new Set();
  const value = el("span", { class: "follow-residual__value tabular" });
  const level = el("span", {});
  const update = () => {
    const removed = followActions.filter((a) => done.has(a.id)).reduce((sum, a) => sum + a.reduction, 0);
    const residual = Math.max(0, Math.round(overall - removed));
    value.textContent = String(residual);
    level.replaceChildren(levelBadge(levelOf(residual)));
  };
  const items = followActions.map((item) => {
    const box = el("input", { type: "checkbox", id: `follow-${item.id}` });
    box.addEventListener("change", () => {
      if (box.checked) done.add(item.id);
      else done.delete(item.id);
      update();
    });
    return el(
      "li",
      { class: "follow-actions__item" },
      box,
      el("label", { for: `follow-${item.id}` }, el("span", { class: "priority-chip" }, item.priority), ` ${item.action} `, el("span", { class: "muted nowrap" }, `About ${item.reduction} points`)),
    );
  });
  update();
  return el(
    "div",
    {},
    el(
      "div",
      { class: "follow-residual", role: "status", "aria-live": "polite" },
      el("p", { class: "follow-residual__label" }, "Projected residual risk (estimate, not a measurement)"),
      el("p", { class: "follow-residual__numbers" }, value, el("span", { class: "muted" }, ` from ${overall}`), level),
    ),
    el("ul", { class: "follow-actions" }, items),
  );
}

// Marks a step active the first time most of it is on screen. Without IntersectionObserver
// or with reduced motion, every step starts active, which is the final state.
function watchSteps(steps) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("IntersectionObserver" in window)) return steps.forEach((step) => step.classList.add("is-active"));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-active");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.35 },
  );
  steps.forEach((step) => observer.observe(step));
}

// Fills each picture and starts watching the steps.
function initFollow(root) {
  const builders = { case: caseText, passages: passageList, scores: scoreBars, roadmap };
  for (const slot of root.querySelectorAll("[data-follow-visual]")) slot.replaceChildren(builders[slot.dataset.followVisual]());
  watchSteps([...root.querySelectorAll(".follow__step")]);
}

const root = document.querySelector("[data-follow]");
if (root) initFollow(root);
