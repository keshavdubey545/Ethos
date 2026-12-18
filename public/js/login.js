// Sign in and Create account on /login. The mode comes from ?mode=signup.
// Messages are set with textContent only, never innerHTML.
import { apiRequest } from "./api.js";

const PASSWORD_MIN_CHARS = 8;
const PASSWORD_MAX_BYTES = 72;
const NAME_MAX = 100;
const EMAIL_MAX = 254;

const forms = {
  signin: document.getElementById("signin-form"),
  signup: document.getElementById("signup-form"),
};

// Shows one form, marks its mode button, and keeps the address bar in step.
function setMode(mode, { focus = false } = {}) {
  for (const [name, form] of Object.entries(forms)) form.hidden = name !== mode;
  for (const button of document.querySelectorAll("[data-mode-button]")) {
    button.setAttribute("aria-pressed", String(button.dataset.modeButton === mode));
  }
  const url = new URL(location.href);
  if (mode === "signup") url.searchParams.set("mode", "signup");
  else url.searchParams.delete("mode");
  history.replaceState(null, "", url);
  if (focus) forms[mode].querySelector("input")?.focus();
}

// Switches mode and carries the typed email across, so nobody types it twice.
function switchModeKeepingEmail(toMode) {
  const fromMode = toMode === "signin" ? "signup" : "signin";
  const email = forms[fromMode].elements.email.value;
  setMode(toMode);
  forms[toMode].elements.email.value = email;
  forms[toMode].elements.password.focus();
}

// Clears all messages in a form.
function clearErrors(form) {
  for (const error of form.querySelectorAll("[data-error-for]")) error.textContent = "";
  for (const input of form.querySelectorAll("[aria-invalid]")) input.removeAttribute("aria-invalid");
  const alert = form.querySelector("[data-form-alert]");
  alert.hidden = true;
  alert.textContent = "";
}

// Shows a message under one field and marks the field as invalid.
function showFieldError(form, field, message) {
  const slot = form.querySelector(`[data-error-for="${field}"]`);
  const input = form.elements[field];
  if (!slot || !input) return showFormAlert(form, message);
  slot.textContent = message;
  input.setAttribute("aria-invalid", "true");
}

// Shows a message at the top of the form.
function showFormAlert(form, message) {
  const alert = form.querySelector("[data-form-alert]");
  alert.textContent = message;
  alert.hidden = false;
}

// The duplicate-email message, with a button that switches to Sign in and keeps the email.
function showEmailTaken(form) {
  const slot = form.querySelector('[data-error-for="email"]');
  slot.textContent = "An account with this email already exists. ";
  const link = document.createElement("button");
  link.type = "button";
  link.className = "link-button";
  link.textContent = "Sign in instead.";
  link.addEventListener("click", () => switchModeKeepingEmail("signin"));
  slot.append(link);
  form.elements.email.setAttribute("aria-invalid", "true");
}

// Same checks as the server, so most mistakes are caught before sending.
// Returns a list of { field, message }.
function checkSignup(values) {
  const errors = [];
  if (values.name.length > NAME_MAX) errors.push({ field: "name", message: `Name must be ${NAME_MAX} characters or fewer.` });
  if (!values.email) errors.push({ field: "email", message: "Enter your email address." });
  else if (values.email.length > EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.push({ field: "email", message: "Enter an email address like name@company.com." });
  }
  if ([...values.password].length < PASSWORD_MIN_CHARS) {
    errors.push({ field: "password", message: `Password must be at least ${PASSWORD_MIN_CHARS} characters.` });
  } else if (new TextEncoder().encode(values.password).length > PASSWORD_MAX_BYTES) {
    errors.push({ field: "password", message: "Password is too long. Use 72 bytes or fewer." });
  }
  if (values.confirm !== values.password) errors.push({ field: "confirm", message: "The passwords do not match." });
  return errors;
}

// Checks the sign-in form has something in both fields.
function checkSignin(values) {
  const errors = [];
  if (!values.email) errors.push({ field: "email", message: "Enter your email address." });
  if (!values.password) errors.push({ field: "password", message: "Enter your password." });
  return errors;
}

// Disables the submit button while a request is on its way.
function setBusy(form, busy, busyText) {
  const button = form.querySelector('[type="submit"]');
  button.disabled = busy;
  button.dataset.label ??= button.textContent;
  button.textContent = busy ? busyText : button.dataset.label;
}

// The workspace view to open after signing in. The home page links here with the chosen check after "#".
function startView() {
  return ["#dispute-check", "#decision-check"].includes(location.hash) ? location.hash : "#new-case";
}

// Handles the sign-up form.
async function submitSignup(event) {
  event.preventDefault();
  const form = forms.signup;
  clearErrors(form);
  const values = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    password: form.elements.password.value,
    confirm: form.elements.confirm.value,
  };
  const errors = checkSignup(values);
  if (errors.length > 0) {
    errors.forEach((e) => showFieldError(form, e.field, e.message));
    form.elements[errors[0].field].focus();
    return;
  }
  setBusy(form, true, "Creating account");
  const { ok, data } = await apiRequest("POST", "/auth/register", {
    name: values.name || undefined,
    email: values.email,
    password: values.password,
  });
  setBusy(form, false);
  if (ok) return location.assign(`/app${startView()}`);
  if (data.error === "email_taken") return showEmailTaken(form);
  if (data.field) return showFieldError(form, data.field, data.message);
  showFormAlert(form, data.message || "Something went wrong. Please try again.");
}

// Handles the sign-in form.
async function submitSignin(event) {
  event.preventDefault();
  const form = forms.signin;
  clearErrors(form);
  const values = { email: form.elements.email.value.trim(), password: form.elements.password.value };
  const errors = checkSignin(values);
  if (errors.length > 0) {
    errors.forEach((e) => showFieldError(form, e.field, e.message));
    form.elements[errors[0].field].focus();
    return;
  }
  setBusy(form, true, "Signing in");
  const { ok, data } = await apiRequest("POST", "/auth/login", {
    email: values.email,
    password: values.password,
    remember: form.elements.remember.checked,
  });
  setBusy(form, false);
  if (ok) return location.assign(`/app${startView()}`);
  showFormAlert(form, data.message || "Something went wrong. Please try again.");
}

// Show/hide buttons switch a password field between hidden and plain text.
function initRevealButtons() {
  for (const button of document.querySelectorAll("[data-reveal]")) {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.reveal);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Hide" : "Show";
      button.setAttribute("aria-pressed", String(show));
    });
  }
}

for (const button of document.querySelectorAll("[data-mode-button]")) {
  button.addEventListener("click", () => setMode(button.dataset.modeButton, { focus: true }));
}
forms.signup.addEventListener("submit", submitSignup);
forms.signin.addEventListener("submit", submitSignin);
initRevealButtons();
setMode(new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "signin");
