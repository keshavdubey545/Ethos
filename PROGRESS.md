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

## Next: Phase 2, Accounts and data

Database (`server/db/schema.sql`, `database.js`), register, login, logout, me, profile, security rules from Section 9, rate limits, `/login` page, "Sign in" becomes "Open workspace" when a session exists, tests 1 to 10.

## Unverified or open

- The View Transitions circle reveal was not visually inspected frame by frame; the theme change itself was checked.
- `better-sqlite3` loaded from its bundled prebuilt binary; `npm rebuild better-sqlite3` from source failed because this machine has no C++ build tools. Not a problem unless the prebuilt binary is missing on another machine.
