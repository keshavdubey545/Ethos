# CLAUDE.md: rules for working on EthiCheck

EthiCheck is an AI ethics assessment web app. The full specification is `ETHOS_BUILD_PROMPT.md`. Read it before changing anything; this file is the short version.

## Ground rules (these win)

**Truth**
- Never invent libraries, endpoints, model names, package versions, legal citations, clause numbers, standards text or test results.
- Never report a result you did not observe. If something was not run, write "NOT RUN".
- The website claims nothing the owner cannot prove: no customer logos, testimonials, user counts, awards, "trusted by" strips, uptime figures, press quotes, invented people, or certifications (SOC 2, ISO 27001 ...).
- Every hand-written example on the public site carries a visible "Illustrative example" label.
- Framework facts (names, dates, statuses, links) come only from `config/frameworks.js`; laws and authorities only from `config/laws.js`; dispute routes, forums, fees, numbers and time limits only from `config/disputes.js` and `config/crimes.js`. Never from the model or from memory. The model only says how relevant each listed law seems.
- Knowledge-base passages are "EthiCheck summary of <title>", never quotations from NIST, the EU or anyone else.
- Required sentence on the workspace, every report and every export: "AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel." It lives in `config/brand.js` as `brand.limitations`.

**Code**
- The owner is a first-year B.Tech student who must explain every line. Short functions, plain names.
- One comment above each function saying what it does, plus comments where the reason is not obvious. Not every line.
- No framework or library beyond: express@4, mongodb, bcryptjs, jsonwebtoken, cookie-parser, helmet, express-rate-limit, dotenv, @google/genai, unpdf (PDF text), mammoth (Word text), the two @fontsource-variable font packages. Dev: vitest, supertest, playwright, mongodb-memory-server.
- Front end: plain HTML, CSS, JS modules. No build step, no CDN, no inline scripts (the CSP forbids them).
- Never use `innerHTML` with user, model or knowledge-base text. Build DOM with `textContent`.
- Database queries only in `server/db/` and service files. Never build a query from raw user text (escape regex input). Express 4 does not catch async errors: wrap async routes in `asyncRoute`.
- Brand name, tagline, contact email and legal entity live only in `config/brand.js`.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Runs the server (default http://localhost:3000) |
| `npm run dev` | Runs the server and restarts on file changes |
| `npm test` | Runs the Vitest suite |
| `npm run check:contrast` | Checks every text, border and focus pair in `public/css/tokens.css` in both themes |
| `npm run ingest` | Loads `knowledge/` into the database and embeds passages if a key and embedding model are set |
| `npm run leads` | Prints contact-form enquiries |
| `npm run check:links` | Requests every link on the public site; blocked sites are "check by hand" |
| `npm run demo:check` | Pass, warn or fail for each demo-readiness item, with one real AI call of each kind |
| `npm run screenshots` | Captures pages and workspace views at 360/1280/1920 in both themes into `screenshots/` |

## Engine

- Gemini calls only in `server/services/llm.js` (generation, shared RPM queue) and `embedder.js`. Tests pass stub clients through `createApp({ llm, embedder })`; see `tests/helpers.js`.
- Scores are computed in `scoring.js`, never by the model. Schemas live once in `schemas.js`, used for the model and for checking replies.
- Five steps: 1 ethical theories, 2 NIST + IEEE, 3 EU AI Act/ALTAI/UNESCO/OECD, 4 legal perspective (India and EU), 5 synthesis. Five generation calls per report; steps 1 to 4 run at the same time.
- Dispute Check (`disputeEngine.js`) is a separate one-call mode for disputes in India (consumer, workplace, online, crime, insurance, government service, family, housing). Crime has a second list of kinds in `config/crimes.js`, each with its own routes. The model explains the issues and gives each side's case without weighing it; it never says who is right, and a reply that predicts a result is refused. It has no scores, and its knowledge files are never read by AI-system reports.
- Decision Check (`decisionEngine.js`) is a one-call mode for decisions made by people. The model predicts consequences, theory stances and five area scores; `scoring.js` computes the overall score and the verdict (Ethical, Questionable, Unethical) by a fixed rule shown on the report.
- The same case sent again by the same person reuses their earlier live report (`reuse.js`); mock reports are never reused. `SCORE_GUIDE` in `prompts.js` defines the score bands for the model.
- Authorities in the legal section are chosen by `server/services/legal.js` from `config/laws.js`, never by the model.
- A failed live layer means the whole report is mock (`source: "mock"`). Never mix them. Screens show only a small dot (filled = live, hollow = mock), but a mock report must always carry its "Basic report" notice on screen and in exports.

## Folder map

```
config/        brand.js, frameworks.js (Appendix, do not edit wording), laws.js (checked laws and authorities), disputes.js (checked dispute routes), crimes.js (kinds of crime and their routes), limits.js
server/        index.js (createApp({ mongoUri, dbName })), routes/, services/, db/ (database.js, users.js, reports.js ...), middleware/
scripts/       command-line tools (contrast, links, ingest, demo check ...)
knowledge/     Appendix knowledge files (copied exactly), one per source
views/         HTML page templates; views/partials/ holds head, header, footer
public/        css/ (tokens, base, site, app, print), js/, img/
data/          git-ignored (no longer used for the database)
tests/         Vitest + Supertest
```

## Accounts and API

- MongoDB is opened in `createApp` (`MONGODB_URI`, `MONGODB_DB`) and lives on `app.locals.db`; `app.locals.ready` resolves once indexes and the knowledge base are ready. Production refuses to start without `MONGODB_URI`; development without it uses a temporary in-memory MongoDB. Tests use one `mongodb-memory-server` from `tests/globalSetup.js`, and `makeTestApp()` gives each test a fresh database name.
- Uploads (`POST /api/documents/extract`) are read in memory and never stored.
- Every `/api` route needs a session unless it is mounted before `app.use("/api", requireAuth)` in `server/index.js`.
- Rate limiters are built per app by `createRateLimiters()` and passed into routers.

## Pages and partials

`server/routes/pages.js` reads `views/<page>.html`, replaces `{{> head}}`, `{{> header}}`, `{{> footer}}` with the partial files, and replaces `{{brand.name}}`-style values from `config/brand.js` and `{{title}}`/`{{description}}` from the page list. Theme script `public/js/theme-init.js` loads in `<head>` before any stylesheet.

## Design tokens (peach and plum palette, chosen by the owner on 15 Dec 2026; see `public/css/tokens.css`)

| Token | Light | Dark |
|---|---|---|
| --bg | #FFF5EF | #221820 |
| --surface | #FFFFFF | #2E2129 |
| --sunken | #FCEBE2 | #170F15 |
| --text | #2E1F2B | #FBEFE9 |
| --muted | #6A4F5F | #D7BFC9 |
| --border | #957585 | #957A88 |
| --primary | #8C3B5E | #F4A9C6 |
| --on-primary | #FFFFFF | #221820 |
| --accent | #FFB38A | #FFB38A |
| --on-accent | #2E1F2B | #2E1F2B |
| --focus | #8C3B5E | #FFB38A |
| --risk-low | #0B6E63 | #5FD6C4 |
| --risk-moderate | #875100 | #FFC24D |
| --risk-high | #AE3A00 | #FF9466 |
| --risk-critical | #A0103B | #FF8DA6 |

Rules: peach (`--accent`) is never text, thin lines or icons on a light background, only a fill behind dark text or next to plum. At most two full-width plum bands (`.band`, #7A3352 in both themes) per page; on a band the main button is peach and the focus ring peach. Risk colours mean risk only, always with a word and a shape (low circle, moderate square, high triangle, critical diamond). Radii: 6px controls, 20px stage panels. Shadows only on floating things. Archivo for EthiCheck's words, Source Serif 4 for human-written text. Lens circle is the only decorative motif.

Banned: stock photos, emoji icons, purple-blue gradients, glass blur, glowing orbs, particles, all-caps eyebrow labels, one coloured word in a headline, arrows in button text, numbered markers on non-sequences. Banned words: revolutionary, cutting-edge, seamless, unlock, empower, leverage, next-generation.

Motion: one signature moment per public page; otherwise motion only answers user action. 120 to 200ms small, 250 to 350ms panels, up to 900ms signature. One easing (`--ease`). Transform and opacity only. Reduced motion: final state, everything still works.

## How to work

Phases from Section 16 of the prompt. Each ends with a running app, passing tests, a git commit and an updated `PROGRESS.md`. Record decisions not in the prompt under "Assumptions" in the README; cuts under "Not completed or not verified".
