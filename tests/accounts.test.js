// Tests 1 to 10 from the build prompt: accounts, sessions and input safety.
import { describe, it, expect, afterEach, inject } from "vitest";
import request from "supertest";
import { createApp } from "../server/index.js";
import { insertUser } from "../server/db/users.js";
import { freshDbName, makeTestApp, readyTestApp, sessionCookie } from "./helpers.js";

const PASSWORD = "correct horse battery";

// Signs a new user up through the API and returns the response.
function register(app, email = "ana@example.com", extra = {}) {
  return request(app).post("/api/auth/register").send({ email, password: PASSWORD, ...extra });
}

describe("1. Sign up", () => {
  it("signs the user in and sets an httpOnly cookie", async () => {
    const agent = request.agent(makeTestApp());
    const res = await agent.post("/api/auth/register").send({ name: "Ana", email: "ana@example.com", password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Ana", email: "ana@example.com" });
    expect(res.body.user.password_hash).toBeUndefined();
    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("ana@example.com");
  });
});

describe("2. Duplicate email", () => {
  it("returns 409 for the same email in different case and spacing, and leaves the first account unchanged", async () => {
    const app = makeTestApp();
    const first = await register(app, "ana@example.com", { name: "First" });
    const second = await request(app)
      .post("/api/auth/register")
      .send({ name: "Second", email: "  ANA@Example.COM ", password: "a different password" });
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({ error: "email_taken", field: "email" });
    expect(second.body.message).toBe("An account with this email already exists. Sign in instead.");

    const db = app.locals.db;
    const rows = await db.collection("users").find({}, { projection: { name: 1, email: 1 } }).toArray();
    expect(rows).toEqual([{ _id: first.body.user.id, name: "First", email: "ana@example.com" }]);
    const login = await request(app).post("/api/auth/login").send({ email: "ana@example.com", password: PASSWORD });
    expect(login.status).toBe(200);
  });
});

describe("3. Database constraint", () => {
  it("blocks a duplicate even without the route's own check", async () => {
    const app = await readyTestApp();
    const db = app.locals.db;
    await insertUser(db, { name: null, email: "dup@example.com", passwordHash: "x" });
    await expect(insertUser(db, { name: null, email: "dup@example.com", passwordHash: "y" })).rejects.toMatchObject({ code: 11000 });
  });

  it("keeps accounts when the server restarts against the same database", async () => {
    const dbName = freshDbName();
    const first = makeTestApp({ dbName });
    await register(first, "kept@example.com");
    await first.locals.close();
    const restarted = makeTestApp({ dbName });
    const login = await request(restarted).post("/api/auth/login").send({ email: "kept@example.com", password: PASSWORD });
    expect(login.status).toBe(200);
  });
});

describe("4. Wrong details", () => {
  it("gives identical 401 replies for an unknown email and a wrong password", async () => {
    const app = makeTestApp();
    await register(app);
    const unknown = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: PASSWORD });
    const wrong = await request(app).post("/api/auth/login").send({ email: "ana@example.com", password: "wrong password!" });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect(unknown.body.message).toBe("Email or password is incorrect.");
    expect(sessionCookie(unknown)).toBeUndefined();
  });
});

describe("5. Remember me", () => {
  it("changes the cookie lifetime from 1 day to 30 days", async () => {
    const app = makeTestApp();
    await register(app);
    const short = await request(app).post("/api/auth/login").send({ email: "ana@example.com", password: PASSWORD });
    const long = await request(app).post("/api/auth/login").send({ email: "ana@example.com", password: PASSWORD, remember: true });
    expect(sessionCookie(short)).toMatch(/Max-Age=86400;/);
    expect(sessionCookie(long)).toMatch(/Max-Age=2592000;/);
  });
});

describe("6. Profile", () => {
  it("saves name and default domain, and refuses an email change", async () => {
    const agent = request.agent(makeTestApp());
    await agent.post("/api/auth/register").send({ email: "ana@example.com", password: PASSWORD });
    const update = await agent.put("/api/auth/profile").send({ name: "Ana B", default_domain: "hiring" });
    expect(update.status).toBe(200);
    expect(update.body.user).toMatchObject({ name: "Ana B", default_domain: "hiring" });

    // Sending only one field keeps the other.
    await agent.put("/api/auth/profile").send({ default_domain: "finance" });
    const changeEmail = await agent.put("/api/auth/profile").send({ email: "new@example.com" });
    expect(changeEmail.status).toBe(400);
    expect(changeEmail.body.field).toBe("email");

    const me = await agent.get("/api/auth/me");
    expect(me.body.user).toMatchObject({ name: "Ana B", default_domain: "finance", email: "ana@example.com" });
  });
});

describe("7. Protected routes", () => {
  it("return 401 without a session", async () => {
    const app = makeTestApp();
    const checks = [
      request(app).get("/api/auth/me"),
      request(app).put("/api/auth/profile").send({ name: "x" }),
      request(app).get("/api/reports"),
      request(app).post("/api/analyze").send({}),
      request(app).post("/api/knowledge/search").send({ query: "fairness" }),
    ];
    for (const res of await Promise.all(checks)) expect(res.status).toBe(401);
  });

  it("refuse a tampered session cookie", async () => {
    const res = await request(makeTestApp()).get("/api/auth/me").set("Cookie", "ethos_session=not.a.real.token");
    expect(res.status).toBe(401);
  });
});

describe("8. Production secret", () => {
  const saved = { env: process.env.NODE_ENV, secret: process.env.JWT_SECRET };
  afterEach(() => {
    process.env.NODE_ENV = saved.env;
    process.env.JWT_SECRET = saved.secret;
  });

  it("refuses to start with a placeholder JWT secret", () => {
    process.env.NODE_ENV = "production";
    for (const secret of ["change-me", "", "short"]) {
      process.env.JWT_SECRET = secret;
      expect(() => createApp({ mongoUri: inject("mongoUri"), dbName: freshDbName() })).toThrow(/JWT_SECRET/);
    }
  });

  it("starts with a real secret", () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "a-real-secret-that-is-long-enough-0123456789";
    expect(() => createApp({ mongoUri: inject("mongoUri"), dbName: freshDbName() })).not.toThrow();
  });

  it("refuses to start in production without MONGODB_URI", () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "a-real-secret-that-is-long-enough-0123456789";
    const savedUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    try {
      expect(() => createApp({ dbName: freshDbName() })).toThrow(/MONGODB_URI/);
    } finally {
      if (savedUri !== undefined) process.env.MONGODB_URI = savedUri;
    }
  });
});

describe("9. Input limits", () => {
  it("name: 100 characters pass, 101 fail", async () => {
    const app = makeTestApp();
    expect((await register(app, "a@example.com", { name: "n".repeat(100) })).status).toBe(201);
    const res = await register(app, "b@example.com", { name: "n".repeat(101) });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe("name");
  });

  it("email: 254 characters pass, 255 fail", async () => {
    const app = makeTestApp();
    const domain = "@example.com";
    expect((await register(app, "e".repeat(254 - domain.length) + domain)).status).toBe(201);
    const res = await register(app, "f".repeat(255 - domain.length) + domain);
    expect(res.status).toBe(400);
    expect(res.body.field).toBe("email");
  });

  it("password: 8 characters pass, 7 fail; 72 bytes pass, 73 fail", async () => {
    const app = makeTestApp();
    const send = (email, password) => request(app).post("/api/auth/register").send({ email, password });
    expect((await send("p1@example.com", "12345678")).status).toBe(201);
    expect((await send("p2@example.com", "1234567")).status).toBe(400);
    // "é" is 2 bytes in UTF-8, so 36 of them make exactly 72 bytes.
    expect((await send("p3@example.com", "é".repeat(36))).status).toBe(201);
    const tooLong = await send("p4@example.com", "é".repeat(36) + "a");
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.field).toBe("password");
  });

  it("default domain must come from the list", async () => {
    const agent = request.agent(makeTestApp());
    await agent.post("/api/auth/register").send({ email: "ana@example.com", password: PASSWORD });
    expect((await agent.put("/api/auth/profile").send({ default_domain: "hiring" })).status).toBe(200);
    expect((await agent.put("/api/auth/profile").send({ default_domain: "astrology" })).status).toBe(400);
  });

  it("control characters are stripped from names", async () => {
    const res = await register(makeTestApp(), "c@example.com", { name: "An\u0000a\u001B" });
    expect(res.body.user.name).toBe("Ana");
  });

  it("bodies over 100kb are refused (only the upload route allows more)", async () => {
    const res = await register(makeTestApp(), "big@example.com", { name: "x".repeat(110 * 1024) });
    expect(res.status).toBe(413);
  });
});

describe("10. JSON only", () => {
  it("refuses a state-changing request whose body is not JSON", async () => {
    const app = makeTestApp();
    const asText = await request(app).post("/api/auth/register").set("Content-Type", "text/plain").send("email=a@b.com");
    const asForm = await request(app).post("/api/auth/login").type("form").send({ email: "a@b.com", password: "x" });
    expect(asText.status).toBe(415);
    expect(asForm.status).toBe(415);
  });

  it("refuses state-changing requests from another origin", async () => {
    const res = await request(makeTestApp())
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: "a@b.com", password: "x" });
    expect(res.status).toBe(403);
  });
});

describe("Pages and sessions", () => {
  it("signed-in visitors skip /login, see 'Open workspace', and can open /app", async () => {
    const agent = request.agent(makeTestApp());
    await agent.post("/api/auth/register").send({ email: "ana@example.com", password: PASSWORD });
    const login = await agent.get("/login");
    expect(login.status).toBe(303);
    expect(login.headers.location).toBe("/app#new-case");
    const home = await agent.get("/");
    expect(home.text).toContain(">Open workspace<");
    // Signed in, the header has no "Sign in" link to show and no sign-up button.
    expect(home.text).toMatch(/<a class="site-nav__link" href="\/login" hidden>/);
    expect(home.text).toContain('<a class="button button--primary" href="/app">Open workspace</a>');
    expect((await agent.get("/app")).status).toBe(200);
  });

  it("signed-out visitors are sent from /app to /login", async () => {
    const res = await request(makeTestApp()).get("/app");
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe("/login");
  });

  it("sign out clears the cookie", async () => {
    const agent = request.agent(makeTestApp());
    await agent.post("/api/auth/register").send({ email: "ana@example.com", password: PASSWORD });
    const out = await agent.post("/api/auth/logout");
    expect(sessionCookie(out)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });
});
