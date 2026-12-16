// Sends generation requests to Gemini. Everything provider-specific about generation lives here.
// One shared queue keeps every call under GEMINI_MAX_RPM, because a free key allows only a few per minute.
import { GoogleGenAI } from "@google/genai";
import { engineSettings } from "../../config/limits.js";

const MINUTE_MS = 60_000;
// Used when a per-minute 429 reply does not say how long to wait.
const DEFAULT_RETRY_DELAY_MS = 30_000;

// Thrown when the daily allowance is used up. The engine then gives a labelled mock report.
export class DailyLimitError extends Error {
  constructor() {
    super("Today's AI limit has been reached.");
    this.name = "DailyLimitError";
  }
}

// Thrown when a call, or the whole report, runs out of time.
export class AiTimeoutError extends Error {
  constructor(message = "The AI model took too long to answer.") {
    super(message);
    this.name = "AiTimeoutError";
  }
}

// Waits for the given number of milliseconds.
function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Rejects with AiTimeoutError if the promise has not settled in time.
export function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new AiTimeoutError()), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Reads the wait Google suggests in a 429 reply body, written like "retryDelay": "17s".
export function retryDelayMs(error) {
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(String(error?.message ?? ""));
  return match ? Math.ceil(Number(match[1]) * 1000) : DEFAULT_RETRY_DELAY_MS;
}

// A 429 reply names the quota that ran out. Daily quotas have "PerDay" in their id.
export function isDailyLimit(error) {
  return error?.status === 429 && /PerDay/i.test(String(error?.message ?? ""));
}

// Reads GEMINI_TEMPERATURE. Returns undefined when it is not set, so no temperature is sent.
function temperatureFromEnv() {
  const value = Number.parseFloat(process.env.GEMINI_TEMPERATURE ?? "");
  return Number.isFinite(value) ? value : undefined;
}

// Reads GEMINI_THINKING_LEVEL (minimal, low, medium, high), or undefined when it is not set,
// so models that do not think are sent nothing extra.
function thinkingLevelFromEnv() {
  const value = (process.env.GEMINI_THINKING_LEVEL ?? "").trim().toUpperCase();
  return value || undefined;
}

// A time budget for one report. The 300 second total starts only when its first call is sent,
// so time spent waiting in the queue before that does not count.
export function createTimeBudget({ layerTimeoutMs = engineSettings.layerTimeoutMs, totalMs = engineSettings.reportTimeoutMs } = {}) {
  let deadline = null;
  return {
    start() {
      deadline ??= Date.now() + totalMs;
    },
    get deadline() {
      return deadline;
    },
    // Time allowed for the next call: 90 seconds, or less if the report is nearly out of time.
    callTimeoutMs() {
      if (deadline === null) return layerTimeoutMs;
      const left = deadline - Date.now();
      if (left <= 0) throw new AiTimeoutError("The report ran out of time.");
      return Math.min(layerTimeoutMs, left);
    },
  };
}

// Creates the generation client and its queue. Options override the environment,
// which tests use to pass a stub client, a small limit and a short window.
export function createLlm(options = {}) {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL;
  const maxRpm = options.maxRpm ?? engineSettings.geminiMaxRpm;
  const windowMs = options.windowMs ?? MINUTE_MS;
  const sleep = options.sleep ?? defaultSleep;
  let client = options.client ?? null;
  const sentAt = []; // send times of recent calls, oldest first
  let queue = Promise.resolve(); // each caller waits for the one before it

  // True when both a key (or test client) and a model name are set.
  function isConfigured() {
    return Boolean(model && (client || apiKey));
  }

  // Builds the SDK client the first time it is needed.
  function getClient() {
    client ??= new GoogleGenAI({ apiKey });
    return client;
  }

  // Waits until one more call fits in the per-minute window, then books it.
  // Throws if the slot would only come after the report's deadline.
  async function waitForRoom(deadline, onWaiting) {
    let waited = false;
    for (;;) {
      const now = Date.now();
      while (sentAt.length > 0 && now - sentAt[0] >= windowMs) sentAt.shift();
      if (sentAt.length < maxRpm) {
        sentAt.push(now);
        if (waited) onWaiting(false);
        return;
      }
      const freeAt = sentAt[0] + windowMs;
      if (deadline !== null && freeAt > deadline) throw new AiTimeoutError("The report ran out of time while waiting.");
      if (!waited) onWaiting(true);
      waited = true;
      await sleep(freeAt - now);
    }
  }

  // Joins the queue so callers are served in the order they arrived.
  function takeSlot(deadline, onWaiting) {
    const turn = queue.then(() => waitForRoom(deadline, onWaiting));
    queue = turn.catch(() => {});
    return turn;
  }

  // Sends one request and returns the reply text.
  async function sendOnce({ systemInstruction, prompt, schema }, timeoutMs) {
    const config = {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      abortSignal: AbortSignal.timeout(timeoutMs),
    };
    const temperature = temperatureFromEnv();
    if (temperature !== undefined) config.temperature = temperature;
    // Less thinking means a faster answer; a lower level keeps each step inside its time limit.
    const thinkingLevel = thinkingLevelFromEnv();
    if (thinkingLevel !== undefined) config.thinkingConfig = { thinkingLevel };
    const response = await withTimeout(getClient().models.generateContent({ model, contents: prompt, config }), timeoutMs);
    return response.text ?? "";
  }

  // Asks the model for JSON that matches the schema and returns the raw reply text.
  // A per-minute 429 is retried once after the suggested delay. A daily 429 throws DailyLimitError.
  // hooks.onWaiting(true|false) reports queue waits; hooks.onSend() runs for every request sent.
  async function generate(request, budget, hooks = {}) {
    const onWaiting = hooks.onWaiting ?? (() => {});
    const onSend = hooks.onSend ?? (() => {});
    for (let attempt = 1; ; attempt += 1) {
      await takeSlot(budget.deadline, onWaiting);
      budget.start();
      onSend();
      try {
        return await sendOnce(request, budget.callTimeoutMs());
      } catch (error) {
        if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new AiTimeoutError();
        if (error?.status !== 429) throw error;
        if (isDailyLimit(error)) throw new DailyLimitError();
        if (attempt > 1) throw error;
        const delay = retryDelayMs(error);
        if (budget.deadline !== null && Date.now() + delay > budget.deadline) throw new AiTimeoutError();
        await sleep(delay);
      }
    }
  }

  return { isConfigured, generate, modelName: model ?? null };
}
