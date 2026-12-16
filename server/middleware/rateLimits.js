// Rate limits, built fresh for each app so every test starts with clean counters.
// The numbers come from environment variables (see config/limits.js and .env.example).
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { readRateLimits } from "../../config/limits.js";
import { normalizeEmail } from "../services/validators.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Builds one limiter with the shared settings and a friendly JSON reply.
function makeLimiter({ windowMs, limit, keyGenerator, skipSuccessfulRequests = false, message }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    skipSuccessfulRequests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: "rate_limited", message }),
  });
}

// Visitor's address, grouped the way the library recommends for IPv6.
function ipKey(req) {
  return ipKeyGenerator(req.ip);
}

// Creates every limiter the app uses.
export function createRateLimiters() {
  const limits = readRateLimits();
  return {
    // Counts only failed sign-ins, per address AND email, so one person's typos
    // never lock out the 19 other people on the same venue network.
    login: makeLimiter({
      windowMs: limits.loginWindowMinutes * MINUTE,
      limit: limits.loginFailures,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `${ipKey(req)}|${normalizeEmail(req.body?.email)}`,
      message: "Too many failed sign-in attempts. Wait a few minutes and try again.",
    }),
    signup: makeLimiter({
      windowMs: HOUR,
      limit: limits.signupsPerHour,
      keyGenerator: ipKey,
      message: "Too many accounts were created from this network. Try again later.",
    }),
    // Per signed-in user. Must run after requireAuth.
    analyses: makeLimiter({
      windowMs: HOUR,
      limit: limits.analysesPerHour,
      keyGenerator: (req) => `user:${req.user.id}`,
      message: "You have reached the hourly limit for analyses. Try again later.",
    }),
    reads: makeLimiter({
      windowMs: MINUTE,
      limit: limits.readsPerMinute,
      keyGenerator: (req) => `user:${req.user.id}`,
      message: "Too many requests. Slow down for a moment.",
    }),
    // Per signed-in user. Reading a large PDF takes real work, so uploads have their own limit.
    uploads: makeLimiter({
      windowMs: HOUR,
      limit: limits.uploadsPerHour,
      keyGenerator: (req) => `user:${req.user.id}`,
      message: "You have reached the hourly limit for uploads. Try again later.",
    }),
    contact: makeLimiter({
      windowMs: HOUR,
      limit: limits.contactPerHour,
      keyGenerator: ipKey,
      message: "Too many messages from this network. Try again later.",
    }),
  };
}
