// The signed-in user, shared by the workspace modules.
export const session = { user: null };

// Shows the user's name (or email) in the account button.
export function showAccountName(user) {
  document.querySelector("[data-account-name]").textContent = user.name || user.email;
}
