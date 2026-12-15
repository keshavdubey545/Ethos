// Runs in <head> before any stylesheet, so the page never flashes the wrong theme.
// It is a separate file because the content security policy forbids inline scripts.
// The saved setting is "light", "dark" or "system" (the default).
(function setThemeBeforePaint() {
  var setting = "system";
  try {
    setting = localStorage.getItem("ethos-theme") || "system";
  } catch (error) {
    // Storage can be blocked (private mode, strict settings). System is a safe default.
  }
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var theme = setting === "system" ? (prefersDark ? "dark" : "light") : setting;
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.setAttribute("data-theme-setting", setting);
})();
