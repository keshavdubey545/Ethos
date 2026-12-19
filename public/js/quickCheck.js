// Text Check: paste any text or upload a document, choose what it is, and analyse it.
import { apiRequest } from "./api.js";
import { announce, clearErrors, el, limits, showAlert, showFieldError } from "./dom.js";
import { session } from "./session.js";
import { textSamples } from "./textSamples.js";

const L = limits();
const ACCEPTED = [".pdf", ".docx", ".txt", ".md"];
const DEFAULT_UPLOAD_HINT = "Its text appears in the box below for you to check before you analyse. The file itself is not kept.";
let form;
let uploadedFileName = null; // the document the text came from, sent with the analysis

// Updates the "x of 15,000 characters" counter.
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

// Shows a line under the upload field.
function setUploadStatus(message) {
  form.querySelector("[data-upload-status]").textContent = message;
}

// Reads a file in the browser as base64 text (the part after "data:...;base64,").
function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Checks the chosen file in the browser first, so a wrong file is not sent at all. Returns a message or "".
function fileProblem(file) {
  const name = file.name.toLowerCase();
  if (!ACCEPTED.some((ext) => name.endsWith(ext))) return "Upload a PDF, Word (.docx) or text file (.txt, .md).";
  if (file.size === 0) return "This file is empty.";
  if (file.size > L.uploadMaxBytes) return `The file must be ${L.uploadMaxBytes / 1024 / 1024} MB or smaller.`;
  return "";
}

// Sends the chosen document to the server, which returns its text. The text fills the box.
async function upload() {
  clearErrors(form);
  const input = form.elements.file;
  const file = input.files[0];
  if (!file) return;
  const problem = fileProblem(file);
  if (problem) {
    showFieldError(form, "file", problem);
    input.value = "";
    return;
  }
  setUploadStatus(`Reading ${file.name}...`);
  input.disabled = true;
  const dataBase64 = await readAsBase64(file).catch(() => null);
  const { ok, status, data } = dataBase64 === null
    ? { ok: false, status: 0, data: { message: "The file could not be read in the browser." } }
    : await apiRequest("POST", "/documents/extract", { fileName: file.name, dataBase64 });
  input.disabled = false;
  input.value = "";
  if (status === 401) return location.assign("/login");
  if (!ok) {
    setUploadStatus(DEFAULT_UPLOAD_HINT);
    showFieldError(form, "file", data.message ?? "The file could not be read. Try again.");
    return;
  }
  uploadedFileName = data.fileName;
  form.elements.text.value = data.text;
  updateCounter();
  const kept = data.truncated ? ` It was ${data.characters.toLocaleString("en-GB")} characters, so only the first ${L.quickCheckMax.toLocaleString("en-GB")} are in the box.` : "";
  setUploadStatus(`Read ${data.fileName}.${kept} Check the text below, edit it if needed, then analyse.`);
  form.elements.text.focus();
}

// Sends the Text Check and opens the progress view.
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
    fileName: uploadedFileName ?? undefined,
  };
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "Sending...";
  const { ok, status, data } = await apiRequest("POST", "/analyze", body);
  button.disabled = false;
  button.textContent = "Analyse";
  if (ok) {
    form.reset();
    uploadedFileName = null;
    setUploadStatus(DEFAULT_UPLOAD_HINT);
    form.elements.domain.value = session.user?.default_domain ?? "";
    updateCounter();
    location.hash = `#progress-${data.id}`;
    return;
  }
  if (status === 401) return location.assign("/login");
  if (status === 400 && data.field && showFieldError(form, data.field, data.message)) return;
  showAlert(form, data.message ?? "The text could not be sent. Try again.");
}

// Fills the Text Check with a duplicated report's text.
export function loadQuickCheck(caseData) {
  form.elements.text.value = caseData.text ?? "";
  uploadedFileName = caseData.fileName ?? null;
  setUploadStatus(uploadedFileName ? `Text from ${uploadedFileName}.` : DEFAULT_UPLOAD_HINT);
  for (const radio of form.querySelectorAll('[name="contentType"]')) radio.checked = radio.value === caseData.contentType;
  form.elements.domain.value = caseData.domain ?? "";
  updateCounter();
}

// Fills the sample menu: choosing a sample fills the form.
function initSamples() {
  const button = document.querySelector("[data-text-sample-button]");
  const menu = document.querySelector("[data-text-sample-menu]");
  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };
  for (const sample of textSamples) {
    const choose = () => {
      clearErrors(form);
      loadQuickCheck(sample.case);
      setOpen(false);
      form.elements.text.focus();
      announce(`Loaded the sample text: ${sample.label}.`);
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
export function initQuickCheck() {
  form = document.getElementById("quick-form");
  form.elements.domain.value = session.user?.default_domain ?? "";
  form.addEventListener("input", updateCounter);
  form.elements.file.addEventListener("change", upload);
  form.addEventListener("submit", submit);
  initSamples();
  updateCounter();
}

// Runs when the view is shown.
export function showQuickCheck() {
  updateCounter();
}
