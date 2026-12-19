// Foundation and public site checks: Appendix files, pages, partials, theme script order, security headers, contrast.
import fs from "node:fs";
import { describe, it, expect } from "vitest";
import request from "supertest";
import { makeTestApp } from "./helpers.js";
import { pages } from "../server/routes/pages.js";
import { checkContrast } from "../scripts/checkContrast.js";
import { frameworks, euDatesForTier } from "../config/frameworks.js";
import { engineSettings } from "../config/limits.js";
import { disputeTypes } from "../config/disputes.js";
import { followAxes } from "../public/js/data/follow.js";
import { VERDICT_RULE, decisionVerdict } from "../server/services/scoring.js";

const app = makeTestApp();
// /app is the signed-in workspace, so a visitor is redirected; it is tested in accounts.test.js.
const publicPages = pages.filter((p) => p.route !== "/app");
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
    for (const page of publicPages) {
      const res = await request(app).get(page.route);
      expect(res.status, page.route).toBe(200);
      titles.push(res.text.match(/<title>(.*?)<\/title>/)[1]);
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("the theme script loads before any stylesheet on every public page", async () => {
    for (const page of publicPages) {
      const res = await request(app).get(page.route);
      const themeAt = res.text.indexOf('src="/js/theme-init.js"');
      const firstStylesheet = res.text.indexOf('rel="stylesheet"');
      expect(themeAt, page.route).toBeGreaterThan(-1);
      expect(themeAt, page.route).toBeLessThan(firstStylesheet);
    }
  });

  it("every public page is fully filled in, has one h1, and nothing the CSP would block", async () => {
    for (const page of publicPages) {
      const res = await request(app).get(page.route);
      expect(res.text, page.route).not.toContain("{{");
      expect(res.text.match(/<h1[\s>]/g), page.route).toHaveLength(1);
      // The CSP forbids inline scripts and style attributes, so none may appear.
      expect(res.text, page.route).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
      expect(res.text, page.route).not.toMatch(/\sstyle="/);
    }
  });

  it("no public page uses a banned word", async () => {
    const banned = /\b(revolutionary|cutting-edge|seamless|unlock|empower|leverage|next-generation)/i;
    for (const page of publicPages) {
      const res = await request(app).get(page.route);
      expect(res.text, page.route).not.toMatch(banned);
    }
  });

  it("pages with hand-written examples label them, and legal pages say they are drafts", async () => {
    for (const route of ["/", "/platform", "/solutions", "/about/technology"]) {
      const res = await request(app).get(route);
      expect(res.text, route).toContain("Illustrative example");
    }
    for (const route of ["/legal/privacy", "/legal/terms"]) {
      const res = await request(app).get(route);
      expect(res.text, route).toContain("Draft for legal review");
    }
  });

  it("phase 6 pieces are on their pages", async () => {
    expect((await request(app).get("/platform")).text).toContain("data-follow");
    expect((await request(app).get("/frameworks")).text).toContain("data-explorer");
    expect((await request(app).get("/about/technology")).text).toContain("data-try-form");
    const home = await request(app).get("/");
    // Signed out, the header shows "Sign in" (not hidden) and the sign-up button.
    expect(home.text).toMatch(/<a class="site-nav__link" href="\/login" >Sign in<\/a>/);
    expect(home.text).toContain('href="/login?mode=signup">Start an assessment</a>');
  });

  it("the home page gives the four checks equal parts, and its examples follow the real rules", async () => {
    const home = (await request(app).get("/")).text;
    expect(home.match(/<article class="check">/g)).toHaveLength(4);
    expect(home.match(/<article class="example">/g)).toHaveLength(4);
    for (const view of ["new-case", "quick-check", "dispute-check", "decision-check"]) expect(home).toContain(`href="/login?mode=signup#${view}"`);
    // Route names come from config/disputes.js.
    const routes = disputeTypes.find((type) => type.id === "consumer").routes;
    expect(home).toContain(routes.find((r) => r.id === "consumer-nch").name);
    expect(home).toContain(routes.find((r) => r.id === "consumer-commission").name);
    // The scores match the walkthrough on the Platform page, and the verdict matches the rule.
    const overall = Math.round(followAxes.reduce((sum, axis) => sum + axis.score, 0) / followAxes.length);
    expect(home).toContain(`Overall risk ${overall} `);
    expect(decisionVerdict(40, ["mixed", "opposes", "opposes"]).label).toBe("Unethical");
    expect(home).toContain("Verdict: Unethical");
  });

  it("every page in the main menu covers all four checks", async () => {
    for (const route of ["/", "/platform", "/solutions", "/frameworks", "/trust", "/about", "/about/technology"]) {
      const html = (await request(app).get(route)).text;
      for (const name of ["AI Model Check", "Text Check", "Dispute Check", "Decision Check"]) expect(html, `${route}: ${name}`).toContain(name);
    }
    // The verdict rule is the one the code applies, and the route lists load from the config files.
    expect((await request(app).get("/frameworks")).text).toContain(VERDICT_RULE);
    for (const file of ["disputes", "crimes"]) expect((await request(app).get(`/config/${file}.js`)).status, file).toBe(200);
  });

  it("the Gemini data notice matches the account tier", async () => {
    const free = await request(app).get("/trust");
    expect(free.text).toContain("on free quota");
    expect(free.text).toContain("#data-use-unpaid");
    engineSettings.geminiPaidTier = true;
    try {
      const paid = await request(app).get("/trust");
      expect(paid.text).toContain("on a paid account");
      expect(paid.text).toContain("#data-use-paid");
    } finally {
      engineSettings.geminiPaidTier = false;
    }
  });

  it("partials are filled in, including nested ones", async () => {
    const res = await request(app).get("/");
    expect(res.text).not.toContain("{{");
    expect(res.text).toContain('class="site-header"');
    expect(res.text).toContain('class="site-footer"');
    expect(res.text).toContain('class="wordmark__name">EthiCheck<');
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
