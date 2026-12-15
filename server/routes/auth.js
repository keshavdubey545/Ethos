// Accounts: sign up, sign in, sign out, current user and profile.
import express from "express";
import { hash, compare } from "bcryptjs";
import { emailExists, findUserWithPasswordByEmail, insertUser, updateUserProfile } from "../db/users.js";
import { normalizeEmail, validateProfile, validateRegistration } from "../services/validators.js";
import { clearSessionCookie, requireAuth, setSessionCookie } from "../middleware/requireAuth.js";
import { sendValidationError } from "../middleware/validate.js";

const BCRYPT_COST = 12;
const EMAIL_TAKEN_MESSAGE = "An account with this email already exists. Sign in instead.";
const WRONG_DETAILS_MESSAGE = "Email or password is incorrect.";

// A real bcrypt hash of a random password, made once. Comparing against it when the
// email is unknown makes that answer take as long as a wrong password, so timing
// does not reveal which emails have accounts.
let dummyHashPromise = null;
function dummyHash() {
  dummyHashPromise ??= hash(`no-such-user-${Math.random()}`, BCRYPT_COST);
  return dummyHashPromise;
}

// Shapes a user row for the browser. Never includes the password hash.
function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, default_domain: row.default_domain, created_at: row.created_at };
}

// Sends the 409 reply for an email that already has an account.
function sendEmailTaken(res) {
  return res.status(409).json({ error: "email_taken", field: "email", message: EMAIL_TAKEN_MESSAGE });
}

// Says whether a SQLite error is the UNIQUE rule on users.email.
function isUniqueEmailError(error) {
  return error?.code === "SQLITE_CONSTRAINT_UNIQUE" && String(error.message).includes("users.email");
}

// POST /api/auth/register: creates the account and signs the user in.
async function register(req, res, next) {
  try {
    const { value, error } = validateRegistration(req.body ?? {});
    if (error) return sendValidationError(res, error);
    const db = req.app.locals.db;
    // First check with a query, for a clear message...
    if (emailExists(db, value.email)) return sendEmailTaken(res);
    const passwordHash = await hash(value.password, BCRYPT_COST);
    try {
      const user = insertUser(db, { name: value.name, email: value.email, passwordHash });
      setSessionCookie(res, user.id, false);
      return res.status(201).json({ user: publicUser(user) });
    } catch (insertError) {
      // ...and the UNIQUE rule catches two sign-ups that arrive at the same moment.
      if (isUniqueEmailError(insertError)) return sendEmailTaken(res);
      throw insertError;
    }
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/login: checks the password and signs the user in.
async function login(req, res, next) {
  try {
    const body = req.body ?? {};
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const user = email ? findUserWithPasswordByEmail(req.app.locals.db, email) : undefined;
    // Always run one bcrypt comparison, whether or not the email exists.
    const matches = await compare(password, user ? user.password_hash : await dummyHash());
    if (!user || !matches) {
      return res.status(401).json({ error: "invalid_credentials", message: WRONG_DETAILS_MESSAGE });
    }
    setSessionCookie(res, user.id, body.remember === true);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/logout: clears the session cookie.
function logout(req, res) {
  clearSessionCookie(res);
  res.json({ signedOut: true });
}

// GET /api/auth/me: the signed-in user.
function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

// PUT /api/auth/profile: updates the display name and default domain.
function updateProfile(req, res) {
  const { value, error } = validateProfile(req.body ?? {});
  if (error) return sendValidationError(res, error);
  const merged = {
    name: "name" in value ? value.name : req.user.name,
    defaultDomain: "defaultDomain" in value ? value.defaultDomain : req.user.default_domain,
  };
  const user = updateUserProfile(req.app.locals.db, req.user.id, merged);
  res.json({ user: publicUser(user) });
}

// Builds the router. Rate limiters are passed in so each app has its own counters.
export function authRouter(limiters) {
  const router = express.Router();
  router.post("/register", limiters.signup, register);
  router.post("/login", limiters.login, login);
  router.post("/logout", logout);
  router.get("/me", requireAuth, me);
  router.put("/profile", requireAuth, updateProfile);
  // Warm up the dummy hash so the first unknown-email sign-in is not slower than later ones.
  dummyHash();
  return router;
}
