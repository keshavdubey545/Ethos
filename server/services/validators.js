// Checks and cleans everything a visitor sends. The browser forms use the same limits,
// but the server never trusts the browser, so every rule is enforced again here.
import { CRIME_CATEGORY_IDS, DISPUTE_TYPE_IDS } from "../../config/disputes.js";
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

// --- Analysis input: Quick Check and the full case builder ---

export const CONTENT_TYPES = { "ai-output": "AI output", "project-idea": "Project idea", article: "Article", policy: "Policy" };
export const CASE_CHOICES = {
  modelType: ["classifier", "generative", "recommender", "computer vision", "reinforcement learning", "other"],
  automation: ["human in the loop", "human on the loop", "fully automated"],
  sensitivity: ["personal", "biometric", "health", "financial", "children's", "public"],
  scope: ["individual", "group", "societal"],
  reversibility: ["reversible", "partly", "irreversible"],
};

// Cleans a required or optional piece of text with a length range. Returns { value } or { error }.
function cleanText(raw, label, { min = 0, max = inputLimits.freeTextMax, required = false } = {}) {
  if (raw === undefined || raw === null || raw === "") {
    return required ? { error: `Enter ${label}.` } : { value: "" };
  }
  if (typeof raw !== "string") return { error: `${capitalise(label)} must be text.` };
  const value = stripControlChars(raw).trim();
  if (required && value.length === 0) return { error: `Enter ${label}.` };
  if (value.length > 0 && value.length < min) return { error: `${capitalise(label)} must be at least ${min} characters.` };
  if (value.length > max) return { error: `${capitalise(label)} must be ${max} characters or fewer.` };
  return { value };
}

// Capitalises the first letter, for error messages.
function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Cleans a list of short texts: at most 10 items of 100 characters, no blanks or repeats.
function cleanList(raw, label, maxItems = inputLimits.listItems) {
  if (raw === undefined || raw === null) return { value: [] };
  if (!Array.isArray(raw)) return { error: `${capitalise(label)} must be a list.` };
  if (raw.length > maxItems) return { error: `${capitalise(label)} can have at most ${maxItems} items.` };
  const value = [];
  for (const item of raw) {
    if (typeof item !== "string") return { error: `Each item in ${label} must be text.` };
    const clean = stripControlChars(item).trim();
    if (clean.length > inputLimits.listItemMax) return { error: `Each item in ${label} must be ${inputLimits.listItemMax} characters or fewer.` };
    if (clean && !value.includes(clean)) value.push(clean);
  }
  return { value };
}

// Checks an optional single choice against its allowed values.
function cleanChoice(raw, label, allowed) {
  if (raw === undefined || raw === null || raw === "") return { value: "" };
  if (!allowed.includes(raw)) return { error: `Choose ${label} from the list.` };
  return { value: raw };
}

// Validates a Quick Check. Returns { value } or { error: { field, message } }.
function validateQuickCheck(body) {
  const text = cleanText(body.text, "the text to analyse", { min: inputLimits.descriptionMin, max: inputLimits.quickCheckMax, required: true });
  if (text.error) return { error: { field: "text", message: text.error } };
  if (!(body.contentType in CONTENT_TYPES)) return { error: { field: "contentType", message: "Choose a content type from the list." } };
  const domain = cleanDomain(body.domain);
  if (domain.error) return { error: { field: "domain", message: domain.error } };
  const firstLine = text.value.split("\n")[0];
  const title = firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine;
  const fileName = cleanText(body.fileName, "the file name", { max: inputLimits.fileNameMax });
  if (fileName.error) return { error: { field: "file", message: fileName.error } };
  const caseData = { mode: "quick", contentType: body.contentType, domain: domain.value, text: text.value };
  // The name of the uploaded document the text came from, kept so the report can show it.
  if (fileName.value) caseData.fileName = fileName.value;
  return {
    value: {
      mode: "quick",
      fileName: fileName.value || null,
      title: title.length >= inputLimits.titleMin ? title : `Text Check: ${CONTENT_TYPES[body.contentType]}`,
      domain: domain.value,
      contentType: body.contentType,
      inputText: text.value,
      case: caseData,
    },
  };
}

// The fields of the full case, in the order they appear in the case builder.
const CASE_TEXT_FIELDS = [
  ["title", "a title", { min: inputLimits.titleMin, max: inputLimits.titleMax, required: true }],
  ["description", "a description", { min: inputLimits.descriptionMin, max: inputLimits.descriptionMax, required: true }],
  ["trainingDataOrigin", "the training data origin", {}],
  ["safeguards", "the existing safeguards", {}],
  ["scaleEstimate", "the scale estimate", {}],
];
const CASE_LIST_FIELDS = [["tags", "tags"], ["dataSources", "data sources"], ["affectedGroups", "affected groups"], ["regions", "regions"]];
const CASE_CHOICE_FIELDS = [["modelType", "a model type"], ["automation", "a level of automation"], ["scope", "a scope"], ["reversibility", "reversibility"]];

// Counts every character the user typed in a case, for the 5,000 character combined limit.
function combinedLength(caseData) {
  return Object.values(caseData)
    .flat()
    .filter((v) => typeof v === "string")
    .reduce((sum, v) => sum + v.length, 0);
}

// Validates a full case from the case builder. Returns { value } or { error: { field, message } }.
function validateFullCase(body) {
  const caseData = { mode: "case" };
  for (const [field, label, options] of CASE_TEXT_FIELDS) {
    const result = cleanText(body[field], label, options);
    if (result.error) return { error: { field, message: result.error } };
    caseData[field] = result.value;
  }
  if (!body.domain) return { error: { field: "domain", message: "Choose a domain." } };
  const domain = cleanDomain(body.domain);
  if (domain.error) return { error: { field: "domain", message: domain.error } };
  caseData.domain = domain.value;
  for (const [field, label] of CASE_LIST_FIELDS) {
    const result = cleanList(body[field], label, field === "tags" ? inputLimits.tagsMax : inputLimits.listItems);
    if (result.error) return { error: { field, message: result.error } };
    caseData[field] = result.value;
  }
  for (const [field, label] of CASE_CHOICE_FIELDS) {
    const result = cleanChoice(body[field], label, CASE_CHOICES[field]);
    if (result.error) return { error: { field, message: result.error } };
    caseData[field] = result.value;
  }
  const sensitivity = cleanList(body.sensitivity, "data sensitivity");
  if (sensitivity.error) return { error: { field: "sensitivity", message: sensitivity.error } };
  if (sensitivity.value.some((s) => !CASE_CHOICES.sensitivity.includes(s))) {
    return { error: { field: "sensitivity", message: "Choose data sensitivity from the list." } };
  }
  caseData.sensitivity = sensitivity.value;
  if (combinedLength(caseData) > inputLimits.combinedCaseMax) {
    return { error: { field: "case", message: `The whole case must be ${inputLimits.combinedCaseMax} characters or fewer.` } };
  }
  return {
    value: { mode: "case", title: caseData.title, domain: caseData.domain, contentType: null, inputText: caseData.description, case: caseData },
  };
}

// Validates a Dispute Check: the kind of dispute, what happened, the outcome wanted, and the
// person's confirmation that they understand it is not legal advice.
function validateDispute(body) {
  if (!DISPUTE_TYPE_IDS.includes(body.disputeType)) return { error: { field: "disputeType", message: "Choose the kind of dispute from the list." } };
  const isCrime = body.disputeType === "crime";
  const crimeCategory = body.crimeCategory || "other";
  if (isCrime && !CRIME_CATEGORY_IDS.includes(crimeCategory)) return { error: { field: "crimeCategory", message: "Choose the kind of crime from the list." } };
  const description = cleanText(body.description, "what happened", { min: inputLimits.descriptionMin, max: inputLimits.disputeMax, required: true });
  if (description.error) return { error: { field: "description", message: description.error } };
  const outcome = cleanText(body.outcome, "the outcome you want");
  if (outcome.error) return { error: { field: "outcome", message: outcome.error } };
  if (body.acknowledged !== true) return { error: { field: "acknowledged", message: "Confirm that you understand this is not legal advice." } };
  const firstLine = description.value.split("\n")[0];
  const title = firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine;
  const caseData = { mode: "dispute", disputeType: body.disputeType, ...(isCrime ? { crimeCategory } : {}), description: description.value, outcome: outcome.value };
  return {
    value: {
      mode: "dispute",
      title: title.length >= inputLimits.titleMin ? title : "Dispute Check",
      domain: null,
      contentType: null,
      inputText: description.value,
      case: caseData,
    },
  };
}

// Validates a Decision Check: the decision, who it affects, and whether it has been made yet.
function validateDecision(body) {
  if (!["considering", "made"].includes(body.status)) return { error: { field: "status", message: "Say whether the decision has been made or is being considered." } };
  const description = cleanText(body.description, "the decision", { min: inputLimits.descriptionMin, max: inputLimits.decisionMax, required: true });
  if (description.error) return { error: { field: "description", message: description.error } };
  const affected = cleanText(body.affected, "who is affected");
  if (affected.error) return { error: { field: "affected", message: affected.error } };
  const firstLine = description.value.split("\n")[0];
  const title = firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine;
  const caseData = { mode: "decision", status: body.status, description: description.value, affected: affected.value };
  return {
    value: {
      mode: "decision",
      title: title.length >= inputLimits.titleMin ? title : "Decision Check",
      domain: null,
      contentType: null,
      inputText: description.value,
      case: caseData,
    },
  };
}

// Validates the body of POST /api/analyze: a Quick Check, a full case, a Dispute Check or a Decision Check.
export function validateAnalysisInput(body) {
  if (body?.mode === "quick") return validateQuickCheck(body);
  if (body?.mode === "case") return validateFullCase(body);
  if (body?.mode === "dispute") return validateDispute(body);
  if (body?.mode === "decision") return validateDecision(body);
  return { error: { field: "mode", message: "Send mode \"quick\", \"case\", \"dispute\" or \"decision\"." } };
}

// Writes a case as plain labelled text for the CASE block. Empty fields are left out.
export function caseToText(caseData) {
  if (caseData.mode === "quick") {
    const lines = [`Content type: ${CONTENT_TYPES[caseData.contentType]}`];
    if (caseData.domain) lines.push(`Domain: ${caseData.domain}`);
    if (caseData.fileName) lines.push(`Uploaded file: ${caseData.fileName}`);
    return `${lines.join("\n")}\n\nText:\n${caseData.text}`;
  }
  const rows = [
    ["Title", caseData.title],
    ["Domain", caseData.domain],
    ["Tags", caseData.tags.join(", ")],
    ["Model type", caseData.modelType],
    ["Automation", caseData.automation],
    ["Data sources", caseData.dataSources.join(", ")],
    ["Data sensitivity", caseData.sensitivity.join(", ")],
    ["Training data origin", caseData.trainingDataOrigin],
    ["Existing safeguards", caseData.safeguards],
    ["Affected groups", caseData.affectedGroups.join(", ")],
    ["Scope", caseData.scope],
    ["Reversibility", caseData.reversibility],
    ["Regions", caseData.regions.join(", ")],
    ["Scale estimate", caseData.scaleEstimate],
  ];
  const lines = rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
  return `${lines.join("\n")}\n\nDescription:\n${caseData.description}`;
}

// Validates the contact form. Returns { value } or { error: { field, message } }.
export function validateContact(body) {
  const name = cleanText(body.name, "your name", { max: inputLimits.nameMax, required: true });
  if (name.error) return { error: { field: "name", message: name.error } };
  const email = normalizeEmail(body.email);
  const badEmail = emailError(email);
  if (badEmail) return { error: { field: "email", message: badEmail } };
  const company = cleanText(body.company, "the company name", { max: inputLimits.nameMax });
  if (company.error) return { error: { field: "company", message: company.error } };
  const message = cleanText(body.message, "a message", { min: inputLimits.contactMessageMin, max: inputLimits.contactMessageMax, required: true });
  if (message.error) return { error: { field: "message", message: message.error } };
  return { value: { name: name.value, email, company: company.value, message: message.value } };
}

// Validates a knowledge search question. Returns { value } or { error: { field, message } }.
export function validateSearchQuery(body) {
  const query = cleanText(body.query, "a question", { min: inputLimits.searchQueryMin, max: inputLimits.freeTextMax, required: true });
  if (query.error) return { error: { field: "query", message: query.error } };
  return { value: query.value };
}
