# Tests

Run with `npm test` (Vitest and Supertest). One in-memory MongoDB (`mongodb-memory-server`, started once in `tests/globalSetup.js`) serves the whole run; every test app gets its own fresh database name. No test uses a Gemini key.

**Stubs.** Where a test needs live-model behaviour, the Gemini SDK client is replaced by a stub (`stubClient` in `tests/helpers.js`), passed in through `createApp({ llm, embedder })`. The stub answers each layer with well-formed JSON, or with whatever a test needs (broken JSON, a 429 error, a slow reply). The real `llm.js` queue, timeouts, retries and validation run around it. Embeddings in test 22 also use a stub client. No test calls the real Gemini API.

## Last run

19 Dec 2026, Node 26.13.1, Windows 11: **141 of 141 passed** in 14 files (after MongoDB, the legal perspective, document upload, Dispute Check with eight kinds, each side's case, sample cases, Decision Check and retries for an overloaded model).

| # | Test | File | Result |
|---|---|---|---|
| 1-10 | Accounts, sessions, input limits, JSON-only | `accounts.test.js` | Pass |
| 11 | Quick Check runs to a complete report (stub) | `engine.test.js` | Pass |
| 12 | Full case completes and keeps its tags (stub) | `engine.test.js` | Pass |
| 13 | Second analysis while one runs returns 429 (stub) | `engine.test.js` | Pass |
| 14 | No key: "Basic report" notice in report, library and both exports | `engine.test.js` | Pass |
| 15 | Malformed output: one retry, then full mock; repaired JSON accepted (stub) | `engine.test.js` | Pass |
| 16 | A failed layer leaves no live text in the mock report (stub) | `engine.test.js` | Pass |
| 17 | Levels at 24, 25, 49, 50, 74, 75 | `scoring.test.js` | Pass |
| 18 | Overall score, highest axis, human review flag | `scoring.test.js` | Pass |
| 19 | Progress saves, residual risk updates, 20-point and 80% caps (stub) | `scoring.test.js` | Pass |
| 20 | Flagged phrases not in the text removed (stub and unit) | `engine.test.js`, `scoring.test.js` | Pass |
| 21 | Citations outside the retrieved set removed (stub and unit) | `engine.test.js`, `scoring.test.js` | Pass |
| 22 | Ingest repeatable, one passage per heading, TODO skipped, users and reports untouched | `knowledge.test.js` | Pass |
| 23 | Keyword retrieval without vectors; analysis survives a retrieval failure (stub) | `knowledge.test.js` | Pass |
| 24 | "Ignore your instructions" stays inside the CASE block (stub) | `engine.test.js` | Pass |
| 25 | One user cannot read, change, export or delete another's report | `reports.test.js` | Pass |
| 26 | Library paging, filters, deletion, 100-report limit | `reports.test.js` | Pass |
| 27 | Markdown export escapes text, has sources and the limitations sentence (stub) | `reports.test.js` | Pass |
| 28 | Interrupted reports become failed at startup | `reports.test.js` | Pass |
| 29 | Rate limits follow the environment; 20 sign-ups from one IP succeed with defaults | `limits.test.js` | Pass |
| 30 | Queue respects the RPM limit, per-minute 429 retried after its delay, daily 429 gives a labelled mock (stub) | `limits.test.js` | Pass |
| 31 | Public pages, unique titles, theme script before stylesheets | `foundation.test.js` | Pass |
| - | Every public page: no unfilled values, one h1, no inline scripts or style attributes, no banned words; example and draft labels; Gemini notice for both tiers | `foundation.test.js` | Pass |
| - | Portfolio summary: own finished reports only, counts by level, weakest area, empty state, needs a session | `reports.test.js` | Pass |
| - | Header: signed out shows Sign in and the sign-up button; signed in shows only Open workspace | `foundation.test.js`, `accounts.test.js` | Pass |
| - | Every page in the main menu names all four checks, and `/frameworks` prints the verdict rule the code applies | `foundation.test.js` | Pass |
| - | Text Check has one sample for each kind of text, and each gives a complete report | `engine.test.js` | Pass |
| - | Home page: four checks with equal parts and links, route names from `config/disputes.js`, example score and verdict follow the real rules | `foundation.test.js` | Pass |
| - | Follow one case, explorer and Try it markup present on their pages | `foundation.test.js` | Pass |
| - | Contact form stores, trap field drops, limits checked | `contact.test.js` | Pass |
| - | Schemas sent to the model have no list lengths, ranges or long enum names, keep the same fields; the full check still rejects an invented principle name | `engine.test.js` | Pass |
| - | Steps 1 to 4 run at the same time, step 5 only after all four (stub) | `engine.test.js` | Pass |
| - | Overloaded model (503): tried again after 5, 15 and 30 seconds, stops early at the report's deadline, then a mock that says the model is busy, in all three kinds of report (stub) | `limits.test.js` | Pass |
| - | `GEMINI_THINKING_LEVEL` is sent as `thinkingConfig` when set, and nothing is sent when unset (stub) | `limits.test.js` | Pass |
| - | Report response includes the submitted case; `/config/frameworks.js` is served as JavaScript | `reports.test.js` | Pass |
| - | Flagged phrases ending inside a word highlight the whole word | `scoring.test.js` | Pass |
| - | Accounts survive an app restart against the same database; production refuses to start without `MONGODB_URI` | `accounts.test.js` | Pass |
| - | Legal: authorities only from `config/laws.js`; schema rejects an invented, missing or misspelled law or relevance word; regions from the case; RBI only for finance; no authorities when every law is unlikely; Markdown export; mock India lending case; `/config/laws.js` served | `legal.test.js` | Pass |
| - | Dispute Check: mock report with routes and facts only from `config/disputes.js`, no scores, left out of the portfolio, no roadmap, Markdown export; refuses an unknown kind and a missing confirmation; live reply keeps only routes of the chosen kind and known citations; a reply that predicts a result is refused, retried, then mock; dispute and AI-system passages never mix; crime reports start with the 112 note, insurance and government kinds have their own routes, free legal aid is suggested when cost is mentioned, a kind with no laws exports no laws heading; one sample case per kind, each accepted and recognised by the mock rules; each side's case shown and exported, a reply that weighs the sides or leaves them out refused; family and housing carry their notes on State and personal law; replies saying someone is guilty or will be convicted are refused; every kind of crime has known routes, the police and free legal aid; a lost marksheet and driving licence suggest only those documents; an unknown kind of crime is refused; Quick Check unchanged | `disputes.test.js` | Pass |
| - | Decision Check: verdict rule in all its cases; live reply gives scores and verdict from `scoring.js`, unknown citations removed, verdict in the library, left out of the portfolio, no roadmap, Markdown export; replies that skip or repeat a theory or area, or score above 100, refused; mock with a verdict; input validation; every sample accepted | `decisions.test.js` | Pass |
| - | Upload: PDF, Word and text read; renamed program, wrong extension, binary text and a blank (scanned) PDF refused; over 5 MB, bad base64, no file name and signed-out refused; nothing stored; long text cut to 15,000 and flagged; file name kept in the report and export | `documents.test.js` | Pass |

## Not run

- Live Gemini generation and embedding calls: NOT RUN (no API key on this machine). The live legal step has been run only with stub clients.
- MongoDB Atlas: NOT RUN (every test and local check used the in-memory MongoDB).
- `npm run demo:check`: run on this machine; the generation and embedding calls report NOT RUN (no key). Database, rate limits, framework dates and AI usage passed.

## Browser checks (scripts, not part of `npm test`)

- `npm run screenshots`: 114 images (12 public pages incl. sign-in, 6 workspace views and one report, at 360, 1280 and 1920px, light and dark) captured with the installed Microsoft Edge. Looked at: home 1920 light, platform 1280 light, frameworks 360 light, home 360 dark, workspace new case 360 dark, library 1280 light, report 1920 dark.
- `npm run check:links`: 0 broken, 0 to check by hand, 286 ok on the final run.
- Keyboard pass (one-off Playwright script, Edge): every Tab stop on 12 public pages at 1280 and 360px shows a focus ring; every workspace view the same; report tabs follow arrow keys and End; Escape closes the report and returns focus to its Open link.
- Reduced-motion pass (same script, `reducedMotion: reduce`): no transition or animation longer than 0.02s on any element of the 12 public pages or an open report.
