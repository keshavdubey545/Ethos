# Progress

Build plan: Section 16 of `ETHOS_BUILD_PROMPT.md`. Last updated 15 Dec 2026.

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

## Next: Phase 3, Engine

Knowledge ingest, retrieval, the four-layer analysis through Gemini with the shared queue, scoring, mock analyzer, exports, report routes, `GET /knowledge` and `POST /knowledge/search`, tests 11 to 30.

## Unverified or open

- Rate limits were tested only through the env-reading code path and the failed-login key; the full test 29 (20 sign-ups from one IP) runs in phase 3.
- The cross-origin check relies on the browser's Origin header; requests without one (non-browser clients) are allowed, which is normal.
- The View Transitions circle reveal was not visually inspected frame by frame; the theme change itself was checked.
- `better-sqlite3` loaded from its bundled prebuilt binary; `npm rebuild better-sqlite3` from source failed because this machine has no C++ build tools. Not a problem unless the prebuilt binary is missing on another machine.
