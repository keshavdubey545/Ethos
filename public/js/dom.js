// Small helpers for building the page safely. Text always goes in through textContent,
// never innerHTML, so nothing a user, the model or a source wrote can run as code.

const SVG_NS = "http://www.w3.org/2000/svg";

// Creates an element. attrs sets attributes ("class", "data-x", "aria-y"...), or
// properties for keys starting with "." (".checked": true). Children may be text or nodes.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  setAttrs(node, attrs);
  append(node, children);
  return node;
}

// Creates an SVG element, the same way as el().
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  setAttrs(node, attrs);
  append(node, children);
  return node;
}

// Sets attributes and properties on a node. Event handlers use keys like "onclick".
function setAttrs(node, attrs) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith(".")) node[key.slice(1)] = value;
    else if (key === "style") setStyles(node, value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
}

// Sets styles written like "left:10%;--value:40" one by one through node.style.
// The Content Security Policy blocks style attributes, but not styles set this way.
function setStyles(node, text) {
  for (const rule of String(text).split(";")) {
    const colon = rule.indexOf(":");
    if (colon > 0) node.style.setProperty(rule.slice(0, colon).trim(), rule.slice(colon + 1).trim());
  }
}

// Adds children: strings become text nodes, arrays are flattened, empty values are skipped.
function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

// Removes every child of a node.
export function clear(node) {
  node.replaceChildren();
  return node;
}

// Formats a date like "15 Dec 2026".
export function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Formats a date and time like "15 Dec 2026, 14:05".
export function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatDate(iso)}, ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export const LEVEL_WORDS = { low: "Low", moderate: "Moderate", high: "High", critical: "Critical" };

// Turns a score (0 to 100) into a level, the same rule as the server's scoring.js.
export function levelOf(score) {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "moderate";
  return "low";
}

// The shape for each level, so colour is never the only signal:
// low circle, moderate square, high triangle, critical diamond.
export function levelShape(level, size = 14) {
  const shapes = {
    low: () => svg("circle", { cx: 7, cy: 7, r: 5.5 }),
    moderate: () => svg("rect", { x: 1.75, y: 1.75, width: 10.5, height: 10.5 }),
    high: () => svg("path", { d: "M7 1.2 13 12.6H1z" }),
    critical: () => svg("path", { d: "M7 0.6 13.4 7 7 13.4 0.6 7z" }),
  };
  return svg(
    "svg",
    { class: `shape shape--${level}`, viewBox: "0 0 14 14", width: size, height: size, "aria-hidden": "true", focusable: "false" },
    (shapes[level] ?? shapes.low)(),
  );
}

// A risk badge: shape, word and optional score, e.g. "[triangle] High 62".
export function levelBadge(level, score = null) {
  return el(
    "span",
    { class: `level level--${level}` },
    levelShape(level),
    el("span", { class: "level__word" }, LEVEL_WORDS[level] ?? level),
    score === null ? null : el("span", { class: "level__score tabular" }, String(score)),
  );
}

// A small dot for the developer: filled for a live AI report, hollow for a basic (mock) one.
// Readers are told about a basic report in words, by the notice in the report itself.
export function sourceDot(source) {
  if (source !== "live" && source !== "mock") return null;
  return el("span", { class: `source-dot source-dot--${source}`, "aria-hidden": "true" });
}

// Says something to screen reader users without moving focus.
export function announce(message) {
  const region = document.querySelector("[data-announcer]");
  if (!region) return;
  region.textContent = "";
  // A short delay makes screen readers notice the change even for repeated messages.
  setTimeout(() => (region.textContent = message), 50);
}

// Capitalises the first letter of a word or phrase.
export function capitalise(text) {
  const value = String(text ?? "");
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// Shows field errors from the server ({ field, message }) under the matching field in a form.
export function showFieldError(form, field, message) {
  const slot = form.querySelector(`[data-error-for="${field}"]`);
  const input = form.querySelector(`[name="${field}"]`);
  if (slot) slot.textContent = message;
  if (input) input.setAttribute("aria-invalid", "true");
  return Boolean(slot);
}

// Clears every field error and the form alert.
export function clearErrors(form) {
  for (const slot of form.querySelectorAll("[data-error-for]")) slot.textContent = "";
  for (const input of form.querySelectorAll("[aria-invalid]")) input.removeAttribute("aria-invalid");
  const alert = form.querySelector("[data-form-alert]");
  if (alert) {
    alert.hidden = true;
    alert.textContent = "";
  }
}

// Shows a message in a form's alert box.
export function showAlert(form, message) {
  const alert = form.querySelector("[data-form-alert]");
  if (!alert) return;
  alert.textContent = message;
  alert.hidden = false;
}

// Reads the form limits the server put on <body data-limits>.
export function limits() {
  try {
    return JSON.parse(document.body.dataset.limits || "{}");
  } catch {
    return {};
  }
}

// A grey placeholder in the shape of content that is still loading. Hidden from screen
// readers: the visible "Loading ..." text or aria-busy says the same thing in words.
// widths: one line per entry, each a width such as "60%".
export function skeleton(widths, className = "") {
  return el(
    "div",
    { class: `skeleton ${className}`.trim(), "aria-hidden": "true" },
    widths.map((width) => {
      const line = el("span", { class: "skeleton__line" });
      line.style.width = width;
      return line;
    }),
  );
}
