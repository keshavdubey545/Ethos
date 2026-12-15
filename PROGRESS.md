# Progress

Build plan: Section 16 of `ETHOS_BUILD_PROMPT.md`. Last updated 15 Dec 2026 (after phase 4).

## Phase 1: Foundation (done)

- Appendix files created by a script that copies each fenced block exactly: `config/frameworks.js`, seven `knowledge/*.md` files, `knowledge/README.md`. The seven knowledge files contain 37 `##` headings (checked by script and by a test).
- `CLAUDE.md` with ground rules, commands, folder map and tokens.
- `config/brand.js` (name, tagline, contact, legal entity, limitations sentence), `config/limits.js` (input limits, rate limits, RAG and engine settings from environment).
- Express app (`server/index.js`) with Helmet CSP (scripts only from this site, no inline), self-hosted fonts, static files, `/api/health`, JSON 404 for unknown `/api` routes, styled 404 and 500 pages, safe error handler.
- `server/routes/pages.js`: page list, server-side partials (nested), brand values, HTML escaping. Pages not yet built use an honest placeholder template.
- Partials: head, header (About panel, mobile menu below 960px, theme switch, Sign in, Start an assessment), footer (columns, limitations sentence, theme switch), wordmark, theme switch.
- `tokens.css` with the exact light and dark tokens; `base.css`, `site.css`, `print.css` (always light, A4), `app.css` stub.
- Theme: Light, Dark, System (default) in localStorage, set before first paint by `theme-init.js`, all switches in sync, circle reveal through the View Transitions API with instant fallback and reduced-motion fallback.
- `npm run check:contrast`: 61 of 61 pairs pass.
- Tests: `tests/foundation.test.js`, 10 of 10 pass.

Verified by looking at the running app in a browser: home page at 1280px in dark and light, About panel open, band and footer, mobile menu at 360px. No console errors.

## Phase 2: Accounts and data (done)

- `server/db/schema.sql`: all six tables (users, reports, kb_documents, kb_chunks, contact_requests, ai_usage), `IF NOT EXISTS` only. `database.js`: WAL, foreign keys, additive migration list with `VACUUM INTO data/backup-<timestamp>.sqlite` before any change, interrupted reports marked failed at startup. User SQL in `server/db/users.js`.
- `server/services/validators.js`: one `normalizeEmail` (NFKC, trim, lowercase) for register and login, email 254 max, password 8 characters min and 72 bytes max, name 100, domain from list, control characters stripped.
- `server/routes/auth.js`: register (201, signed in), login (dummy bcrypt comparison for unknown emails), logout, me, profile (email cannot change). bcryptjs cost 12. 409 `email_taken` from both the query and the UNIQUE constraint.
- Sessions: JWT with only the user id, httpOnly SameSite=Lax cookie, Secure in production, 1 day or 30 days with Remember me. Production refuses to start with a missing, placeholder or short (< 32 characters) `JWT_SECRET`.
- `/api` is protected by default: only health, register, login, logout are public so far (`GET /knowledge` and contact join in later phases). JSON-only bodies on state-changing requests (415), other-origin requests refused (403), 50kb body limit (413).
- Rate limits from environment variables: failed sign-ins per IP+email (successful ones do not count), sign-ups per IP, analyses and reads per user, contact per IP. `TRUST_PROXY` setting.
- `PERSISTENT_STORAGE` warning in production.
- `/login` page with Sign in and Create account, show/hide, Remember me, correct autocomplete values, field errors, duplicate-email link that switches mode and keeps the email. Signed-in visitors skip `/login`; signed-out visitors are sent from `/app` to `/login`. Header shows "Open workspace" when signed in, decided on the server.
- `/app` is a temporary page (email and Sign out) until phase 4.
- Static files are no longer cached outside production, so CSS edits show on reload.
- Tests: `tests/accounts.test.js` covers tests 1 to 10 plus page redirects and sign out. Whole suite: 31 of 31 pass. Contrast: 61 of 61.

Verified in the browser at 1280px light and 360px dark: password mismatch message, successful sign-up to `/app#new-case`, "Open workspace" in the header, sign out, duplicate email in capitals shows the 409 message, and "Sign in instead." switches mode keeping the email with focus on the password. The test account used was deleted from the local database afterwards.

## Phase 3: Engine (done)

- Knowledge base: `chunker.js` (one passage per `##` heading, title and heading kept, `Source:` line stored as the link, split only above 400 words with 40 words overlap, TODO sections skipped), `ingest.js` service and `npm run ingest` (file hashes, only changed passages redone, removed sections deleted, embedding when a key and model are set, re-embedding when `EMBEDDING_MODEL` changes). The server loads the knowledge base on start when it has no passages. 37 passages from 7 files.
- `embedder.js` and `llm.js` hold everything Gemini-specific. Calls were written against the installed `@google/genai` 3.9.0 type definitions (`models.generateContent` with `responseJsonSchema`, `models.embedContent` with a list of texts, `ApiError.status`).
- `llm.js`: one shared queue under `GEMINI_MAX_RPM`, "waiting for a free slot" reported to the report row, 40 second call timeout, 150 second report budget that starts at the first call, per-minute 429 retried once after the suggested delay, daily 429 ends in a labelled mock, `GEMINI_TEMPERATURE` sent only when set, daily call counts in `ai_usage`.
- `retriever.js`: cosine similarity on embeddings, TF-IDF keyword fallback, per-layer sources, best passage per source then top 5, scores logged outside tests.
- `prompts.js` (system instruction as written, CASE and SOURCES blocks with their markers neutralised), `schemas.js` (JSDoc report shape, one JSON schema per layer, checker, JSON repair, citation filter), `scoring.js`, `mockAnalyzer.js` (rule-based, same shape as live), `analysisEngine.js` (four layers, one retry each, all-or-nothing mock), `exporters.js` (Markdown with escaping, sources, framework facts and EU dates from `config/frameworks.js`; JSON with the full record).
- Routes: `POST /api/analyze` (202, 429 while one is running, hourly limit), `GET /api/reports` (paging, search, domain and level filters), `GET /api/reports/:id`, `PUT /api/reports/:id/progress`, `DELETE /api/reports/:id`, `GET /api/reports/:id/export?format=md|json`, public `GET /api/knowledge`, signed-in `POST /api/knowledge/search`, public `POST /api/contact` (trap field, strict limits). `npm run leads`.
- Newest 100 reports kept per user. Migration added `reports.waiting_for_slot`; the local database was backed up first.
- Tests 11 to 30 with stub Gemini clients (see `TESTS.md`). Whole suite: 78 of 78 pass.

Verified on the running server: signed up a check account, submitted a full case, polled it to a complete mock report, exported Markdown, read `/api/knowledge` (7 documents, 37 passages). The check account and its report were deleted afterwards.

## Phase 4: Workspace (done)

- `views/app.html`: shell with a collapsible sidebar (state kept in localStorage), skip link, account menu (Profile, theme, Sign out), and a bottom bar on phones. Hash routes: `#new-case` (default), `#quick-check`, `#progress-<id>`, `#library`, `#profile`, `#engine`, `#sources`, `#report-<id>`. Each view focuses its heading and sets the page title.
- Partials: `input-notices` (limitations sentence and privacy note above every input), `domain-options`, `engine-explainer` (seven stages, values from `config/limits.js`), `sources-explainer` (filled from `GET /api/knowledge`).
- Add New Case (`caseBuilder.js`): four steps with a rail, the same limits as the server with a combined-length counter, chip lists with tag suggestions by domain, Review with Edit links, autosave cleared on submit, server field errors sent to the right step. Three illustrative samples in `samples.js` (175 to 179 words each, every field filled).
- Quick Check (`quickCheck.js`), progress view (`progress.js`: five stages drawn as two circles that close into a lens, polling every 1.5 seconds, "Waiting for a free slot", failed and not-found states).
- Case Library (`library.js`): search, domain and level filters, 20 at a time with Load more, Open, Duplicate, Delete with an inline confirmation, empty and no-match states. Profile (`profile.js`). Sources list (`sourcesList.js`).
- Report (`report.js`, `report/tabs.js`, `report/charts.js`): full-screen dialog, Esc closes and focus returns to the opener, header with source and grounding badges, limitations sentence, notice, id and time. Tabs with arrow keys, Home and End: Board brief (gauge, highest area, top risks and actions, human review notice, radar, axis bars with "Why this score?", original text with flagged phrases linked both ways, assumptions), Theories, Standards (NIST coverage, IEEE 7000 review areas, EU tier with its dates, ALTAI, UNESCO, OECD, official links and check dates from `config/frameworks.js`), Risks and trade-offs (5x5 map with keyboard-usable markers that fan out in shared cells, risk table, trade-offs), Roadmap (P0, P1, P2 checkboxes saved to the server, projected residual risk updated at once), Export (Markdown, JSON, PDF through print).
- `app.css` for all of the above, `print.css` report rules, a global `[hidden]` rule in `base.css`.
- Server: `/config/frameworks.js` served to the browser; report responses include the submitted case; flagged phrases highlight whole words; keyword threshold tuned to 0.04 (numbers in the README).
- Tests: 3 added (case returned with a report, frameworks file served, whole-word phrases). Whole suite: 81 of 81 pass. Contrast: 61 of 61.

Verified in the browser with a generated check account: loaded the hiring sample, analysed it, read every report tab at 1024px in dark and the Board brief in light, moved between tabs with the arrow keys, opened a risk from the map, ticked a roadmap action (residual 43 to 33, saved on the server), closed with Esc (focus back on Open, address back to `#library`), Duplicate (opened Add New Case with " (copy)"), the delete confirmation, a Quick Check, Profile save, and the progress not-found state. At 360px, every view and every report tab fits the screen width. Found and fixed during the check: data-driven styles were blocked by the CSP, Load more showed when hidden, a sources table widened the phone page, and a missing child printed "null". The check account and its reports were deleted afterwards.

## Next: Phase 5, Public website

Home with the Lens first, then `/about/technology`, then the remaining pages, then test 31. Before starting, write a one-paragraph home-page design plan and ask whether it could belong to any other software company.

## Unverified or open

- No real Gemini call has been made: there is no key on this machine. The live path is tested only with stub clients. `demo:check` (phase 7) will make one real generation and one real embedding call.
- How a real 429 body names its quota and retry delay is assumed from Google's documented error format, not observed.
- The keyword threshold was tuned on keyword scores only (0.04). The vector threshold (0.35) is untuned because there are no embeddings without a key. Layer 1 (ethical theories) often gets no passages from keywords.
- The PDF export was checked by applying the print stylesheet on screen, not by printing: the browser print dialog cannot be driven here, and Playwright's browser is not installed.
- The report was checked at 360px for width only (no overflow in any view or tab); phone screenshots were too small to judge spacing in detail.
- The progress view's running and "Waiting for a free slot" states were not seen in the browser: mock reports finish in under a second. Their logic is covered by the server tests for `waiting`.
- Screen reader behaviour (announcements, dialog, tabs) was checked through the accessibility tree and focus, not with a real screen reader.
- The cross-origin check relies on the browser's Origin header; requests without one (non-browser clients) are allowed, which is normal.
- The View Transitions circle reveal was not visually inspected frame by frame; the theme change itself was checked.
- `better-sqlite3` loaded from its bundled prebuilt binary; `npm rebuild better-sqlite3` from source failed because this machine has no C++ build tools. Not a problem unless the prebuilt binary is missing on another machine.
