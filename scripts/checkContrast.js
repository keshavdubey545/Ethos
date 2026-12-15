// Checks colour contrast in public/css/tokens.css for both themes (WCAG 2.2).
// Text needs 4.5:1. Control borders and focus rings need 3:1.
// Run with: npm run check:contrast. Exits with code 1 if any pair fails.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const tokensPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/css/tokens.css");

// Reads every "--name: #RRGGBB;" declaration from a piece of CSS into an object.
export function readTokens(cssText) {
  const tokens = {};
  for (const match of cssText.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens[match[1]] = match[2].toUpperCase();
  }
  return tokens;
}

// Cuts out the CSS between "/* theme:<name> */" and "/* end:<name> */".
function themeBlock(cssText, name) {
  const start = cssText.indexOf(`/* theme:${name} */`);
  const end = cssText.indexOf(`/* end:${name} */`);
  if (start === -1 || end === -1) throw new Error(`tokens.css is missing the theme:${name} markers`);
  return cssText.slice(start, end);
}

// Relative luminance of a #RRGGBB colour, as defined by WCAG.
function luminance(hex) {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contrast ratio between two colours, from 1 to 21.
export function contrastRatio(hexA, hexB) {
  const [light, dark] = [luminance(hexA), luminance(hexB)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

// Lists every pair to check for one theme: [foreground, background, minimum, kind].
function pairsFor(theme) {
  const backgrounds = ["bg", "surface", "sunken"];
  const textTokens = ["text", "muted", "primary", "risk-low", "risk-moderate", "risk-high", "risk-critical"];
  const lineTokens = ["border", "focus"];
  const pairs = [];
  for (const background of backgrounds) {
    for (const token of textTokens) pairs.push([token, background, 4.5, "text"]);
    for (const token of lineTokens) pairs.push([token, background, 3, "border/focus"]);
  }
  pairs.push(["on-primary", "primary", 4.5, "text"]);
  pairs.push(["on-accent", "accent", 4.5, "text"]);
  return pairs.map(([fg, bg, min, kind]) => ({ fg, bg, min, kind, fgHex: theme[fg], bgHex: theme[bg] }));
}

// Pairs on the ultramarine band, which looks the same in both themes.
function bandPairs(shared) {
  return [
    { fg: "on-band", bg: "band", min: 4.5, kind: "text" },
    { fg: "on-band-muted", bg: "band", min: 4.5, kind: "text" },
    { fg: "accent (band focus ring)", bg: "band", min: 3, kind: "border/focus", fgHex: shared.accent },
  ].map((pair) => ({ ...pair, fgHex: pair.fgHex ?? shared[pair.fg], bgHex: shared[pair.bg] }));
}

// Checks every pair and returns the results; missing tokens count as failures.
export function checkContrast(cssText) {
  const themes = {
    light: readTokens(themeBlock(cssText, "light")),
    dark: readTokens(themeBlock(cssText, "dark")),
  };
  const shared = { ...readTokens(cssText), accent: themes.light.accent };
  const results = [];
  for (const [name, theme] of Object.entries(themes)) {
    for (const pair of pairsFor(theme)) results.push({ theme: name, ...pair });
  }
  for (const pair of bandPairs(shared)) results.push({ theme: "band (both)", ...pair });
  return results.map((r) => {
    const ratio = r.fgHex && r.bgHex ? contrastRatio(r.fgHex, r.bgHex) : 0;
    return { ...r, ratio, pass: ratio >= r.min };
  });
}

// Prints a table of results and sets the exit code.
function main() {
  const results = checkContrast(fs.readFileSync(tokensPath, "utf8"));
  for (const r of results) {
    const status = r.pass ? "PASS" : "FAIL";
    const label = `${r.theme.padEnd(12)} --${r.fg} on --${r.bg}`.padEnd(58);
    console.log(`${status}  ${label} ${r.ratio.toFixed(2)}:1  (needs ${r.min}:1, ${r.kind})`);
  }
  const failures = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failures.length} of ${results.length} pairs pass.`);
  if (failures.length > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
