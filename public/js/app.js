// The signed-in workspace: a sidebar, one view at a time chosen by the address hash
// (#new-case, #quick-check, #dispute-check, #decision-check, #library, #profile, #engine, #sources, #progress-<id>, #report-<id>),
// and the report dialog on top.
import { apiRequest } from "./api.js";
import { announce } from "./dom.js";
import { initCaseBuilder, showCaseBuilder } from "./caseBuilder.js";
import { initQuickCheck, showQuickCheck } from "./quickCheck.js";
import { initDecisionCheck, showDecisionCheck } from "./decisionCheck.js";
import { initDisputeCheck, showDisputeCheck } from "./disputeCheck.js";
import { showProgress, stopProgress } from "./progress.js";
import { initLibrary, showLibrary } from "./library.js";
import { initProfile, showProfile } from "./profile.js";
import { closeReport, openReport } from "./report.js";
import { loadSourcesList } from "./sourcesList.js";
import { session, showAccountName } from "./session.js";

const SIDEBAR_KEY = "ethos-sidebar";
const DEFAULT_VIEW = "new-case";

// What each view does when it is shown. The argument is the id after the dash, if any.
const views = {
  "new-case": () => showCaseBuilder(),
  "quick-check": () => showQuickCheck(),
  "dispute-check": () => showDisputeCheck(),
  "decision-check": () => showDecisionCheck(),
  progress: (id) => showProgress(id),
  library: () => showLibrary(),
  profile: () => showProfile(),
  engine: () => {},
  sources: () => loadSourcesList(document.querySelector('[data-view="sources"]')),
};

// Splits the hash into a view name and an optional id: "#report-abc" gives { name: "report", id: "abc" }.
function readHash() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const match = /^(progress|report)-([A-Za-z0-9_-]+)$/.exec(hash);
  if (match) return { name: match[1], id: match[2] };
  return { name: views[hash] ? hash : DEFAULT_VIEW, id: null };
}

// Shows one view, hides the others and marks its link as the current page.
function showView(name, id, moveFocus) {
  if (name !== "progress") stopProgress();
  for (const view of document.querySelectorAll("[data-view]")) view.hidden = view.dataset.view !== name;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  views[name](id);
  const title = document.querySelector(`[data-view="${name}"] .view__title`);
  if (moveFocus && title) title.focus({ preventScroll: false });
  if (title) document.title = `${title.textContent} | EthiCheck`;
}

// The view currently on screen, if any.
function visibleView() {
  return document.querySelector("[data-view]:not([hidden])")?.dataset.view ?? null;
}

// Responds to a change of address: shows the view, and opens or closes the report dialog.
function route(moveFocus = true) {
  const { name, id } = readHash();
  closeAccountMenu();
  if (name === "report") {
    // A report opens over the library, or over whatever view is already showing.
    if (!visibleView()) showView("library", null, false);
    openReport(id);
    return;
  }
  closeReport({ updateHash: false });
  // Closing a report returns to the view under it: keep that view as it was, with focus back on the opener.
  if (name === visibleView() && !id) return;
  showView(name, id, moveFocus);
}

// Collapses or expands the sidebar to icons only, and remembers the choice.
function setSidebarCollapsed(collapsed) {
  document.querySelector("[data-shell]").classList.toggle("is-collapsed", collapsed);
  const button = document.querySelector("[data-collapse]");
  button.setAttribute("aria-expanded", String(!collapsed));
  const label = collapsed ? "Expand menu" : "Collapse menu";
  button.title = label;
  button.querySelector(".visually-hidden").textContent = label;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
  } catch {
    // The choice still applies to this visit.
  }
}

// Connects the collapse button.
function initSidebar() {
  let saved = "open";
  try {
    saved = localStorage.getItem(SIDEBAR_KEY) ?? "open";
  } catch {
    // Default to open.
  }
  setSidebarCollapsed(saved === "collapsed");
  document.querySelector("[data-collapse]").addEventListener("click", () => {
    setSidebarCollapsed(!document.querySelector("[data-shell]").classList.contains("is-collapsed"));
  });
}

// Opens or closes the account menu.
function setAccountMenu(open) {
  const button = document.querySelector("[data-account-button]");
  button.setAttribute("aria-expanded", String(open));
  document.getElementById("account-menu").hidden = !open;
}

function closeAccountMenu() {
  setAccountMenu(false);
}

// Account menu: opens by click or keyboard, closes on Escape or a click elsewhere.
function initAccountMenu() {
  const button = document.querySelector("[data-account-button]");
  const menu = document.getElementById("account-menu");
  button.addEventListener("click", () => setAccountMenu(button.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (event) => {
    if (!button.contains(event.target) && !menu.contains(event.target)) closeAccountMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      closeAccountMenu();
      button.focus();
    }
  });
  document.querySelector("[data-sign-out]").addEventListener("click", signOut);
}

// Signs out and returns to the home page.
async function signOut() {
  await apiRequest("POST", "/auth/logout");
  location.assign("/");
}

// Loads the signed-in user. A missing session goes back to the sign-in page.
async function loadUser() {
  const { ok, data } = await apiRequest("GET", "/auth/me");
  if (!ok) {
    location.assign("/login");
    return null;
  }
  session.user = data.user;
  showAccountName(data.user);
  return data.user;
}

// Starts the workspace.
async function start() {
  initSidebar();
  initAccountMenu();
  await loadUser();
  initCaseBuilder();
  initQuickCheck();
  initDisputeCheck();
  initDecisionCheck();
  initLibrary();
  initProfile();
  window.addEventListener("hashchange", () => route(true));
  route(false);
  announce("Workspace ready.");
}

start();
