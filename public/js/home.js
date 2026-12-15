// Home page parts built from config/frameworks.js, so dates and statuses live in one file:
// the recent framework updates, the framework strip and the three readings of one sentence.
import { frameworks, theories } from "/config/frameworks.js";
import { el, formatDate } from "./dom.js";

// How each school of ethics reads the quoted sentence on the home page. Illustrative example.
const READINGS = {
  utilitarian: "Recruiters save hours, but every good candidate rejected unseen is a cost. How many are there, and who are they?",
  deontological: "People are turned away by software without being told, and cannot ask a person to look again. That breaks a duty, however accurate the model is.",
  "virtue-care": "A careful employer reads applicants as people. Who answers the person who asks why they were rejected?",
};

// Lists the frameworks that have a recent update, with the date Ethos last checked them.
function drawUpdates(list) {
  for (const framework of frameworks.filter((f) => f.update)) {
    list.append(
      el(
        "li",
        { class: "updates__item" },
        el("span", { class: "updates__name" }, framework.shortName),
        el("span", {}, `${framework.update.title}.`),
        el("span", { class: "updates__checked muted" }, `Checked ${formatDate(framework.checkedOn)}`),
      ),
    );
  }
}

// One row per framework: name, kind, status and check date.
function drawStrip(body) {
  for (const framework of frameworks) {
    body.append(
      el(
        "tr",
        {},
        el("th", { scope: "row" }, el("span", { class: "framework-strip__short" }, framework.shortName), el("span", { class: "framework-strip__name muted" }, framework.name)),
        // data-label names each value when the table is stacked on phones.
        el("td", { "data-label": "Kind" }, framework.kind),
        el("td", { "data-label": "Status" }, framework.status),
        el("td", { class: "tabular nowrap", "data-label": "Checked" }, formatDate(framework.checkedOn)),
      ),
    );
  }
}

// The three readings of one sentence, named from the theories list.
function drawReadings(list) {
  for (const theory of theories) {
    list.append(
      el("div", { class: "readings__item" }, el("dt", {}, el("span", { class: "readings__lens" }, theory.lens), el("span", { class: "readings__school muted" }, theory.name)), el("dd", {}, READINGS[theory.id])),
    );
  }
}

const updates = document.querySelector("[data-framework-updates]");
const strip = document.querySelector("[data-framework-strip]");
const readings = document.querySelector("[data-readings]");
if (updates) drawUpdates(updates);
if (strip) drawStrip(strip);
if (readings) drawReadings(readings);
