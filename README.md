# Ethos

Ethos is a web app that assesses an AI system against six governance frameworks and three schools of ethics, and returns a scored report with cited sources and a plan to lower the risk.

> AI-assisted analysis. It supports, and does not replace, human ethics review and legal counsel.

This README is filled in fully in the last build phase. See `PROGRESS.md` for the current state.

## Run it

1. Install Node.js 22.12 or newer.
2. `npm install`
3. Copy `.env.example` to `.env`.
4. `npm start`, then open http://localhost:3000

## Checks

- `npm test` runs the tests.
- `npm run check:contrast` checks colour contrast for both themes.

## Assumptions

- The contact email and legal entity in `config/brand.js` are placeholders until the owner supplies real ones.
- Pages not yet built show a plain placeholder that says so, so the navigation works from the first phase.
- The theme switch is three small buttons (Light, System, Dark) with lens icons, rather than a drop-down, so it works with one click and is the same control in the header, footer and workspace.
- Text on the ultramarine band uses white and a pale blue (`#DDE1FF`) for secondary text. The pale blue is not in the token table; it passes 4.5:1 on the band (6.27:1).
- In development, if `JWT_SECRET` is missing or a placeholder, the server makes a random secret for that run, so everyone is signed out when it restarts. Production refuses to start instead. A secret shorter than 32 characters counts as a placeholder.
- All `/api` routes need a session unless they are listed as public. Unknown API routes therefore answer 401 to signed-out visitors and 404 to signed-in ones, so the API does not reveal which routes exist.
- State-changing requests that a browser marks as coming from another site (Origin header) are refused with 403, on top of the JSON-only rule.
- A profile update with an `email` field is refused with 400 ("Email cannot be changed.") rather than silently ignored.
- Report ids are random text rather than numbers, so report addresses cannot be guessed.
- Static files are cached for one hour in production and not at all in development.
- `better-sqlite3` runs from its bundled prebuilt binary on Windows; building it from source needs C++ build tools.

## Not completed or not verified

See `PROGRESS.md` until the final phase.
