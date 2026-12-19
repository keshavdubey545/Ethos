// The report: a full-screen dialog with a header and seven tabs. Esc closes it, focus stays
// inside while it is open (showModal makes the rest of the page inert) and returns on close.
import { apiRequest } from "./api.js";
import { announce, el, formatDateTime, skeleton, sourceDot } from "./dom.js";
import { decisionAlternativesTab, decisionConsequencesTab, decisionTheoriesTab, decisionVerdictTab } from "./report/decision.js";
import { disputeOverviewTab, disputePrepareTab, disputeRoutesTab } from "./report/dispute.js";
import { openPresentation } from "./report/present.js";
import { briefTab, legalTab, risksTab, roadmapTab, standardsTab, theoriesTab } from "./report/tabs.js";

const CASE_TABS = [
  ["brief", "Board brief"],
  ["theories", "Theories"],
  ["standards", "Standards"],
  ["legal", "Legal"],
  ["risks", "Risks and trade-offs"],
  ["roadmap", "Roadmap"],
  ["export", "Export"],
];
// A Decision Check: the verdict and scores, then the predictions behind them.
const DECISION_TABS = [
  ["verdict", "Verdict"],
  ["consequences", "Consequences"],
  ["views", "Theories"],
  ["alternatives", "Alternatives"],
  ["export", "Export"],
];
// A Dispute Check has its own tabs and no scores.
const DISPUTE_TABS = [
  ["overview", "Overview"],
  ["routes", "Official routes"],
  ["prepare", "Prepare"],
  ["export", "Export"],
];
const LIMITATIONS = "AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.";

let openedFrom = null; // the element that had focus before the dialog opened
let returnHash = "#library";
let currentId = null;

const dialog = () => document.getElementById("report-dialog");

// The text the user wrote: the description of a case, or the pasted text of a Quick Check.
function originalTextOf(caseData) {
  return caseData?.mode === "quick" ? caseData.text ?? "" : caseData?.description ?? "";
}

// "Grounded in N sources" or "No knowledge-base sources used".
function groundingBadge(report) {
  return report.ragUsed
    ? el("span", { class: "badge" }, `Grounded in ${report.sources.length} sources`)
    : el("span", { class: "badge badge--muted" }, "No knowledge-base sources used");
}

// The dialog header: title, badges, limitations sentence, id, time, Present and Close.
function header(data, report) {
  return el(
    "header",
    { class: "report__header" },
    el(
      "div",
      { class: "report__heading" },
      el("h2", { class: "report__title", id: "report-title", tabindex: "-1" }, data.title),
      el("div", { class: "report__badges" }, sourceDot(report.source), groundingBadge(report)),
      el("p", { class: "report__limits" }, LIMITATIONS),
      report.notice ? el("p", { class: "report__notice" }, report.notice) : null,
      report.reusedFrom ? el("p", { class: "report__notice" }, `Same case as your earlier report of ${formatDateTime(report.reusedFrom)}, so that result was used again. For a fresh analysis, change the case or delete its earlier reports.`) : null,
      el("p", { class: "report__meta muted tabular" }, `Report ${report.reportId} · ${formatDateTime(report.createdAt)}${report.case?.fileName ? ` · From the uploaded file ${report.case.fileName}` : ""}`),
    ),
    el("div", { class: "report__actions" }, report.kind ? null : presentButton(data), el("button", { type: "button", class: "button button--secondary report__close", onclick: () => closeReport() }, "Close")),
  );
}

// "Present": shows the report one idea per screen. Focus comes back to the button afterwards.
function presentButton(data) {
  const button = el("button", { type: "button", class: "button button--secondary" }, "Present");
  button.addEventListener("click", () => openPresentation(dialog(), data, () => button.focus()));
  return button;
}

// The Export tab: Markdown and JSON downloads, and PDF through the browser's print dialog.
function exportTab(id, report) {
  const base = `/api/reports/${encodeURIComponent(id)}/export`;
  return el(
    "div",
    { class: "export" },
    el("p", {}, "Every export carries the limitations sentence", report.source === "mock" ? " and the basic report notice." : "."),
    el(
      "ul",
      { class: "export__list" },
      el("li", {}, el("a", { class: "button button--secondary", href: `${base}?format=md`, download: "" }, "Download Markdown"), el("span", { class: "muted" }, " Readable text with sources, for documents and email.")),
      el("li", {}, el("a", { class: "button button--secondary", href: `${base}?format=json`, download: "" }, "Download JSON"), el("span", { class: "muted" }, " The full record, for other tools.")),
      el("li", {}, el("button", { type: "button", class: "button button--secondary", onclick: () => window.print() }, "Save as PDF"), el("span", { class: "muted" }, " Opens the print dialog. Choose \"Save as PDF\". Always prints in the light theme on A4.")),
    ),
  );
}

// Saves ticked roadmap items. undo() puts the tick back if saving fails.
async function saveProgress(id, ids, undo) {
  const { ok, status } = await apiRequest("PUT", `/reports/${encodeURIComponent(id)}/progress`, { completed_item_ids: ids });
  if (status === 401) return location.assign("/login");
  if (!ok) {
    undo();
    announce("Your change could not be saved. Try again.");
  }
}

// Builds the tab list and panels. Arrow keys, Home and End move between tabs.
function tabs(data) {
  const report = data.report;
  const TABS = { dispute: DISPUTE_TABS, decision: DECISION_TABS }[report.kind] ?? CASE_TABS;
  const content = {
    verdict: () => decisionVerdictTab(report),
    consequences: () => decisionConsequencesTab(report),
    views: () => decisionTheoriesTab(report),
    alternatives: () => decisionAlternativesTab(report),
    overview: () => disputeOverviewTab(report),
    routes: () => disputeRoutesTab(report),
    prepare: () => disputePrepareTab(report),
    brief: () => briefTab(report, originalTextOf(report.case ?? data.case)),
    theories: () => theoriesTab(report),
    standards: () => standardsTab(report),
    legal: () => legalTab(report),
    risks: () => risksTab(report),
    roadmap: () => roadmapTab(report, data.completedItemIds ?? [], (ids, undo) => saveProgress(data.id, ids, undo)),
    export: () => exportTab(data.id, report),
  };
  const list = el("div", { class: "tabs", role: "tablist", "aria-label": "Report sections" });
  const panels = [];
  const buttons = TABS.map(([key, label], index) => {
    const button = el("button", { type: "button", role: "tab", id: `tab-${key}`, "aria-controls": `panel-${key}`, "aria-selected": String(index === 0), tabindex: index === 0 ? "0" : "-1", class: "tabs__tab" }, label);
    // Panels are built on first view, so opening a report stays fast.
    const panel = el("section", { role: "tabpanel", id: `panel-${key}`, "aria-labelledby": `tab-${key}`, tabindex: "0", class: "report__panel", hidden: index !== 0 });
    panel.dataset.printTitle = label;
    panels.push(panel);
    return button;
  });
  // Shows one tab and builds its content if needed.
  const select = (index, focus) => {
    buttons.forEach((b, i) => {
      b.setAttribute("aria-selected", String(i === index));
      b.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    const panel = panels[index];
    if (!panel.dataset.built) {
      panel.append(content[TABS[index][0]]());
      panel.dataset.built = "true";
    }
    if (focus) buttons[index].focus();
  };
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(index, false));
    button.addEventListener("keydown", (event) => {
      const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: buttons.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      select((moves[event.key] + buttons.length) % buttons.length, true);
    });
  });
  list.append(...buttons);
  select(0, false);
  // Before printing, build every panel so the PDF has the whole report.
  const buildAll = () => panels.forEach((panel, i) => {
    if (!panel.dataset.built) {
      panel.append(content[TABS[i][0]]());
      panel.dataset.built = "true";
    }
  });
  return { list, panels, buildAll };
}

// Shows a message in the dialog (loading, not found, still running, error).
function showMessage(title, text, actions = []) {
  dialog().replaceChildren(
    el(
      "div",
      { class: "report__message" },
      el("h2", { class: "report__title", id: "report-title", tabindex: "-1" }, title),
      el("p", {}, text),
      el("div", { class: "button-row" }, actions, el("button", { type: "button", class: "button button--secondary", onclick: () => closeReport() }, "Close")),
    ),
  );
}

// The loading state: the report's shape in grey, with the title saying it is loading.
function showLoading() {
  dialog().replaceChildren(
    el(
      "div",
      { class: "report__inner", "aria-busy": "true" },
      el(
        "header",
        { class: "report__header" },
        el("div", { class: "report__heading" }, el("h2", { class: "report__title", id: "report-title", tabindex: "-1" }, "Loading report..."), skeleton(["40%", "70%"])),
        el("button", { type: "button", class: "button button--secondary report__close", onclick: () => closeReport() }, "Close"),
      ),
      el("div", { class: "report__body" }, skeleton(["30%", "90%", "80%", "85%", "60%"], "skeleton--panel")),
    ),
  );
}

let buildAllPanels = null;
let openedForPrint = [];

// Before printing: build every tab and open every closed disclosure, so the PDF has the whole report.
window.addEventListener("beforeprint", () => {
  buildAllPanels?.();
  openedForPrint = [...dialog().querySelectorAll("details:not([open])")];
  openedForPrint.forEach((details) => (details.open = true));
});

// After printing: close the disclosures that were opened only for the printout.
window.addEventListener("afterprint", () => {
  openedForPrint.forEach((details) => (details.open = false));
  openedForPrint = [];
});

// Opens the dialog and loads a report into it.
export async function openReport(id) {
  const box = dialog();
  if (currentId === id && box.open) return;
  currentId = id;
  if (!box.open) {
    openedFrom = document.activeElement;
    const previous = document.querySelector("[data-view]:not([hidden])")?.dataset.view;
    returnHash = previous && previous !== "progress" ? `#${previous}` : "#library";
    box.showModal();
    document.body.classList.add("has-report");
  }
  showLoading();
  const { ok, status, data } = await apiRequest("GET", `/reports/${encodeURIComponent(id)}`);
  if (currentId !== id) return;
  if (status === 401) return location.assign("/login");
  if (!ok) {
    showMessage("Report not found", status === 404 ? "This report does not exist, or it is not yours." : "The report could not be loaded. Try again.");
    box.querySelector(".report__title").focus();
    return;
  }
  if (data.status !== "complete") {
    const text = data.status === "failed" ? data.error ?? "This analysis could not be completed." : "This analysis is still running.";
    const follow = data.status === "failed" ? [] : [el("a", { class: "button button--primary", href: `#progress-${id}` }, "Follow its progress")];
    showMessage(data.title, text, follow);
    box.querySelector(".report__title").focus();
    return;
  }
  const built = tabs(data);
  buildAllPanels = built.buildAll;
  box.replaceChildren(el("div", { class: "report__inner" }, header(data, data.report), built.list, el("div", { class: "report__body" }, built.panels)));
  document.title = `${data.title} | EthiCheck`;
  box.querySelector(".report__title").focus();
  announce(`Report opened: ${data.title}.`);
}

// Closes the dialog and returns focus to where it was. updateHash leaves the report address.
export function closeReport({ updateHash = true } = {}) {
  const box = dialog();
  if (!box.open) return;
  box.close();
  document.body.classList.remove("has-report");
  currentId = null;
  buildAllPanels = null;
  box.replaceChildren();
  const viewTitle = document.querySelector("[data-view]:not([hidden]) .view__title");
  if (viewTitle) document.title = `${viewTitle.textContent} | EthiCheck`;
  if (updateHash && location.hash.startsWith("#report-")) location.hash = returnHash;
  // Return focus to where the user was, if it is still on the page.
  if (openedFrom && openedFrom !== document.body && document.contains(openedFrom) && !openedFrom.closest("[hidden]")) openedFrom.focus();
  else document.querySelector("[data-view]:not([hidden]) .view__title")?.focus();
}

// Esc fires "cancel" on a modal dialog: close it our way so the address and focus update.
dialog().addEventListener("cancel", (event) => {
  event.preventDefault();
  closeReport();
});
