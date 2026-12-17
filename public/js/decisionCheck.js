// Decision Check: describe a decision made by people and get its ethics analysis and verdict.
import { apiRequest } from "./api.js";
import { announce, clearErrors, el, limits, showAlert, showFieldError } from "./dom.js";
import { decisionSamples } from "./decisionSamples.js";

const L = limits();
let form;

// Updates the "x of 5,000 characters" counter.
function updateCounter() {
  const length = form.elements.description.value.length;
  const counter = form.querySelector('[data-counter-for="description"]');
  counter.textContent = `${length.toLocaleString("en-GB")} of ${L.decisionMax.toLocaleString("en-GB")} characters`;
  counter.classList.toggle("counter--over", length > L.decisionMax);
}

// Checks the form before sending. Returns { field, message } or null.
function formProblem(description) {
  if (!description) return { field: "description", message: "Describe the decision." };
  if (description.length < L.descriptionMin) return { field: "description", message: `Write at least ${L.descriptionMin} characters.` };
  if (description.length > L.decisionMax) return { field: "description", message: `Write ${L.decisionMax.toLocaleString("en-GB")} characters or fewer.` };
  return null;
}

// Sends the Decision Check and opens the progress view.
async function submit(event) {
  event.preventDefault();
  clearErrors(form);
  const description = form.elements.description.value.trim();
  const problem = formProblem(description);
  if (problem) {
    showFieldError(form, problem.field, problem.message);
    form.elements[problem.field].focus();
    return;
  }
  const body = {
    mode: "decision",
    status: form.querySelector('[name="status"]:checked')?.value,
    description,
    affected: form.elements.affected.value.trim(),
  };
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "Sending...";
  const { ok, status, data } = await apiRequest("POST", "/analyze", body);
  button.disabled = false;
  button.textContent = "Check this decision";
  if (ok) {
    form.reset();
    updateCounter();
    location.hash = `#progress-${data.id}`;
    return;
  }
  if (status === 401) return location.assign("/login");
  if (status === 400 && data.field && showFieldError(form, data.field, data.message)) return;
  showAlert(form, data.message ?? "The decision could not be sent. Try again.");
}

// Fills the form with a sample or a duplicated Decision Check.
export function loadDecisionCheck(caseData) {
  for (const radio of form.querySelectorAll('[name="status"]')) radio.checked = radio.value === caseData.status;
  form.elements.description.value = caseData.description ?? "";
  form.elements.affected.value = caseData.affected ?? "";
  updateCounter();
}

// Fills the sample menu: choosing a sample fills the form.
function initSamples() {
  const button = document.querySelector("[data-decision-sample-button]");
  const menu = document.querySelector("[data-decision-sample-menu]");
  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };
  for (const sample of decisionSamples) {
    const choose = () => {
      clearErrors(form);
      loadDecisionCheck(sample.case);
      setOpen(false);
      form.elements.description.focus();
      announce(`Loaded the sample case: ${sample.label}.`);
    };
    menu.append(el("button", { type: "button", class: "menu-item", onclick: choose }, sample.label));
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

// Connects the form once.
export function initDecisionCheck() {
  form = document.getElementById("decision-form");
  form.addEventListener("input", updateCounter);
  form.addEventListener("submit", submit);
  initSamples();
  updateCounter();
}

// Runs when the view is shown.
export function showDecisionCheck() {
  updateCounter();
}
