// Temporary workspace script until phase 4: only the Sign out button.
import { apiRequest } from "./api.js";

// Signs out and returns to the home page.
async function signOut() {
  await apiRequest("POST", "/auth/logout");
  location.assign("/");
}

document.querySelector("[data-sign-out]")?.addEventListener("click", signOut);
