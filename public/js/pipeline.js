// /about/technology: the seven-stage RAG diagram, the "with and without sources" switch,
// and the live knowledge-base totals.
import { apiRequest } from "./api.js";
import { formatDate } from "./dom.js";

const STEP_MS = 2400; // time on each stage while playing
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Sets up the diagram: tabs with arrow keys, the packet that travels, and play, pause and step.
function initPipeline(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
  const packet = root.querySelector("[data-pipeline-packet]");
  const packetText = root.querySelector("[data-pipeline-packet-text]");
  const track = root.querySelector(".pipeline__track");
  const play = root.querySelector("[data-pipeline-play]");
  let current = 0;
  let timer = null;

  // Moves the packet over a stage's dot and changes its text to that stage's form.
  function movePacket(index) {
    const dot = tabs[index].querySelector(".pipeline__dot").getBoundingClientRect();
    const box = track.getBoundingClientRect();
    const x = dot.left + dot.width / 2 - box.left;
    const y = dot.top - box.top;
    packet.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    packet.classList.remove("is-changing");
    // Restart the short change animation so the new form visibly replaces the old one.
    void packet.offsetWidth;
    packet.classList.add("is-changing");
    packetText.textContent = tabs[index].dataset.packet;
  }

  // Shows one stage. focus moves keyboard focus to its tab.
  function select(index, focus = false) {
    current = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const on = i === current;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      tab.closest("li").classList.toggle("is-done", i < current);
      tab.closest("li").classList.toggle("is-current", on);
      panels[i].hidden = !on;
    });
    movePacket(current);
    if (focus) tabs[current].focus();
  }

  // Plays through the stages once, then stops on the last one.
  function setPlaying(on) {
    clearInterval(timer);
    timer = null;
    play.setAttribute("aria-pressed", String(on));
    play.textContent = on ? "Pause" : "Play";
    if (!on) return;
    if (current === tabs.length - 1) select(0);
    timer = setInterval(() => {
      if (current === tabs.length - 1) return setPlaying(false);
      select(current + 1);
    }, STEP_MS);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      setPlaying(false);
      select(index);
    });
    tab.addEventListener("keydown", (event) => {
      const moves = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: tabs.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      setPlaying(false);
      select(moves[event.key], true);
    });
  });
  play.addEventListener("click", () => setPlaying(!timer));
  root.querySelector("[data-pipeline-prev]").addEventListener("click", () => {
    setPlaying(false);
    select(current - 1);
  });
  root.querySelector("[data-pipeline-next]").addEventListener("click", () => {
    setPlaying(false);
    select(current + 1);
  });
  // Stop playing when the diagram leaves the screen or the tab is hidden.
  new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) setPlaying(false);
  }).observe(root);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setPlaying(false);
  });
  new ResizeObserver(() => movePacket(current)).observe(track);

  root.querySelector("[data-pipeline-controls]").hidden = false;
  root.classList.add("is-ready");
  select(0);
  // The signature moment: the packet makes one run through the stages when the page opens.
  if (!reducedMotion()) setPlaying(true);
}

// The "with and without sources" switch.
function initGrounding(root) {
  const buttons = [...root.querySelectorAll("[data-grounding-mode]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      for (const card of root.querySelectorAll("[data-grounding-card]")) card.hidden = card.dataset.groundingCard !== button.dataset.groundingMode;
    });
  }
}

// Reads the knowledge-base totals from GET /api/knowledge.
async function loadTotals(root) {
  const message = document.querySelector("[data-kb-message]");
  const { ok, data } = await apiRequest("GET", "/knowledge");
  const set = (name, text) => (root.querySelector(`[data-total="${name}"]`).textContent = text);
  if (!ok) {
    ["documents", "passages", "updated"].forEach((name) => set(name, "Not available"));
    message.textContent = "The knowledge base could not be read just now.";
    return;
  }
  set("documents", String(data.totals.documents));
  set("passages", String(data.totals.passages));
  set("updated", data.totals.lastUpdated ? formatDate(data.totals.lastUpdated) : "Never");
  message.textContent =
    data.totals.passages === 0
      ? "The knowledge base is empty. Until it is loaded, reports use no sources."
      : "Read from the database when this page loaded.";
}

const pipeline = document.querySelector("[data-pipeline]");
const grounding = document.querySelector("[data-grounding]");
const totals = document.querySelector("[data-kb-totals]");
if (pipeline) initPipeline(pipeline);
if (grounding) initGrounding(grounding);
if (totals) loadTotals(totals);
