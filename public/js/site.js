// Behaviour shared by every public page: theme switches, the About panel,
// the small-screen menu and marking the current page in the navigation.
import { initThemeSwitches } from "./theme.js";

// Opens or closes a disclosure button and the panel it controls.
function setDisclosure(button, open) {
  button.setAttribute("aria-expanded", String(open));
  document.getElementById(button.getAttribute("aria-controls")).hidden = !open;
}

// Makes every [data-disclosure] button open its panel by click or keyboard,
// and closes open panels on Escape or a click elsewhere.
function initDisclosures() {
  const buttons = [...document.querySelectorAll("[data-disclosure]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      setDisclosure(button, button.getAttribute("aria-expanded") !== "true");
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const button of buttons) {
      if (button.getAttribute("aria-expanded") === "true") {
        setDisclosure(button, false);
        button.focus();
      }
    }
  });
  document.addEventListener("click", (event) => {
    for (const button of buttons) {
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      if (!button.contains(event.target) && !panel.contains(event.target)) setDisclosure(button, false);
    }
  });
}

// The single menu button that replaces the header below 1060px.
function initMenuToggle() {
  const toggle = document.querySelector("[data-menu-toggle]");
  const nav = document.querySelector("[data-site-nav]");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
      toggle.focus();
    }
  });
}

// Adds aria-current="page" to header links that point at this page.
function markCurrentPage() {
  const here = location.pathname.replace(/\/$/, "") || "/";
  for (const link of document.querySelectorAll(".site-nav a[href]")) {
    if (link.getAttribute("href") === here) link.setAttribute("aria-current", "page");
  }
}

initThemeSwitches();
initDisclosures();
initMenuToggle();
markCurrentPage();
