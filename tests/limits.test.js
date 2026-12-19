// Tests 29 and 30: rate limits from the environment, and the shared Gemini queue.
import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { ApiError } from "@google/genai";
import { AiTimeoutError, MOCK_NOTICES, ModelBusyError, createLlm, createTimeBudget, isDailyLimit, retryDelayMs } from "../server/services/llm.js";
import { disputeSamples } from "../public/js/disputeSamples.js";
import { makeLiveApp, makeTestApp, quickCheck, signedInAgent, stubClient, waitForReport } from "./helpers.js";

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
});

// A 429 error in the shape the SDK throws: the status, and the JSON reply body as the message.
function rateLimitError(quotaId, retryDelay) {
  const body = {
    error: {
      code: 429,
      status: "RESOURCE_EXHAUSTED",
      details: [
        { "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId }] },
        ...(retryDelay ? [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay }] : []),
      ],
    },
  };
  return new ApiError({ message: JSON.stringify(body), status: 429 });
}

// A 503 error: the model is overloaded.
function busyError() {
  return new ApiError({ message: JSON.stringify({ error: { code: 503, status: "UNAVAILABLE" } }), status: 503 });
}

// Signs up one account from the test's single address.
function signUp(app, n) {
  return request(app).post("/api/auth/register").send({ email: `person${n}@example.com`, password: "correct horse battery" });
}

describe("29. Rate limits", () => {
  it("follow the environment values", async () => {
    process.env.RATE_SIGNUPS_PER_HOUR = "2";
    const app = makeTestApp();
    expect((await signUp(app, 1)).status).toBe(201);
    expect((await signUp(app, 2)).status).toBe(201);
    const third = await signUp(app, 3);
    expect(third.status).toBe(429);
    expect(third.body.error).toBe("rate_limited");
  });

  it("let 20 people sign up from one address with the defaults", async () => {
    delete process.env.RATE_SIGNUPS_PER_HOUR;
    const app = makeTestApp();
    for (let n = 1; n <= 20; n += 1) expect((await signUp(app, n)).status).toBe(201);
  }, 120_000);

  it("limit analyses per user per hour from the environment", async () => {
    process.env.RATE_ANALYSES_PER_HOUR = "1";
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const first = await agent.post("/api/analyze").send(quickCheck());
    await waitForReport(agent, first.body.id);
    const second = await agent.post("/api/analyze").send(quickCheck());
    expect(second.status).toBe(429);
    expect(second.body.error).toBe("rate_limited");
  });
});

describe("30. Gemini queue (stub client)", () => {
  const request1 = { systemInstruction: "s", prompt: "p", schema: {} };

  it("never sends more than GEMINI_MAX_RPM calls in one window", async () => {
    const client = stubClient(() => "{}");
    const llm = createLlm({ client, model: "stub-model", maxRpm: 2, windowMs: 300 });
    const waits = [];
    const hooks = { onWaiting: (w) => waits.push(w) };
    await Promise.all([1, 2, 3, 4, 5].map(() => llm.generate(request1, createTimeBudget(), hooks)));
    const times = client.calls.map((c) => c.at);
    expect(times).toHaveLength(5);
    // Any three calls in a row must span at least one window.
    for (let i = 2; i < times.length; i += 1) expect(times[i] - times[i - 2]).toBeGreaterThanOrEqual(295);
    expect(waits).toContain(true);
  });

  it("retries a per-minute 429 once, after the delay the API suggests", async () => {
    let calls = 0;
    const client = stubClient(() => {
      calls += 1;
      if (calls === 1) throw rateLimitError("GenerateRequestsPerMinutePerProjectPerModel-FreeTier", "0.2s");
      return '{"ok":true}';
    });
    const llm = createLlm({ client, model: "stub-model", maxRpm: 100 });
    const started = Date.now();
    const text = await llm.generate(request1, createTimeBudget());
    expect(text).toBe('{"ok":true}');
    expect(calls).toBe(2);
    expect(client.calls[1].at - client.calls[0].at).toBeGreaterThanOrEqual(195);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("does not retry a second per-minute 429", async () => {
    const client = stubClient(() => {
      throw rateLimitError("GenerateRequestsPerMinutePerProjectPerModel-FreeTier", "0.05s");
    });
    const llm = createLlm({ client, model: "stub-model", maxRpm: 100 });
    await expect(llm.generate(request1, createTimeBudget())).rejects.toMatchObject({ status: 429 });
    expect(client.calls).toHaveLength(2);
  });

  it("gives a labelled mock report when the daily limit is reached", async () => {
    const { app, client } = makeLiveApp(() => {
      throw rateLimitError("GenerateRequestsPerDayPerProjectPerModel-FreeTier");
    });
    const agent = await signedInAgent(app);
    const start = await agent.post("/api/analyze").send(quickCheck());
    const done = await waitForReport(agent, start.body.id);
    expect(client.calls.map((c) => c.layer).sort()).toEqual([1, 2, 3, 4]); // each step asked once, no retry
    expect(done.report.source).toBe("mock");
    expect(done.report.notice).toBe(MOCK_NOTICES.dailyLimit);
    expect(done.report.notice).toMatch(/^Basic report: today's limit/);
  });

  it("reads the delay and the kind of limit from the error", () => {
    expect(retryDelayMs(rateLimitError("X-PerMinute", "17s"))).toBe(17_000);
    expect(isDailyLimit(rateLimitError("GenerateRequestsPerDayPerProjectPerModel-FreeTier"))).toBe(true);
    expect(isDailyLimit(rateLimitError("GenerateRequestsPerMinutePerProjectPerModel-FreeTier", "1s"))).toBe(false);
  });

  it("starts the report's time limit only when the first call is sent", () => {
    const budget = createTimeBudget({ layerTimeoutMs: 40_000, totalMs: 10 });
    expect(budget.deadline).toBeNull();
    expect(budget.callTimeoutMs()).toBe(40_000);
    budget.start();
    expect(budget.callTimeoutMs()).toBeLessThanOrEqual(10);
  });

  it("times out a call that takes too long", async () => {
    const client = stubClient(() => new Promise(() => {}));
    const llm = createLlm({ client, model: "stub-model", maxRpm: 100 });
    const budget = createTimeBudget({ layerTimeoutMs: 50, totalMs: 1000 });
    await expect(llm.generate(request1, budget)).rejects.toBeInstanceOf(AiTimeoutError);
  });
});

describe("Overloaded model (503)", () => {
  const request1 = { systemInstruction: "s", prompt: "p", schema: {} };

  it("waits longer each time and uses the answer when the model recovers", async () => {
    const waits = [];
    let calls = 0;
    const client = stubClient(() => {
      calls += 1;
      if (calls <= 3) throw busyError();
      return '{"ok":true}';
    });
    const llm = createLlm({ client, model: "stub-model", maxRpm: 100, sleep: async (ms) => waits.push(ms) });
    expect(await llm.generate(request1, createTimeBudget())).toBe('{"ok":true}');
    expect(waits).toEqual([5_000, 15_000, 30_000]);
  });

  it("stops early when the next wait would pass the report's deadline", async () => {
    const client = stubClient(() => {
      throw busyError();
    });
    const llm = createLlm({ client, model: "stub-model", maxRpm: 100, sleep: async () => {} });
    await expect(llm.generate(request1, createTimeBudget({ totalMs: 1000 }))).rejects.toBeInstanceOf(ModelBusyError);
    expect(client.calls).toHaveLength(1);
  });

  it("gives a mock that says the model is busy, after four calls for each step and no more, in every mode", async () => {
    const description = "A company plans to keep a safety problem secret from its customers until next year.";
    const bodies = [
      quickCheck(),
      { mode: "decision", status: "considering", description },
      { mode: "dispute", ...disputeSamples[0].case, acknowledged: true },
    ];
    for (const body of bodies) {
      const { app, client } = makeLiveApp(() => {
        throw busyError();
      }, { sleep: async () => {} });
      const agent = await signedInAgent(app);
      const start = await agent.post("/api/analyze").send(body);
      expect(start.status).toBe(202);
      const done = await waitForReport(agent, start.body.id);
      // A dispute or decision is one step; an AI-system report starts four steps together.
      expect(client.calls.length).toBeLessThanOrEqual(body.mode === "quick" ? 16 : 4);
      expect(client.calls.length).toBeGreaterThanOrEqual(4);
      expect(done.report.source).toBe("mock");
      expect(done.report.notice).toBe(MOCK_NOTICES.busy);
    }
  });
});

describe("Thinking level", () => {
  // Builds an llm whose fake client remembers the config of the request it was sent.
  function recordingLlm(seen) {
    const client = { models: { generateContent: async ({ config }) => { seen.push(config); return { text: "{}" }; } } };
    return createLlm({ client, model: "test-model", sleep: async () => {} });
  }
  const request = { systemInstruction: "x", prompt: "y", schema: { type: "object" } };

  it("sends GEMINI_THINKING_LEVEL, in capitals, when it is set", async () => {
    process.env.GEMINI_THINKING_LEVEL = "low";
    const seen = [];
    await recordingLlm(seen).generate(request, createTimeBudget());
    expect(seen[0].thinkingConfig).toEqual({ thinkingLevel: "LOW" });
  });

  it("sends no thinking setting when it is not set", async () => {
    delete process.env.GEMINI_THINKING_LEVEL;
    const seen = [];
    await recordingLlm(seen).generate(request, createTimeBudget());
    expect(seen[0].thinkingConfig).toBeUndefined();
  });
});
