// Phase 1 checks: Appendix files, pages, partials, theme script order, security headers, contrast.
import fs from "node:fs";
import { describe, it, expect } from "vitest";
import request from "supertest";
import { makeTestApp } from "./helpers.js";
import { pages } from "../server/routes/pages.js";
import { checkContrast } from "../scripts/checkContrast.js";
import { frameworks, euDatesForTier } from "../config/frameworks.js";

const app = makeTestApp();
const knowledgeFiles = [
  "nist-ai-rmf.md",
  "eu-ai-act.md",
  "altai.md",
  "unesco-recommendation.md",
  "oecd-ai-principles.md",
  "ieee-7000.md",
  "normative-ethical-theories.md",
];

describe("Appendix files", () => {
  it("the seven knowledge files together contain 37 ## headings", () => {
    const headings = knowledgeFiles
      .map((file) => fs.readFileSync(`knowledge/${file}`, "utf8"))
      .flatMap((text) => text.split("\n").filter((line) => line.startsWith("## ")));
    expect(headings).toHaveLength(37);
  });

  it("frameworks.js has six frameworks and the high tier has two EU dates", () => {
    expect(frameworks).toHaveLength(6);
    const high = euDatesForTier("high", new Date("2026-12-15"));
    expect(high.map((entry) => entry.date)).toEqual(["2027-12-02", "2028-08-02"]);
    expect(high.every((entry) => entry.inEffect === false)).toBe(true);
  });
});

describe("Pages", () => {
  it("every public page returns 200 with a unique title", async () => {
    const titles = [];
    // /app is the signed-in workspace, so a visitor is redirected; it is tested in accounts.test.js.
    for (const page of pages.filter((p) => p.route !== "/app")) {
      const res = await request(app).get(page.route);
      expect(res.status, page.route).toBe(200);
      titles.push(res.text.match(/<title>(.*?)<\/title>/)[1]);
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("the theme script loads before any stylesheet", async () => {
    const res = await request(app).get("/");
    const themeAt = res.text.indexOf('src="/js/theme-init.js"');
    const firstStylesheet = res.text.indexOf('rel="stylesheet"');
    expect(themeAt).toBeGreaterThan(-1);
    expect(themeAt).toBeLessThan(firstStylesheet);
  });

  it("partials are filled in, including nested ones", async () => {
    const res = await request(app).get("/");
    expect(res.text).not.toContain("{{");
    expect(res.text).toContain('class="site-header"');
    expect(res.text).toContain('class="site-footer"');
    expect(res.text).toContain('class="wordmark__name">Ethos<');
    expect(res.text).toContain("AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.");
  });

  it("unknown pages get the styled 404 page; unknown API routes get JSON (401 signed out, 404 signed in)", async () => {
    const page = await request(app).get("/no-such-page");
    expect(page.status).toBe(404);
    expect(page.text).toContain("We could not find that page.");
    const stranger = await request(app).get("/api/no-such-route");
    expect(stranger.status).toBe(401);
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({ email: "nf@example.com", password: "long enough password" });
    const signedIn = await agent.get("/api/no-such-route");
    expect(signedIn.status).toBe(404);
    expect(signedIn.body.error).toBe("not_found");
  });

  it("health check answers ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.body).toEqual({ status: "ok" });
  });

  it("fonts are served from the self-hosted packages", async () => {
    const res = await request(app).get("/fonts/archivo/wdth.css");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Archivo Variable");
  });
});

describe("Security headers", () => {
  it("the content security policy allows scripts only from this site", async () => {
    const res = await request(app).get("/");
    const csp = res.headers["content-security-policy"];
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("unsafe-inline");
  });
});

describe("Colour contrast", () => {
  it("every token pair passes in both themes", () => {
    const results = checkContrast(fs.readFileSync("public/css/tokens.css", "utf8"));
    expect(results.filter((r) => !r.pass)).toEqual([]);
  });
});
