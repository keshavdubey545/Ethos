// AI Model Check: a four-step form with a progress rail, autosave to localStorage,
// sample cases, a review step and submission to POST /api/analyze.
import { apiRequest } from "./api.js";
import { announce, capitalise, clear, clearErrors, el, limits, showAlert, showFieldError } from "./dom.js";
import { samples } from "./samples.js";
import { session } from "./session.js";

const DRAFT_KEY = "ethos-case-draft";
const CHIP_FIELDS = ["tags", "dataSources", "affectedGroups", "regions"];
const TEXT_FIELDS = ["title", "description", "trainingDataOrigin", "safeguards", "scaleEstimate"];
const RADIO_FIELDS = ["automation", "scope", "reversibility"];
// Which step holds each field, so a server error can send the user to the right place.
const FIELD_STEP = {
  title: 1, domain: 1, tags: 1, description: 1,
  modelType: 2, automation: 2, dataSources: 2, sensitivity: 2, trainingDataOrigin: 2, safeguards: 2,
  affectedGroups: 3, scope: 3, reversibility: 3, regions: 3, scaleEstimate: 3,
  case: 4,
};
// Tag ideas by domain, plus a few that suit any case.
const TAG_SUGGESTIONS = {
  hiring: ["recruitment", "screening", "workforce"],
  healthcare: ["clinical decision support", "patient safety", "triage"],
  finance: ["credit scoring", "fraud", "lending"],
  education: ["admissions", "assessment", "students"],
  "law enforcement": ["policing", "risk prediction", "public safety"],
  "social media": ["content moderation", "recommendation", "minors"],
  "autonomous systems": ["robotics", "vehicles", "safety-critical"],
  "public services": ["benefits", "eligibility", "citizens"],
  other: [],
};
const GENERAL_TAGS = ["pilot", "vendor model", "generative AI"];

let form;
let step = 1;
const chips = { tags: [], dataSources: [], affectedGroups: [], regions: [] };
let saveTimer = null;

// The form limits sent by the server.
const L = limits();

// Reads the whole form into the same shape the API expects.
export function readCase() {
  const data = { mode: "case" };
  for (const name of TEXT_FIELDS) data[name] = form.elements[name].value.trim();
  data.domain = form.elements.domain.value;
  data.modelType = form.elements.modelType.value;
  for (const name of RADIO_FIELDS) data[name] = form.querySelector(`[name="${name}"]:checked`)?.value ?? "";
  data.sensitivity = [...form.querySelectorAll('[name="sensitivity"]:checked')].map((box) => box.value);
  for (const name of CHIP_FIELDS) data[name] = [...chips[name]];
  return data;
}

// Puts a case into the form (from a draft, a sample or a duplicated report).
function writeCase(data) {
  for (const name of TEXT_FIELDS) form.elements[name].value = data[name] ?? "";
  form.elements.domain.value = data.domain ?? "";
  form.elements.modelType.value = data.modelType ?? "";
  for (const name of RADIO_FIELDS) {
    for (const radio of form.querySelectorAll(`[name="${name}"]`)) radio.checked = radio.value === data[name];
  }
  for (const box of form.querySelectorAll('[name="sensitivity"]')) box.checked = (data.sensitivity ?? []).includes(box.value);
  for (const name of CHIP_FIELDS) {
    chips[name] = [...(data[name] ?? [])].slice(0, L.listItems ?? 10);
    renderChips(name);
  }
  updateCounters();
  renderSuggestions();
}

// Counts every character typed in a case, the same way as the server's 5,000 character limit.
function combinedLength(data) {
  return Object.values(data)
    .flat()
    .filter((v) => typeof v === "string")
    .reduce((sum, v) => sum + v.length, 0);
}

// Updates the "x of y characters" counters.
function updateCounters() {
  const maxima = { description: L.descriptionMax, trainingDataOrigin: L.freeTextMax, safeguards: L.freeTextMax };
  for (const [name, max] of Object.entries(maxima)) {
    const counter = form.querySelector(`[data-counter-for="${name}"]`);
    const length = form.elements[name].value.length;
    counter.textContent = `${length.toLocaleString("en-GB")} of ${max.toLocaleString("en-GB")} characters`;
    counter.classList.toggle("counter--over", length > max);
  }
  const total = combinedLength(readCase());
  const totalCounter = form.querySelector("[data-total-counter]");
  totalCounter.textContent = `Whole case: ${total.toLocaleString("en-GB")} of ${L.combinedCaseMax.toLocaleString("en-GB")} characters`;
  totalCounter.classList.toggle("counter--over", total > L.combinedCaseMax);
}

// ---------- Chip lists (tags, data sources, affected groups, regions) ----------

// Draws one chip list from its array.
function renderChips(name) {
  const list = form.querySelector(`[data-chips="${name}"] [data-chip-list]`);
  clear(list);
  chips[name].forEach((value, index) => {
    list.append(
      el(
        "li",
        { class: "chip" },
        el("span", {}, value),
        el(
          "button",
          { type: "button", class: "chip__remove", "aria-label": `Remove ${value}`, onclick: () => removeChip(name, index) },
          "×",
        ),
      ),
    );
  });
}

// Adds one value to a chip list, with the same limits as the server.
function addChip(name, raw) {
  const field = form.querySelector(`[data-chips="${name}"]`);
  const errorSlot = field.querySelector(`[data-error-for="${name}"]`);
  const value = raw.trim();
  errorSlot.textContent = "";
  if (!value) return false;
  const max = name === "tags" ? L.tagsMax : L.listItems;
  if (chips[name].length >= max) {
    errorSlot.textContent = `You can add up to ${max}.`;
    return false;
  }
  if (value.length > L.listItemMax) {
    errorSlot.textContent = `Each entry must be ${L.listItemMax} characters or fewer.`;
    return false;
  }
  if (chips[name].some((v) => v.toLowerCase() === value.toLowerCase())) {
    errorSlot.textContent = "That is already in the list.";
    return false;
  }
  chips[name].push(value);
  renderChips(name);
  renderSuggestions();
  scheduleSave();
  announce(`Added ${value}.`);
  return true;
}

// Removes one value from a chip list and keeps focus nearby.
function removeChip(name, index) {
  const [removed] = chips[name].splice(index, 1);
  renderChips(name);
  renderSuggestions();
  scheduleSave();
  announce(`Removed ${removed}.`);
  form.querySelector(`[data-chips="${name}"] [data-chip-input]`).focus();
}

// Connects the text box and Add button of each chip list.
function initChips() {
  for (const name of CHIP_FIELDS) {
    const field = form.querySelector(`[data-chips="${name}"]`);
    const input = field.querySelector("[data-chip-input]");
    input.maxLength = L.listItemMax;
    const add = () => {
      if (addChip(name, input.value)) input.value = "";
    };
    field.querySelector("[data-chip-add]").addEventListener("click", add);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        add();
      }
    });
  }
}

// Shows tag suggestions for the chosen domain that have not been added yet.
function renderSuggestions() {
  const box = form.querySelector("[data-chip-suggestions]");
  clear(box);
  const ideas = [...(TAG_SUGGESTIONS[form.elements.domain.value] ?? []), ...GENERAL_TAGS].filter((tag) => !chips.tags.includes(tag));
  for (const tag of ideas) {
    box.append(el("button", { type: "button", class: "suggestion", onclick: () => addChip("tags", tag) }, `+ ${tag}`));
  }
}

// ---------- Steps ----------

// Shows one step and updates the progress rail.
function goToStep(target, focusTitle = true) {
  step = Math.min(4, Math.max(1, target));
  for (const fieldset of form.querySelectorAll("[data-step]")) fieldset.hidden = Number(fieldset.dataset.step) !== step;
  for (const item of document.querySelectorAll("[data-rail-step]")) {
    const n = Number(item.dataset.railStep);
    item.classList.toggle("is-current", n === step);
    item.classList.toggle("is-done", n < step);
    const button = item.querySelector("button");
    if (n === step) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
  form.querySelector("[data-step-back]").hidden = step === 1;
  form.querySelector("[data-step-next]").hidden = step === 4;
  form.querySelector("[data-step-submit]").hidden = step !== 4;
  if (step === 4) renderReview();
  if (focusTitle) form.querySelector(`[data-step="${step}"] .step__title`).focus();
}

// Checks one text value against a length range. Returns an error message or "".
function lengthError(value, label, min, max, required) {
  if (!value) return required ? `Enter ${label}.` : "";
  if (value.length < min) return `${capitalise(label)} must be at least ${min} characters.`;
  if (value.length > max) return `${capitalise(label)} must be ${max} characters or fewer.`;
  return "";
}

// Checks the fields of one step, shows any errors and focuses the first. Returns true if fine.
function validateStep(n) {
  const data = readCase();
  const checks = {
    1: [
      ["title", lengthError(data.title, "a title", L.titleMin, L.titleMax, true)],
      ["domain", data.domain ? "" : "Choose a domain."],
      ["description", lengthError(data.description, "a description", L.descriptionMin, L.descriptionMax, true)],
    ],
    2: [
      ["trainingDataOrigin", lengthError(data.trainingDataOrigin, "the training data origin", 0, L.freeTextMax, false)],
      ["safeguards", lengthError(data.safeguards, "the existing safeguards", 0, L.freeTextMax, false)],
    ],
    3: [["scaleEstimate", lengthError(data.scaleEstimate, "the scale estimate", 0, L.freeTextMax, false)]],
    4: [["case", combinedLength(data) > L.combinedCaseMax ? `The whole case must be ${L.combinedCaseMax} characters or fewer.` : ""]],
  }[n];
  clearErrors(form);
  const problems = checks.filter(([, message]) => message);
  for (const [field, message] of problems) showFieldError(form, field, message);
  if (problems.length > 0) {
    form.querySelector(`[name="${problems[0][0]}"]`)?.focus();
    announce(`${problems.length} ${problems.length === 1 ? "field needs" : "fields need"} attention.`);
  }
  return problems.length === 0;
}

// Moves forward only if the earlier steps are complete.
function tryGoToStep(target) {
  for (let n = 1; n < target; n += 1) {
    if (!validateStep(n)) {
      goToStep(n, false);
      validateStep(n);
      return;
    }
  }
  goToStep(target);
}

// ---------- Review ----------

// Builds the review list: every field with an Edit link back to its step.
function renderReview() {
  const data = readCase();
  const domainLabel = form.elements.domain.selectedOptions[0]?.textContent ?? "";
  const rows = [
    ["Title", data.title, "title"],
    ["Domain", data.domain ? domainLabel : "", "domain"],
    ["Tags", data.tags.join(", "), "case-tags"],
    ["Description", data.description, "description", true],
    ["Model type", capitalise(data.modelType), "modelType"],
    ["Automation", capitalise(data.automation), "automation"],
    ["Data sources", data.dataSources.join(", "), "case-sources"],
    ["Data sensitivity", data.sensitivity.map(capitalise).join(", "), "sensitivity"],
    ["Training data origin", data.trainingDataOrigin, "trainingDataOrigin", true],
    ["Existing safeguards", data.safeguards, "safeguards", true],
    ["Affected groups", data.affectedGroups.join(", "), "case-groups"],
    ["Scope", capitalise(data.scope), "scope"],
    ["Reversibility", capitalise(data.reversibility === "partly" ? "partly reversible" : data.reversibility), "reversibility"],
    ["Regions", data.regions.join(", "), "case-regions"],
    ["Scale estimate", data.scaleEstimate, "scaleEstimate"],
  ];
  const list = el("dl", { class: "review__list" });
  for (const [label, value, target, human] of rows) {
    list.append(
      el(
        "div",
        { class: "review__row" },
        el("dt", {}, label),
        el("dd", { class: human && value ? "human-text" : value ? "" : "muted" }, value || "Not stated"),
        el("dd", { class: "review__edit" }, el("button", { type: "button", class: "link-button", onclick: () => editField(target), "aria-label": `Edit ${label.toLowerCase()}` }, "Edit")),
      ),
    );
  }
  clear(form.querySelector("[data-review]")).append(list);
  updateCounters();
}

// Goes back to the step holding a field and focuses it.
function editField(target) {
  const input = document.getElementById(target) ?? form.querySelector(`[name="${target}"]`);
  const stepNumber = Number(input.closest("[data-step]").dataset.step);
  goToStep(stepNumber, false);
  input.focus();
}

// ---------- Draft autosave ----------

// Saves the draft shortly after the user stops typing.
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 400);
}

// Writes the current form to localStorage.
function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ data: readCase(), step }));
    form.querySelector("[data-saved-note]").textContent = "Draft saved on this device.";
  } catch {
    // Storage may be full or blocked; the form still works.
  }
}

// Reads a saved draft, if there is one.
function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
  } catch {
    return null;
  }
}

// Deletes the saved draft (after a successful submit).
function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

// ---------- Samples ----------

// Fills the sample menu and connects it.
function initSamples() {
  const button = document.querySelector("[data-sample-button]");
  const menu = document.querySelector("[data-sample-menu]");
  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };
  for (const sample of samples) {
    menu.append(
      el(
        "button",
        {
          type: "button",
          class: "menu-item",
          onclick: () => {
            loadCaseIntoBuilder(sample.case);
            setOpen(false);
            announce(`Loaded the sample case: ${sample.label}.`);
          },
        },
        sample.label,
      ),
    );
  }
  button.addEventListener("click", () => setOpen(menu.hidden));
  document.addEventListener("click", (event) => {
    if (!button.contains(event.target) && !menu.contains(event.target)) setOpen(false);
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      button.focus();
    }
  });
}

// Fills the builder with a case (sample or duplicate) and shows the review step.
export function loadCaseIntoBuilder(data) {
  clearErrors(form);
  writeCase(data);
  saveDraft();
  goToStep(4);
}

// ---------- Submit ----------

// Sends the case. On success the draft is cleared and the progress view opens.
async function submit(event) {
  event.preventDefault();
  for (const n of [1, 2, 3, 4]) {
    if (!validateStep(n)) {
      goToStep(n, false);
      validateStep(n);
      return;
    }
  }
  const button = form.querySelector("[data-step-submit]");
  button.disabled = true;
  button.textContent = "Sending...";
  const { ok, status, data } = await apiRequest("POST", "/analyze", readCase());
  button.disabled = false;
  button.textContent = "Analyse this case";
  if (ok) {
    clearDraft();
    resetForm();
    location.hash = `#progress-${data.id}`;
    return;
  }
  if (status === 401) return location.assign("/login");
  if (status === 400 && data.field && FIELD_STEP[data.field]) {
    goToStep(FIELD_STEP[data.field], false);
    showFieldError(form, data.field, data.message);
    form.querySelector(`[name="${data.field}"]`)?.focus();
    return;
  }
  showAlert(form, data.message ?? "The case could not be sent. Try again.");
}

// Empties the form for the next case, keeping the default domain.
function resetForm() {
  writeCase({ domain: session.user?.default_domain ?? "" });
  goToStep(1, false);
  form.querySelector("[data-saved-note]").textContent = "";
}

// Connects the builder once, and restores a saved draft.
export function initCaseBuilder() {
  form = document.getElementById("case-form");
  form.elements.title.maxLength = L.titleMax;
  initChips();
  initSamples();
  form.addEventListener("input", () => {
    updateCounters();
    scheduleSave();
  });
  form.elements.domain.addEventListener("change", renderSuggestions);
  form.querySelector("[data-step-next]").addEventListener("click", () => tryGoToStep(step + 1));
  form.querySelector("[data-step-back]").addEventListener("click", () => goToStep(step - 1));
  for (const button of document.querySelectorAll("[data-goto-step]")) {
    button.addEventListener("click", () => {
      const target = Number(button.dataset.gotoStep);
      if (target <= step) goToStep(target);
      else tryGoToStep(target);
    });
  }
  form.addEventListener("submit", submit);
  const draft = readDraft();
  if (draft?.data) {
    writeCase(draft.data);
    goToStep(draft.step ?? 1, false);
    form.querySelector("[data-saved-note]").textContent = "Your saved draft was restored.";
  } else {
    resetForm();
  }
}

// Runs when the view is shown.
export function showCaseBuilder() {
  updateCounters();
}
