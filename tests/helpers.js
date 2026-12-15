// Shared test setup: each call gives a fresh app on its own temporary database.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../server/index.js";

// A long, non-placeholder secret so sessions are signed the same way as in production.
process.env.JWT_SECRET ??= "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz";

// Makes a temporary folder for one test database.
export function tempDatabasePath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ethos-test-"));
  return path.join(dir, "test.sqlite");
}

// Creates an app with an empty temporary database.
export function makeTestApp() {
  return createApp({ databasePath: tempDatabasePath() });
}

// Finds the session cookie in a response's Set-Cookie headers.
export function sessionCookie(res) {
  return (res.headers["set-cookie"] ?? []).find((c) => c.startsWith("ethos_session="));
}
