// Dispute Check: describe a dispute in India, choose its kind, and get the issues and official routes.
import { apiRequest } from "./api.js";
import { clearErrors, limits, showAlert, showFieldError } from "./dom.js";

const L = limits();
let form;

// Updates the "x of 5,000 characters" counter.
function updateCounter() {
  const length = form.elements.description.value.length;
  const counter = form.querySelector('[data-counter-for="description"]');
  counter.textContent = `${length.toLocaleString("en-GB")} of ${L.disputeMax.toLocaleString("en-GB")} characters`;
  counter.classList.toggle("counter--over", length > L.disputeMax);
}

// Checks the form before sending. Returns { field, message } or null.
function formProblem(description) {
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
    disputeType: form.querySelector('[name="disputeType"]:checked')?.value,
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
  form.elements.description.value = caseData.description ?? "";
  form.elements.outcome.value = caseData.outcome ?? "";
  form.elements.acknowledged.checked = false;
  updateCounter();
}

// Connects the form once.
export function initDisputeCheck() {
  form = document.getElementById("dispute-form");
  form.addEventListener("input", updateCounter);
  form.addEventListener("submit", submit);
  updateCounter();
}

// Runs when the view is shown.
export function showDisputeCheck() {
  updateCounter();
}
