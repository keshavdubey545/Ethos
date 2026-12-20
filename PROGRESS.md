# Progress

Build plan: Section 16 of `ETHOS_BUILD_PROMPT.md`. Last updated 15 Dec 2026 (after phase 7).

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

## Phase 5: Public website (done)

Home-page design plan, written before building it: the hero is a real (illustrative) piece of human-written text about a hiring model, read through a lens that shows what each school of ethics notices in it. Below it come dated facts rather than claims: the two framework changes Ethos tracks, and a strip of all six frameworks with their status and check date from `config/frameworks.js`. Then one sentence read three ways, the four roles framed by which part of the report each reads first, one ultramarine band saying what Ethos does not do, and a short closing section. Could it belong to another software company? The lens over a case and the dated framework strip could not; the "who it is for" section was the generic risk, so it is framed around parts of the report instead of personas.

- Home (`index.html`, `lens.js`, `data/lens.js`, `home.js`): the Lens over an illustrative case, with three lenses (Outcomes, Duties, Character and care), a margin note for the phrase under the lens, pointer follow, touch drag, Tab through the marked phrases, a text list of every note, and a final state for reduced motion. Updates list and framework strip built from `config/frameworks.js`.
- `/about/technology` (`about-technology.html`, `pipeline.js`): the seven-stage pipeline as tabs with arrow keys, Home and End, Play and Pause (pauses off screen and in hidden tabs), a packet showing illustrative values, technical details from `config/limits.js`; the grounding switch (with and without sources); live knowledge-base totals.
- `/platform`, `/solutions` (four roles and five sectors, each with an anchor and an illustrative case), `/frameworks` (EU AI Act timeline with a today marker, six frameworks and three schools, all from `config/frameworks.js`), `/trust` (stored data, the Gemini notice, security controls, accessibility, limits, what we do not have yet), `/about` (founder as a marked placeholder), `/about/sources`, `/contact` (form to `POST /api/contact`), `/legal/privacy` and `/legal/terms` (labelled "Draft for legal review").
- The Gemini data-use notice (`partials/data-notice.html`) on the Trust page and below both workspace inputs; wording depends on `GEMINI_PAID_TIER`.
- One signature moment per inner page: three lens rings that draw once (`lens-draw.js`); the timeline's today line on `/frameworks`; the pipeline on `/about/technology`; the Lens on home.
- Shared styles moved to `base.css` so both sides can use them: risk levels, tables, explainers, small buttons. Every 12-column grid becomes one column below 960px (the footer was wider than a phone before this).
- Tests: test 31 now covers every public page (200, unique title, theme script first), plus filled placeholders, one h1, no inline scripts or style attributes, no banned words, the "Illustrative example" and draft labels, and the notice for both tiers. Whole suite: 85 of 85 pass. Contrast: 61 of 61.

Verified in the browser: every public page at 1024px in dark, Trust and Solutions in light, every public page at 360px with no horizontal overflow, the pipeline playing and the grounding switch, the timeline marker placed between 2 Dec 2026 and 2 Dec 2027, the sources list (7 documents, 37 passages), and the contact form's error message and focus with an empty submit. No console errors from the new pages. Found and fixed: the footer and several 12-column grids were wider than a 360px screen, the home framework table overflowed on phones (now stacked rows), the totals date did not fit on phones, and the timeline's today line crossed the December text.

## Phase 6: SHOULD items (done)

In the order of Section 0:
- **Follow one case** (home, `follow.js`, `data/follow.js`): four steps (description, passages found, five scores, plan). On wide screens with motion allowed, each picture stays pinned beside its text; on phones and with reduced motion it is a plain sequence. Ticking the two P0 actions lowers the projected risk from 56 (High) to 34 (Moderate), using the report's own rules. Labelled "Illustrative example"; passage titles and headings are real sections of `knowledge/`.
- **Frameworks explorer** (`/frameworks`): six themes highlight principles whose published name contains the theme, with a sentence that states the result in words. IEEE 7000 is left out; the page says matching words are not legal equivalence.
- **Live retrieval tester** ("Try it" on `/about/technology`, `try-retrieval.js`): signed-in visitors search with `POST /api/knowledge/search` and see passages, match scores, the method and the threshold; others see a sign-in note.
- **Presentation mode** (`report/present.js`): a "Present" button in the report header shows eight screens in large type (title, overall score, summary, top risks, risk by area, EU AI Act tier, top actions, review notice). Arrow keys, Page Up and Down, Home and End move; Esc or "Close presentation" returns to the report with focus on "Present".
- **Portfolio strip** (Case Library): finished reports by level, each a button that filters the list, and the weakest area across them, from the new `GET /api/reports/summary`.
- Contact form, draft autosave and sample cases: built in phases 4 and 5.
- **Loading skeletons**: library list, report dialog and the sources table show grey placeholders while loading; the words "Loading ..." stay for screen readers; reduced motion stops the pulse.
- **DEMO.md**: the six-minute script, the fallback plan and fifteen questions with honest answers; prices, funding and market size are marked blanks for the owner.
- Fixes found on the way: the wordmark lens shrank to nothing in a full header; signed-in users now see one "Open workspace" button instead of a sign-up button; two background-colour transitions removed (motion rule: transform and opacity only); reduced motion now also clears transition delays.
- Tests: summary endpoint (counts, weakest area, own reports only, empty state, needs a session), signed-in and signed-out header, phase 6 markup on its pages. Whole suite: 88 of 88 pass. Contrast: 61 of 61.

Verified in the browser with generated check accounts (deleted afterwards, with their reports): Follow one case at 1024px and 360px, the explorer with "Human oversight" (ALTAI and UNESCO), Try it signed out and signed in (five passages, top one the EU AI Act high-risk employment section), presentation mode by keyboard including Esc and focus return, at 1024px and 360px, the portfolio strip with three mock reports and its level filter, skeletons with `fetch` slowed in the page, and the sources skeleton removed after loading.

## Phase 7: Polish and proof (done)

- **`npm run check:links`** (`scripts/checkLinks.js`): starts the app on a temporary database, collects every link from every public page plus the links scripts draw (frameworks, theories, knowledge files), checks internal links and their `#anchors`, and requests each external address once (HEAD, then GET). 404 and 410 are broken; other errors, timeouts and no answer are "check by hand". Final run: 0 broken, 0 by hand, 286 ok.
- **`npm run demo:check`** (`scripts/demoCheck.js`): PASS, WARN or FAIL with a fix for environment, `JWT_SECRET`, database writable, passages embedded with the current model, one timed generation and one timed embedding call, rate limits for a shared network, `TRUST_PROXY` in production, `PERSISTENT_STORAGE`, framework dates older than 90 days, and today's AI usage with the reports it still covers. On this machine: 5 failed (no key, no secret, both AI calls NOT RUN, storage), 1 warning (no embeddings), 4 passed.
- **`npm run screenshots`** (`scripts/screenshots.js`): Playwright with the installed Edge, temporary database, throwaway account and one mock report; 114 images in `screenshots/` (git-ignored).
- Fixed from the screenshots: a hairline seam where the page lens circles close (dash length 101 instead of 100); workspace views captured at window size, because fixed parts drifted in full-page captures; the explorer no longer highlights the EU AI Act's tier labels (they are Ethos's labels, not principle names), and its note says so.
- Keyboard and reduced-motion passes run with a one-off Playwright script in Edge (results in `TESTS.md`). No problems found.
- README written in full (architecture, setup, environment, RAG, layers, scoring, frameworks, tables, security, hosting, limits, 16 questions and answers). DEMO.md, CLAUDE.md and TESTS.md updated.
- Final run: `npm install`, `npm run ingest` (7 documents, 37 passages, 0 embeddings), `npm test` 88 of 88, `npm run check:contrast` 61 of 61, link check as above, server running at http://localhost:3000.

## After phase 7: live deploy fixes

- Palette changed to peach and plum with a warm dark theme (owner's choice). Static files now revalidate on every visit, so deploys show at once.
- Live deploy on Render: reports fell back to mock with "Layer 1 failed twice: The AI model took too long to answer." `gemini-3.8-flash` did not answer within 40 seconds. Each step now has 90 seconds and a report 300; the browser waits 5.5 minutes; `GEMINI_THINKING_LEVEL` (for example `low`) is sent as `thinkingConfig` to make thinking models answer faster.
- With `gemini-3.5-flash-lite`, layers 1 and 2 succeeded but layer 3 failed: Gemini answered 400 "schema produces a constraint that has too many states". The model now gets a lighter schema (no list lengths, number ranges or long enum names); replies are still checked against the full schema. Not yet confirmed against the real model.

## After phase 7: MongoDB, legal perspective, document upload (16 Dec 2026)

- **MongoDB replaces SQLite** (commit f08d4bf). `MONGODB_URI` is required in production; development without it starts a temporary in-memory MongoDB. Every `server/db` function is now async with the same name; routes are wrapped in `asyncRoute`. Tests run on `mongodb-memory-server`.
- **Legal perspective for India and the EU** (commit da7ad5b). New layer 4 between governance and synthesis (now five model calls per report). `config/laws.js` holds 5 laws and 8 authorities, checked on official sites; `legal.js` picks laws by region and domain and authorities by rule. New Legal tab, Board brief line, presentation screen, Markdown export and frameworks page section. Three new knowledge files; the knowledge base is 10 files and 53 passages. Report timeout 360 seconds.
- **Document upload** (commit 46d87aa). Quick Check reads PDF, Word (.docx) and text files up to 5 MB, in memory only; the text fills the box for review; the report keeps the file name. Quick Check limit 15,000 characters.
- Checked in the browser on the local server: the Legal tab and brief line in a mock report (India and Germany lending case), the laws section on `/frameworks`, and a Word upload filling the Quick Check box. `npm test` 109 of 109, `npm run check:contrast` 61 of 61. `npm run check:links`: 0 broken, 297 ok, 1 to check by hand (the UNESCO page did not answer in time, as on earlier runs). `npm run screenshots`: 114 images; the Quick Check upload field checked at 360px.

## Dispute Check (17 Dec 2026)

- New workspace view for disputes in India: consumer, workplace, and online, payment or data. One model call explains the issues; routes, facts and laws come only from `config/disputes.js`, checked on official Government of India pages. It never says who is right. Three new knowledge files (13 files, 64 passages). Mock fallback by word rules.
- Checked in the browser: the form, a mock workplace report (Overview and Official routes tabs), the library entry, and the phone bottom bar with five items (fixed to fit one row). `npm test` 115 of 115, contrast 61 of 61, link check 0 broken (3 to check by hand: two European Commission pages answered 429, SAMADHAN did not answer the script but opens in a browser).

## Dispute Check: more kinds (17 Dec 2026)

- Three more kinds: crime (for victims: 112, an FIR with Zero FIR and e-reporting, the NCW Women Helpline 14490, cybercrime), insurance (insurer, then the Insurance Ombudsman) and government service (CPGRAMS, RTI Online). Free legal aid from NALSA is a route for every kind. An emergency line about 112 sits on the form and at the top of crime reports. Four new knowledge files (17 files, 74 passages).
- Checked: `npm test` 117 of 117, contrast 61 of 61, link check 0 broken (3 to check by hand), a mock crime report in the browser (emergency note, routes).

## Dispute Check sample cases (17 Dec 2026)

- "Load a sample case" on Dispute Check: six illustrative examples, one per kind, labelled as invented. Checked in the browser (menu, loading the insurance sample, running it); `npm test` 118 of 118.

## Dispute Check: Option B without a verdict (17 Dec 2026)

- Each side's case (the strongest fair points for the person and for the other side, never weighed) and the facts that will matter most, in the Overview and the export. Two more kinds: family (violence at home, elderly parents' maintenance) and housing (RERA, State rent laws), each with a note that the rules depend on the State or personal law. Two knowledge files (19 files, 79 passages) and two samples.
- Checked: `npm test` 120 of 120, contrast 61 of 61, link check 0 broken (2 to check by hand), a mock housing report in the browser.

## Decision Check (17 Dec 2026)

- New workspace view for the ethics of decisions made by people: predicted consequences, each theory's stance, five area scores, alternatives, and a verdict (Ethical, Questionable, Unethical) computed by a fixed rule in `scoring.js`. Four illustrative samples. Phone bottom bar now has six items.
- Checked: `npm test` 125 of 125, contrast 61 of 61, a mock report in the browser (Verdict and Theories tabs), the phone bottom bar at 375px. Not run with the live model yet.

## Overloaded model (18 Dec 2026)

- A live Dispute Check fell back to mock because Gemini replied 503 (high demand) twice in a row, and Ethos retried without waiting. It now waits 5, 15 and 30 seconds between tries, in every mode, and the mock report says the AI model is busy.
- Checked with stub clients only. NOT RUN against a real overloaded model.

## Balanced home page (18 Dec 2026)

- The home page now gives the AI system check, Dispute Check and Decision Check the same space: what each needs, gives and leaves to people; one illustrative example each; what each is based on; who uses it; its limits. The headline and page title cover all three.
- "Follow one case" moved from the home page to `/platform`, which explains the AI system check. That page now says five steps (it still said four) and lists the Legal step and tab. The framework table and recent updates are on `/frameworks` only.
- The three "Check ..." buttons open the chosen check after signing up or signing in.

## Clearer names, source dot and faster reports (19 Dec 2026)

- Add New Case is now AI Model Check, and Quick Check is now Text Check, each with a line saying what it checks.
- The live/mock badge is now a small dot (filled = live, hollow = mock). A mock report still says in plain words that simple rules wrote it.
- Steps 1 to 4 of an AI report run at the same time, knowledge passages are read from the database once per report instead of five times, and prompts ask for shorter text. `[timing]` log lines show how long each step took.
- The speed gain with the real model: NOT RUN (no key on this machine).

## New name: EthiCheck (19 Dec 2026)

- Ethos is now EthiCheck on the site, in reports and exports, in the knowledge files and in the documents. Entries above this one keep the old name.
- Internal names stay `ethos`, because changing them would lose data or sign people out: the database, the session cookie, the browser storage keys, the package and the GitHub repository. Reports saved earlier keep the old name in their text.
- Trademark and domain checks: NOT RUN.

## More kinds of crime in Dispute Check (19 Dec 2026)

- "Crime or loss" now asks which kind: 21 named kinds and "Another crime, or not sure". Each shows only its own official routes. Lost documents cover marksheets, driving licence, RC, passport, Aadhaar, PAN and voter ID.
- New: `config/crimes.js`, two knowledge files, a sample case for a lost marksheet and driving licence, 3 tests. 133 of 133 tests pass.
- Some official pages were read only as search excerpts; README lists them. Live AI run with the new kinds: NOT RUN.

## Fewer 502 pages when the site wakes up (19 Dec 2026)

- The live site gave one "502 Bad Gateway" and then took 15.6 seconds to load, after being idle. The port now opens before the database is ready, early requests wait, and idle connections stay open for 120 seconds. 134 of 134 tests pass.
- Whether this removes the 502 on Render: NOT RUN until it is deployed.

## Steady scores (19 Dec 2026)

- The same case gave different scores on each run, because the model chose every number from 0 to 100 afresh. The model now follows a written score guide, and an unchanged case reuses the person's earlier live result and says so. 5 new tests; 139 of 139 pass.
- Live Gemini run with the score guide: NOT RUN.

## All four checks on the public pages, and Text Check samples (19 Dec 2026)

- Home, Platform, Solutions, Frameworks, Trust, About and the other public pages now explain all four checks, not mainly AI Model Check. Statements that were out of date were corrected (what the knowledge base holds, the request size limit, who sets the scores).
- Text Check has "Load a sample case" with four invented texts. 141 of 141 tests pass. The samples were tried in the browser with the basic rules; live Gemini: NOT RUN.

## 502 pages again (20 Dec 2026)

- Live test after the site had been idle: the first request got a 502 in 0.3 seconds from Render's router and never reached the app; the second waited 18 seconds and worked; the next six took about 0.2 seconds each. The cause is the free plan waking from sleep, not a crash.
- In the code: the database connection is now tried four times at start, and large libraries load on first use. Effect on Render: NOT RUN until it is deployed.

## Unverified or open

- Dispute Check has not been reviewed by a lawyer, and has not been run with the live model.

- MongoDB Atlas and persistence on Render: NOT RUN until the owner sets `MONGODB_URI` on Render.
- Indian and EU legal texts that could not be read from official sites are listed in the README under "Not completed or not verified".

- No real Gemini call has been made: there is no key on this machine. The live path is tested only with stub clients. `npm run demo:check` makes one real generation and one real embedding call once a key is set.
- How a real 429 body names its quota and retry delay is assumed from Google's documented error format, not observed.
- The keyword threshold was tuned on keyword scores only (0.04). The vector threshold (0.35) is untuned because there are no embeddings without a key. Layer 1 (ethical theories) often gets no passages from keywords.
- The PDF export was checked by applying the print stylesheet on screen, not by printing: the browser print dialog cannot be driven here.
- The report was checked at 360px for width only (no overflow in any view or tab); phone screenshots were too small to judge spacing in detail.
- The progress view's running and "Waiting for a free slot" states were not seen in the browser: mock reports finish in under a second. Their logic is covered by the server tests for `waiting`.
- Screen reader behaviour (announcements, dialog, tabs) was checked through the accessibility tree and focus, not with a real screen reader.
- The cross-origin check relies on the browser's Origin header; requests without one (non-browser clients) are allowed, which is normal.
- The View Transitions circle reveal was not visually inspected frame by frame; the theme change itself was checked.
- Public pages: a successful contact form send was tested by `contact.test.js`, not in the browser (to keep the dev database free of test enquiries).
- The Lens and the pipeline were checked with a mouse and keyboard on desktop; touch dragging was not tried on a real phone.
- Loading skeletons pulse until loading ends, with no pause button. Loading normally takes under a second; the pulse stops with reduced motion.
- Presentation mode was checked in the dark theme on a laptop screen, not on a projector.
