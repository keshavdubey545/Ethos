// The progress view: asks the server about a running report every 1.5 seconds and shows
// which layer it is on. Only real progress from the server is shown, never a made-up percentage.
import { apiRequest } from "./api.js";
import { announce, clear, el, svg } from "./dom.js";

// An AI-system report has six stages; a Dispute Check and a Decision Check have two.
const CASE_STAGES = ["Retrieving sources", "Ethical theories", "Operational standards", "Governance principles", "Legal perspective", "Synthesis"];
const DISPUTE_STAGES = ["Retrieving sources", "Issues and routes"];
const DECISION_STAGES = ["Retrieving sources", "Ethics analysis"];
const POLL_MS = 1500;
const WINDOW_MS = 6.5 * 60 * 1000; // stop waiting after 6.5 minutes (the server allows 6), counted once the first AI call is sent

let timer = null;
let stages = CASE_STAGES;
let currentId = null;
let windowStart = null;
let lastAnnounced = "";

// The view's parts.
const part = (name) => document.querySelector(`[data-view="progress"] [data-progress-${name}]`);

// Draws the stages, each with a lens that closes when its layer is done.
function drawStages() {
  const list = clear(part("stages"));
  stages.forEach((label, index) => {
    list.append(
      el(
        "li",
        { class: "stage-item", "data-stage": index },
        svg(
          "svg",
          { class: "stage-item__lens", viewBox: "0 0 48 32", "aria-hidden": "true", focusable: "false" },
          svg("circle", { class: "stage-item__left", cx: 16, cy: 16, r: 11 }),
          svg("circle", { class: "stage-item__right", cx: 32, cy: 16, r: 11 }),
        ),
        el("span", { class: "stage-item__label" }, label),
        el("span", { class: "stage-item__state visually-hidden" }, "Not started"),
      ),
    );
  });
}

// True for the first four analysis steps of an AI-system report, which run at the same time.
const runsTogether = (index) => stages === CASE_STAGES && index >= 1 && index <= 4;

// Marks stages before the current layer done, the current one active, the rest waiting.
function markStages(layer, complete) {
  for (const item of part("stages").querySelectorAll("[data-stage]")) {
    const index = Number(item.dataset.stage);
    const done = complete || (index < layer && !(runsTogether(layer) && runsTogether(index)));
    const active = !complete && (index === layer || (runsTogether(layer) && runsTogether(index)));
    item.classList.toggle("is-done", done);
    item.classList.toggle("is-active", active);
    item.querySelector(".stage-item__state").textContent = done ? "Done" : active ? "In progress" : "Not started";
    if (active) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
}

// Shows a status line, and announces it if it changed.
function setStatus(text) {
  part("status").textContent = text;
  if (text !== lastAnnounced) {
    lastAnnounced = text;
    announce(text);
  }
}

// Shows the buttons for when the page has stopped waiting.
function showStoppedActions({ canRetry }) {
  part("cancel").hidden = true;
  part("library").hidden = false;
  part("retry").hidden = !canRetry;
}

// Stops asking the server.
export function stopProgress() {
  clearTimeout(timer);
  timer = null;
}

// Asks the server once and updates the view; schedules the next question while running.
async function poll() {
  const id = currentId;
  const { ok, status, data } = await apiRequest("GET", `/reports/${encodeURIComponent(id)}`);
  if (id !== currentId || timer === null) return; // the user left this view
  if (status === 401) return location.assign("/login");
  if (!ok) {
    setStatus(status === 404 ? "This report was not found." : "Could not reach the server. Trying again...");
    if (status === 404) return showStoppedActions({ canRetry: false });
    timer = setTimeout(poll, POLL_MS);
    return;
  }
  if (data.title) part("title").textContent = data.title;
  // The first answer says what kind of report this is; redraw the stages if it is not an AI-system report.
  const wanted = { dispute: DISPUTE_STAGES, decision: DECISION_STAGES }[data.case?.mode] ?? CASE_STAGES;
  if (wanted !== stages) {
    stages = wanted;
    drawStages();
  }
  if (data.status === "complete") {
    markStages(stages.length, true);
    setStatus("Report ready.");
    stopProgress();
    location.replace(`#report-${id}`);
    return;
  }
  if (data.status === "failed") {
    stopProgress();
    setStatus(data.error ?? "The analysis could not be completed.");
    return showStoppedActions({ canRetry: false });
  }
  markStages(data.layer, false);
  if (data.waiting) {
    setStatus("Waiting for a free slot. Other analyses are using the AI model right now.");
  } else {
    windowStart ??= Date.now();
    setStatus(runsTogether(data.layer) ? "Working on four steps at the same time..." : `${stages[data.layer] ?? "Working"}...`);
  }
  if (windowStart && Date.now() - windowStart > WINDOW_MS) {
    stopProgress();
    setStatus("This is taking longer than expected. The report will appear in your Case Library when it is ready.");
    return showStoppedActions({ canRetry: true });
  }
  timer = setTimeout(poll, POLL_MS);
}

// Starts watching a report.
export function showProgress(id) {
  stopProgress();
  currentId = id;
  windowStart = null;
  lastAnnounced = "";
  drawStages();
  markStages(0, false);
  part("title").textContent = "Your case";
  part("cancel").hidden = false;
  part("library").hidden = true;
  part("retry").hidden = true;
  setStatus("Starting...");
  timer = setTimeout(poll, 0);
}

// "Stop waiting": the analysis carries on on the server.
function cancel() {
  stopProgress();
  setStatus("Stopped waiting. The report will appear in your Case Library when it is ready.");
  showStoppedActions({ canRetry: true });
  part("library").focus();
}

document.querySelector("[data-progress-cancel]").addEventListener("click", cancel);
document.querySelector("[data-progress-retry]").addEventListener("click", () => currentId && showProgress(currentId));
