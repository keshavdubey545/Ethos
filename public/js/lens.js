// The home-page Lens. A circle moves over a paragraph; inside it the text shows citron on
// ultramarine, and phrases that matter to the chosen school of ethics are underlined with a note.
//
// How it works: the paragraph is drawn twice. The plain copy sits underneath. The second copy
// sits inside a round "glass" that is moved with transform. The copy inside is moved the opposite
// way by the same amount, so its words stay lined up with the words underneath. Only transforms
// change, which keeps the motion smooth.
import { lenses, lensText } from "./data/lens.js";
import { clear, el } from "./dom.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Splits the text into plain parts and phrase parts for one lens, in reading order.
function textParts(lens) {
  const found = lens.notes
    .map((item, index) => ({ ...item, index, start: lensText.indexOf(item.phrase) }))
    .filter((item) => item.start >= 0)
    .sort((a, b) => a.start - b.start);
  const parts = [];
  let cursor = 0;
  for (const item of found) {
    if (item.start < cursor) continue; // overlapping phrases are skipped
    parts.push({ text: lensText.slice(cursor, item.start) });
    parts.push({ text: item.phrase, index: item.index });
    cursor = item.start + item.phrase.length;
  }
  parts.push({ text: lensText.slice(cursor) });
  return parts;
}

// Fills the plain copy (phrases can take keyboard focus) and the copy inside the glass.
function drawText(base, inverted, lens) {
  clear(base);
  clear(inverted);
  for (const part of textParts(lens)) {
    if (part.index === undefined) {
      base.append(part.text);
      inverted.append(part.text);
      continue;
    }
    base.append(el("mark", { class: "lens-phrase", tabindex: "0", "data-index": part.index }, part.text));
    inverted.append(el("span", { class: "lens-phrase", "data-index": part.index }, part.text));
  }
}

// Builds the "All notes for this lens" list: the text equivalent of the whole interaction.
function drawList(list, lens) {
  clear(list).append(...lens.notes.map((item) => el("li", {}, el("q", { class: "human-text" }, item.phrase), " ", item.note)));
}

// A smooth start and end for the lens's travel.
function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

// Sets up one Lens stage.
function initLens(stage) {
  const reader = stage.querySelector("[data-lens-reader]");
  const base = stage.querySelector("[data-lens-base]");
  const glass = stage.querySelector("[data-lens-glass]");
  const inner = stage.querySelector("[data-lens-inner]");
  const inverted = inner.querySelector("p");
  const noteBox = stage.querySelector("[data-lens-note]");
  const list = stage.querySelector("[data-lens-list]");
  const buttons = lenses.map((lens) => el("button", { type: "button", class: "lens-switch__option", "data-lens-id": lens.id, "aria-pressed": "false" }, lens.label));
  stage.querySelector("[data-lens-switch]").append(...buttons);
  const state = { lens: lenses[0], x: 0, y: 0, radius: 80, frame: 0, active: null };

  // Places the glass with its centre at (x, y), measured from the reader's top left corner.
  function place(x, y) {
    state.x = x;
    state.y = y;
    const left = x - state.radius;
    const top = y - state.radius;
    glass.style.transform = `translate(${left}px, ${top}px)`;
    inner.style.transform = `translate(${-left}px, ${-top}px)`;
    showNoteUnderLens();
  }

  // Moves the glass to (x, y) over a duration, frame by frame. Stops any earlier move.
  function travel(x, y, duration) {
    cancelAnimationFrame(state.frame);
    if (duration <= 0 || reducedMotion()) return place(x, y);
    const from = { x: state.x, y: state.y };
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const k = easeInOut(t);
      place(from.x + (x - from.x) * k, from.y + (y - from.y) * k);
      if (t < 1) state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  }

  // The centre of a phrase in the plain copy, measured from the reader. Uses its first line.
  function phraseCentre(mark) {
    const box = reader.getBoundingClientRect();
    const rect = mark.getClientRects()[0] ?? mark.getBoundingClientRect();
    return { x: rect.left - box.left + Math.min(rect.width, state.radius * 1.4) / 2, y: rect.top - box.top + rect.height / 2 };
  }

  // Finds the phrase the lens centre is over (any line of it), or null.
  function phraseUnderLens() {
    const box = reader.getBoundingClientRect();
    const reach = state.radius * 0.55;
    for (const mark of base.querySelectorAll(".lens-phrase")) {
      for (const rect of mark.getClientRects()) {
        const nearestX = Math.max(rect.left - box.left, Math.min(state.x, rect.right - box.left));
        const nearestY = Math.max(rect.top - box.top, Math.min(state.y, rect.bottom - box.top));
        if (Math.hypot(state.x - nearestX, state.y - nearestY) <= reach) return mark;
      }
    }
    return null;
  }

  // Shows the note of the phrase under the lens in the margin, or the lens's question.
  function showNoteUnderLens() {
    const mark = phraseUnderLens();
    const index = mark ? Number(mark.dataset.index) : null;
    if (index === state.active) return;
    state.active = index;
    const item = index === null ? null : state.lens.notes[index];
    noteBox.classList.toggle("has-note", Boolean(item));
    clear(noteBox).append(
      el("p", { class: "lens-note__school" }, `${state.lens.label}: ${state.lens.school}`),
      item
        ? el("div", {}, el("q", { class: "lens-note__phrase human-text" }, item.phrase), el("p", { class: "lens-note__text" }, item.note))
        : el("p", { class: "lens-note__text" }, state.lens.question),
    );
  }

  // Sizes the glass and the copy inside it to the reader. Runs at start and on resize.
  function measure() {
    const width = reader.clientWidth;
    state.radius = Math.round(Math.max(56, Math.min(92, width * 0.2)));
    stage.style.setProperty("--lens-size", `${state.radius * 2}px`);
    inner.style.width = `${width}px`;
    place(Math.min(state.x, width), Math.min(state.y, reader.clientHeight));
  }

  // Switches to another school of ethics and sends the lens to its first phrase.
  function choose(lens, moveLens) {
    state.lens = lens;
    state.active = undefined;
    base.addEventListener("focusout", () => inverted.querySelector(".is-focused")?.classList.remove("is-focused"));
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.lensId === lens.id)));
    drawText(base, inverted, lens);
    drawList(list, lens);
    stage.querySelector("[data-lens-list-title]").textContent = `All notes for ${lens.label}`;
    showNoteUnderLens();
    const first = base.querySelector(".lens-phrase");
    if (moveLens && first) {
      const target = phraseCentre(first);
      travel(target.x, target.y, 450);
    }
  }

  // The one signature moment: a slow pass along the first line, then a stop on the first phrase.
  function firstPass() {
    const first = base.querySelector(".lens-phrase");
    const target = first ? phraseCentre(first) : { x: state.radius, y: state.radius };
    if (reducedMotion()) return place(target.x, target.y);
    const lineY = Math.min(state.radius, reader.clientHeight / 2);
    place(state.radius * 0.6, lineY);
    travel(reader.clientWidth - state.radius * 0.6, lineY, 900);
    setTimeout(() => travel(target.x, target.y, 450), 950);
  }

  // Pointer: the lens follows a mouse or pen, and is dragged by touch.
  function followPointer(event) {
    if (event.pointerType === "touch" && !reader.hasPointerCapture(event.pointerId)) return;
    const box = reader.getBoundingClientRect();
    cancelAnimationFrame(state.frame);
    place(event.clientX - box.left, event.clientY - box.top);
  }

  reader.addEventListener("pointermove", followPointer);
  reader.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    reader.setPointerCapture(event.pointerId);
    const box = reader.getBoundingClientRect();
    travel(event.clientX - box.left, event.clientY - box.top, 200);
  });
  // Keyboard: Tab moves through the marked phrases and the lens travels to each.
  base.addEventListener("focusin", (event) => {
    const mark = event.target.closest(".lens-phrase");
    if (!mark) return;
    // The glass covers the focus ring underneath, so show the focus inside the glass too.
    inverted.querySelector(`[data-index="${mark.dataset.index}"]`)?.classList.add("is-focused");
    const target = phraseCentre(mark);
    travel(target.x, target.y, 350);
  });
  buttons.forEach((button) =>
    button.addEventListener("click", () => choose(lenses.find((lens) => lens.id === button.dataset.lensId), true)),
  );
  new ResizeObserver(measure).observe(reader);

  choose(lenses[0], false);
  measure();
  stage.classList.add("is-ready");
  firstPass();
}

for (const stage of document.querySelectorAll("[data-lens]")) initLens(stage);
