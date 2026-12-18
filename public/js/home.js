// Home page lists built from config/frameworks.js, so the names live in one file.
import { frameworks, theories } from "/config/frameworks.js";
import { el } from "./dom.js";

// Adds one list item for each name.
function drawNames(selector, names) {
  document.querySelector(selector)?.append(...names.map((name) => el("li", {}, name)));
}

drawNames("[data-framework-names]", frameworks.map((framework) => framework.shortName));
drawNames("[data-theory-names]", theories.map((theory) => `${theory.name} (${theory.lens.toLowerCase()})`));
