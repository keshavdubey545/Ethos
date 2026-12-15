// Quick Check: paste any text, choose what it is, and analyse it.
import { apiRequest } from "./api.js";
import { clearErrors, limits, showAlert, showFieldError } from "./dom.js";
import { session } from "./session.js";

const L = limits();
let form;

// Updates the "x of 5,000 characters" counter.
function updateCounter() {
  const length = form.elements.text.value.length;
  const counter = form.querySelector('[data-counter-for="text"]');
  counter.textContent = `${length.toLocaleString("en-GB")} of ${L.quickCheckMax.toLocaleString("en-GB")} characters`;
  counter.classList.toggle("counter--over", length > L.quickCheckMax);
}

// Checks the text before sending. Returns an error message or "".
function textError(text) {
  if (!text) return "Enter the text to analyse.";
  if (text.length < L.descriptionMin) return `The text must be at least ${L.descriptionMin} characters.`;
  if (text.length > L.quickCheckMax) return `The text must be ${L.quickCheckMax.toLocaleString("en-GB")} characters or fewer.`;
  return "";
}

// Sends the Quick Check and opens the progress view.
async function submit(event) {
  event.preventDefault();
  clearErrors(form);
  const text = form.elements.text.value.trim();
  const problem = textError(text);
  if (problem) {
    showFieldError(form, "text", problem);
    form.elements.text.focus();
    return;
  }
  const body = {
    mode: "quick",
    text,
    contentType: form.querySelector('[name="contentType"]:checked')?.value,
    domain: form.elements.domain.value,
  };
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "Sending...";
  const { ok, status, data } = await apiRequest("POST", "/analyze", body);
  button.disabled = false;
  button.textContent = "Analyse";
  if (ok) {
    form.reset();
    form.elements.domain.value = session.user?.default_domain ?? "";
    updateCounter();
    location.hash = `#progress-${data.id}`;
    return;
  }
  if (status === 401) return location.assign("/login");
  if (status === 400 && data.field && showFieldError(form, data.field, data.message)) return;
  showAlert(form, data.message ?? "The text could not be sent. Try again.");
}

// Fills the Quick Check with a duplicated report's text.
export function loadQuickCheck(caseData) {
  form.elements.text.value = caseData.text ?? "";
  for (const radio of form.querySelectorAll('[name="contentType"]')) radio.checked = radio.value === caseData.contentType;
  form.elements.domain.value = caseData.domain ?? "";
  updateCounter();
}

// Connects the form once.
export function initQuickCheck() {
  form = document.getElementById("quick-form");
  form.elements.domain.value = session.user?.default_domain ?? "";
  form.addEventListener("input", updateCounter);
  form.addEventListener("submit", submit);
  updateCounter();
}

// Runs when the view is shown.
export function showQuickCheck() {
  updateCounter();
}
