// Every tunable number in one place. Values that may differ between a laptop and a
// host come from environment variables; the rest are fixed product limits.
import "dotenv/config";

// Reads a whole number from the environment, falling back to a default.
function intFromEnv(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) ? value : fallback;
}

// Reads a decimal number from the environment, falling back to a default.
function floatFromEnv(name, fallback) {
  const value = Number.parseFloat(process.env[name] ?? "");
  return Number.isFinite(value) ? value : fallback;
}

// Form and API input limits. The browser forms use the same numbers.
export const inputLimits = {
  titleMin: 3,
  titleMax: 120,
  descriptionMin: 10,
  descriptionMax: 3000,
  // Room for the text of an uploaded document, which the person reviews before analysing.
  quickCheckMax: 15000,
  combinedCaseMax: 5000,
  disputeMax: 5000,
  decisionMax: 5000,
  listItems: 10,
  listItemMax: 100,
  freeTextMax: 500,
  tagsMax: 10,
  contactMessageMin: 10,
  contactMessageMax: 1000,
  searchQueryMin: 3,
  nameMax: 100,
  emailMax: 254,
  passwordMinChars: 8,
  passwordMaxBytes: 72, // bcrypt ignores anything past 72 bytes
  bodyLimit: "100kb",
  // Uploads: the file itself, and the JSON body that carries it as base64 (about a third larger).
  uploadMaxBytes: 5 * 1024 * 1024,
  uploadBodyLimit: "8mb",
  fileNameMax: 200,
};

// Rate limits, read when the app is built so tests can change them.
// Defaults suit 20 people signing up from one venue network, all sharing one IP address.
export function readRateLimits() {
  return {
    loginFailures: intFromEnv("RATE_LOGIN_FAILURES", 10),
    loginWindowMinutes: intFromEnv("RATE_LOGIN_WINDOW_MIN", 15),
    signupsPerHour: intFromEnv("RATE_SIGNUPS_PER_HOUR", 60),
    analysesPerHour: intFromEnv("RATE_ANALYSES_PER_HOUR", 10),
    readsPerMinute: intFromEnv("RATE_READS_PER_MIN", 120),
    uploadsPerHour: intFromEnv("RATE_UPLOADS_PER_HOUR", 30),
    contactPerHour: intFromEnv("RATE_CONTACT_PER_HOUR", 5),
  };
}

// Knowledge base and retrieval settings, shown on /about/technology.
export const ragSettings = {
  maxPassageWords: 400,
  overlapWords: 40,
  topK: 5,
  vectorThreshold: floatFromEnv("RAG_VECTOR_THRESHOLD", 0.35),
  keywordThreshold: floatFromEnv("RAG_KEYWORD_THRESHOLD", 0.04),
};

// Analysis engine timing and the free-tier Gemini allowance.
export const engineSettings = {
  // Thinking models can take over 40 seconds on a large JSON answer, so each step gets 90.
  layerTimeoutMs: 90_000,
  // Five steps: the whole report gets six minutes from its first call.
  reportTimeoutMs: 360_000,
  pollIntervalMs: 1500,
  pollMaxMs: 390_000,
  geminiMaxRpm: intFromEnv("GEMINI_MAX_RPM", 5),
  geminiDailyLimit: intFromEnv("GEMINI_DAILY_LIMIT", 20),
  // true when the Gemini key belongs to a Cloud project with billing. Changes the data-use notice.
  geminiPaidTier: process.env.GEMINI_PAID_TIER === "true",
  reportsKeptPerUser: 100,
};
