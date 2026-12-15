// "Try it" on /about/technology: signed-in visitors search the knowledge base and see
// the closest passages with their match scores, from POST /api/knowledge/search.
import { apiRequest } from "./api.js";
import { clear, clearErrors, el, showAlert, showFieldError } from "./dom.js";

// How the search was done, in words.
const METHOD_WORDS = {
  vector: "Matched by meaning (embeddings)",
  keyword: "Matched by shared words (no embedding model is set up, so scores are lower)",
};

// Shortens a passage to about 280 characters, ending at a word.
function excerpt(text) {
  if (text.length <= 280) return text;
  return `${text.slice(0, 280).replace(/\s+\S*$/, "")} ...`;
}

// One passage: its source, section, score, the start of its text, and the official link.
function passageCard(passage) {
  return el(
    "li",
    { class: "try-result" },
    el("p", { class: "try-result__label" }, passage.label),
    el("p", { class: "muted" }, `Section: ${passage.heading}`),
    el("p", { class: "try-result__score tabular" }, `Match ${passage.score.toFixed(3)}`),
    el("p", { class: "try-result__text" }, excerpt(passage.text)),
    passage.url ? el("a", { href: passage.url, target: "_blank", rel: "noopener" }, "Official source", el("span", { class: "visually-hidden" }, " (opens in a new tab)")) : null,
  );
}

// Shows the search result, or says plainly that nothing passed the threshold.
function showResults(box, data) {
  const head = el("p", { class: "try-results__head" }, `${METHOD_WORDS[data.method] ?? data.method}. Only passages scoring at least ${data.threshold} are kept.`);
  if (data.passages.length === 0) {
    clear(box).append(head, el("p", { class: "try-results__empty" }, "No passage scored above the threshold. The engine would analyse this without sources, and the report would say so."));
    return;
  }
  clear(box).append(head, el("ol", { class: "try-results" }, data.passages.map(passageCard)));
}

// Sends the question and shows the passages or the error.
async function search(event, form, box) {
  event.preventDefault();
  clearErrors(form);
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  clear(box).append(el("p", { class: "muted" }, "Searching..."));
  const { ok, status, data } = await apiRequest("POST", "/knowledge/search", { query: form.elements.query.value });
  button.disabled = false;
  if (ok) return showResults(box, data);
  clear(box);
  if (status === 429) return showAlert(form, "Too many searches for now. Wait a minute and try again.");
  if (data.field && showFieldError(form, data.field, data.message)) return form.elements[data.field].focus();
  showAlert(form, data.message ?? "The search failed. Please try again.");
}

// Shows the form to signed-in visitors and a sign-in note to everyone else.
async function initTry(root) {
  const { ok } = await apiRequest("GET", "/auth/me");
  const form = root.querySelector("[data-try-form]");
  if (!ok) {
    root.querySelector("[data-try-signed-out]").hidden = false;
    return;
  }
  form.hidden = false;
  const box = root.querySelector("[data-try-results]");
  form.addEventListener("submit", (event) => search(event, form, box));
}

const root = document.querySelector("[data-try]");
if (root) initTry(root);
