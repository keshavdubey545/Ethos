// /contact: sends the pilot enquiry form to POST /api/contact and shows the result.
import { apiRequest } from "./api.js";
import { clearErrors, showAlert, showFieldError } from "./dom.js";

const form = document.querySelector("[data-contact-form]");

// Reads the form, sends it, and shows either field errors or the thank-you message.
async function send(event) {
  event.preventDefault();
  clearErrors(form);
  const button = form.querySelector('[type="submit"]');
  const body = Object.fromEntries(["name", "email", "company", "message", "website"].map((name) => [name, form.elements[name].value]));
  button.disabled = true;
  const { ok, status, data } = await apiRequest("POST", "/contact", body);
  button.disabled = false;
  if (ok) {
    form.hidden = true;
    const done = document.querySelector("[data-contact-done]");
    done.hidden = false;
    done.focus();
    return;
  }
  if (status === 429) return showAlert(form, "Too many messages from this network. Please try again later, or email us.");
  if (data.field && showFieldError(form, data.field, data.message)) {
    form.elements[data.field]?.focus();
    return;
  }
  showAlert(form, data.message ?? "The message could not be sent. Please try again.");
}

if (form) form.addEventListener("submit", send);
