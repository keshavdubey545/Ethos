// Profile: email (read only), display name and default domain. The theme switch is in the form too.
import { apiRequest } from "./api.js";
import { clearErrors, showAlert, showFieldError } from "./dom.js";
import { session, showAccountName } from "./session.js";

let form;

// Fills the form from the signed-in user.
function fill() {
  const user = session.user ?? {};
  form.elements[0].value = user.email ?? "";
  form.elements.name.value = user.name ?? "";
  form.elements.default_domain.value = user.default_domain ?? "";
}

// Saves the profile and shows a short confirmation.
async function save(event) {
  event.preventDefault();
  clearErrors(form);
  const success = form.querySelector("[data-form-success]");
  success.textContent = "";
  const body = { name: form.elements.name.value.trim(), default_domain: form.elements.default_domain.value };
  const { ok, status, data } = await apiRequest("PUT", "/auth/profile", body);
  if (status === 401) return location.assign("/login");
  if (!ok) {
    if (!(data.field && showFieldError(form, data.field, data.message))) showAlert(form, data.message ?? "Your profile could not be saved.");
    return;
  }
  session.user = data.user;
  showAccountName(data.user);
  success.textContent = "Profile saved.";
}

// Connects the form once.
export function initProfile() {
  form = document.getElementById("profile-form");
  form.elements.name.maxLength = 100;
  form.addEventListener("submit", save);
}

// Runs when the view is shown.
export function showProfile() {
  fill();
  form.querySelector("[data-form-success]").textContent = "";
}
