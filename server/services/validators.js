// Checks and cleans everything a visitor sends. The browser forms use the same limits,
// but the server never trusts the browser, so every rule is enforced again here.
import { inputLimits } from "../../config/limits.js";

export const DOMAINS = [
  "healthcare",
  "finance",
  "hiring",
  "education",
  "law enforcement",
  "social media",
  "autonomous systems",
  "public services",
  "other",
];

// Removes control characters (invisible codes such as NUL or escape), keeping tabs and line breaks.
export function stripControlChars(text) {
  return String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "");
}

// Normalises an email so the same address always looks the same:
// NFKC turns look-alike characters into their plain form, then trim and lowercase.
// Register and login both use this one function.
export function normalizeEmail(raw) {
  return stripControlChars(String(raw ?? "")).normalize("NFKC").trim().toLowerCase();
}

// Checks an already-normalised email. Returns an error message or null.
export function emailError(email) {
  if (!email) return "Enter your email address.";
  if (email.length > inputLimits.emailMax) return `Email must be ${inputLimits.emailMax} characters or fewer.`;
  // A light check: something@something.something, no spaces. The real test is whether mail arrives.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter an email address like name@company.com.";
  return null;
}

// Checks a new password. bcrypt only reads the first 72 bytes, so longer ones are refused
// rather than silently cut short.
export function passwordError(password) {
  if (typeof password !== "string" || password.length === 0) return "Enter a password.";
  if ([...password].length < inputLimits.passwordMinChars) {
    return `Password must be at least ${inputLimits.passwordMinChars} characters.`;
  }
  if (Buffer.byteLength(password, "utf8") > inputLimits.passwordMaxBytes) {
    return "Password is too long. Use 72 bytes or fewer (about 72 plain letters, fewer with accents or symbols).";
  }
  return null;
}

// Cleans an optional display name. Returns { value } or { error }.
export function cleanName(raw) {
  if (raw === undefined || raw === null) return { value: null };
  if (typeof raw !== "string") return { error: "Name must be text." };
  const value = stripControlChars(raw).trim();
  if (value.length > inputLimits.nameMax) return { error: `Name must be ${inputLimits.nameMax} characters or fewer.` };
  return { value: value || null };
}

// Cleans an optional default domain, which must be one of the listed domains.
export function cleanDomain(raw) {
  if (raw === undefined || raw === null || raw === "") return { value: null };
  if (!DOMAINS.includes(raw)) return { error: "Choose a domain from the list." };
  return { value: raw };
}

// Validates a sign-up body. Returns { value } or { error: { field, message } }.
export function validateRegistration(body) {
  const name = cleanName(body.name);
  if (name.error) return { error: { field: "name", message: name.error } };
  const email = normalizeEmail(body.email);
  const badEmail = emailError(email);
  if (badEmail) return { error: { field: "email", message: badEmail } };
  const badPassword = passwordError(body.password);
  if (badPassword) return { error: { field: "password", message: badPassword } };
  return { value: { name: name.value, email, password: body.password } };
}

// Validates a profile update. Email is not accepted: it cannot be changed.
// Only the fields that were sent are returned, so a missing field keeps its old value.
export function validateProfile(body) {
  if ("email" in body) return { error: { field: "email", message: "Email cannot be changed." } };
  const value = {};
  if ("name" in body) {
    const name = cleanName(body.name);
    if (name.error) return { error: { field: "name", message: name.error } };
    value.name = name.value;
  }
  if ("default_domain" in body) {
    const domain = cleanDomain(body.default_domain);
    if (domain.error) return { error: { field: "default_domain", message: domain.error } };
    value.defaultDomain = domain.value;
  }
  return { value };
}
