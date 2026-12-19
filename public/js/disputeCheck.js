// Dispute Check: describe a dispute in India, choose its kind, and get the issues and official routes.
import { apiRequest } from "./api.js";
import { announce, clearErrors, el, limits, showAlert, showFieldError } from "./dom.js";
import { disputeSamples } from "./disputeSamples.js";

const L = limits();
let form;

// Updates the "x of 5,000 characters" counter.
function updateCounter() {
  const length = form.elements.description.value.length;
  const counter = form.querySelector('[data-counter-for="description"]');
  counter.textContent = `${length.toLocaleString("en-GB")} of ${L.disputeMax.toLocaleString("en-GB")} characters`;
  counter.classList.toggle("counter--over", length > L.disputeMax);
}

// The kind of dispute that is ticked.
function chosenType() {
  return form.querySelector('[name="disputeType"]:checked')?.value;
}

// Shows the list of crimes only when "Crime or loss" is ticked.
function updateCrimeField() {
  form.querySelector("[data-crime-field]").hidden = chosenType() !== "crime";
}

// Checks the form before sending. Returns { field, message } or null.
function formProblem(description) {
  if (chosenType() === "crime" && !form.elements.crimeCategory.value) return { field: "crimeCategory", message: "Choose the kind of crime or loss." };
  if (!description) return { field: "description", message: "Describe what happened." };
  if (description.length < L.descriptionMin) return { field: "description", message: `Write at least ${L.descriptionMin} characters.` };
  if (description.length > L.disputeMax) return { field: "description", message: `Write ${L.disputeMax.toLocaleString("en-GB")} characters or fewer.` };
  if (!form.elements.acknowledged.checked) return { field: "acknowledged", message: "Confirm that you understand this is not legal advice." };
  return null;
}

// Sends the Dispute Check and opens the progress view.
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
    mode: "dispute",
    disputeType: chosenType(),
    crimeCategory: chosenType() === "crime" ? form.elements.crimeCategory.value : undefined,
    description,
    outcome: form.elements.outcome.value.trim(),
    acknowledged: true,
  };
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "Sending...";
  const { ok, status, data } = await apiRequest("POST", "/analyze", body);
  button.disabled = false;
  button.textContent = "Check this dispute";
  if (ok) {
    form.reset();
    updateCrimeField();
    updateCounter();
    location.hash = `#progress-${data.id}`;
    return;
  }
  if (status === 401) return location.assign("/login");
  if (status === 400 && data.field && showFieldError(form, data.field, data.message)) return;
  showAlert(form, data.message ?? "The dispute could not be sent. Try again.");
}

// Fills the form with a duplicated Dispute Check. The person confirms the notice again.
export function loadDisputeCheck(caseData) {
  for (const radio of form.querySelectorAll('[name="disputeType"]')) radio.checked = radio.value === caseData.disputeType;
  form.elements.crimeCategory.value = caseData.crimeCategory ?? "";
  updateCrimeField();
  form.elements.description.value = caseData.description ?? "";
  form.elements.outcome.value = caseData.outcome ?? "";
  form.elements.acknowledged.checked = false;
  updateCounter();
}

// Fills the sample menu: choosing a sample fills the form. The person still ticks the notice.
function initSamples() {
  const button = document.querySelector("[data-dispute-sample-button]");
  const menu = document.querySelector("[data-dispute-sample-menu]");
  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };
  for (const sample of disputeSamples) {
    const choose = () => {
      clearErrors(form);
      loadDisputeCheck(sample.case);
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
export function initDisputeCheck() {
  form = document.getElementById("dispute-form");
  form.addEventListener("input", updateCounter);
  form.addEventListener("change", updateCrimeField);
  form.addEventListener("submit", submit);
  initSamples();
  updateCounter();
}

// Runs when the view is shown.
export function showDisputeCheck() {
  updateCrimeField();
  updateCounter();
}
