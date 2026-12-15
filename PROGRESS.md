# Progress

Build plan: Section 16 of `ETHOS_BUILD_PROMPT.md`. Last updated 15 Dec 2026 (after phase 3).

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

## Next: Phase 4, Workspace

Every view in Section 8: shell, Add New Case with autosave and the three samples, Quick Check, progress view, Case Library, Profile, then the full report dialog with its tabs.

## Unverified or open

- No real Gemini call has been made: there is no key on this machine. The live path is tested only with stub clients. `demo:check` (phase 7) will make one real generation and one real embedding call.
- How a real 429 body names its quota and retry delay is assumed from Google's documented error format, not observed.
- Retrieval thresholds are not tuned yet. On a hiring test case, the best keyword score for the ethical-theory passages was 0.015, below the 0.05 threshold, so layer 1 got no passages. Tune both thresholds on the three sample cases in phase 4 and with real embeddings.
- The cross-origin check relies on the browser's Origin header; requests without one (non-browser clients) are allowed, which is normal.
- The View Transitions circle reveal was not visually inspected frame by frame; the theme change itself was checked.
- `better-sqlite3` loaded from its bundled prebuilt binary; `npm rebuild better-sqlite3` from source failed because this machine has no C++ build tools. Not a problem unless the prebuilt binary is missing on another machine.
