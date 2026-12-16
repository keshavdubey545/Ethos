// Sessions: a signed token (JWT) holding only the user id, kept in an httpOnly cookie.
// httpOnly means page scripts cannot read it, so injected script cannot steal it.
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { findUserById } from "../db/users.js";

export const SESSION_COOKIE = "ethos_session";
const DAY_MS = 24 * 60 * 60 * 1000;
const PLACEHOLDER_SECRETS = ["", "change-me", "changeme", "secret", "placeholder", "your-secret-here", "jwt_secret"];

// In development without a JWT_SECRET, a random one is made per run (sessions end on restart).
let developmentSecret = null;

// Says whether a secret is missing, a known placeholder, or too short to be safe.
export function isPlaceholderSecret(secret) {
  const value = (secret ?? "").trim();
  return PLACEHOLDER_SECRETS.includes(value.toLowerCase()) || value.length < 32;
}

// Throws in production when JWT_SECRET is missing or a placeholder, so the server refuses to start.
export function assertSafeJwtSecret() {
  if (process.env.NODE_ENV === "production" && isPlaceholderSecret(process.env.JWT_SECRET)) {
    throw new Error("JWT_SECRET is missing or a placeholder. Set a long random value before starting in production.");
  }
}

// Returns the secret used to sign session tokens.
function jwtSecret() {
  if (!isPlaceholderSecret(process.env.JWT_SECRET)) return process.env.JWT_SECRET;
  developmentSecret ??= crypto.randomBytes(48).toString("hex");
  return developmentSecret;
}

// Signs the user in: creates a token and puts it in the cookie.
// "Remember me" keeps it for 30 days, otherwise 1 day.
export function setSessionCookie(res, userId, remember) {
  const days = remember ? 30 : 1;
  const token = jwt.sign({ sub: String(userId) }, jwtSecret(), { expiresIn: `${days}d` });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: days * DAY_MS,
    path: "/",
  });
}

// Signs the user out by clearing the cookie.
export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

// Reads the cookie and returns the signed-in user, or null if there is no valid session.
export async function readSessionUser(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, jwtSecret());
    return (await findUserById(req.app.locals.db, String(payload.sub))) ?? null;
  } catch {
    // Expired, tampered with, or signed with an old secret: treat as signed out.
    return null;
  }
}

// Lets the request through only with a valid session, and puts the user on req.user.
export async function requireAuth(req, res, next) {
  try {
    const user = await readSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: "unauthorised", message: "Please sign in." });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
