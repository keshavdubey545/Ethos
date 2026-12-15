// Theme switch: Light, Dark or System, saved in localStorage.
// Every switch on the page (header, footer, workspace) stays in step.
// The new theme is revealed by a circle growing from the button that was pressed.

const STORAGE_KEY = "ethos-theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Returns the saved setting, or "system" if there is none.
export function getThemeSetting() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "system";
  } catch {
    return "system";
  }
}

// Turns a setting into the theme actually shown.
function resolveTheme(setting) {
  if (setting === "system") return systemDark.matches ? "dark" : "light";
  return setting;
}

// Puts the theme on the <html> element and marks the pressed button in every switch.
function applyTheme(setting) {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(setting);
  root.dataset.themeSetting = setting;
  for (const button of document.querySelectorAll("[data-theme-choice]")) {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === setting));
  }
}

// Plays the growing-circle reveal from the pressed button, where the browser supports it.
function revealTheme(setting, fromElement) {
  const changesColours = resolveTheme(setting) !== document.documentElement.dataset.theme;
  if (!document.startViewTransition || reducedMotion.matches || !changesColours) {
    applyTheme(setting);
    return;
  }
  const box = fromElement.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  // The circle must reach the furthest corner of the window.
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition(() => applyTheme(setting));
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 600, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  });
}

// Saves a new setting and shows it.
function chooseTheme(setting, fromElement) {
  try {
    localStorage.setItem(STORAGE_KEY, setting);
  } catch {
    // Without storage the choice still applies to this page.
  }
  revealTheme(setting, fromElement);
}

// Connects every theme switch on the page and follows system changes when set to System.
export function initThemeSwitches() {
  applyTheme(getThemeSetting());
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-theme-choice]");
    if (button) chooseTheme(button.dataset.themeChoice, button);
  });
  systemDark.addEventListener("change", () => {
    if (getThemeSetting() === "system") applyTheme("system");
  });
}
