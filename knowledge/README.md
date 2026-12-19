# EthiCheck knowledge base

These files are what EthiCheck searches before it analyses a case. They are **summaries written for EthiCheck in its own words**. They are not official text. The app should show them as "EthiCheck summary of ..." next to a link to the official source.

Each `##` heading is one topic and becomes one passage. `npm run ingest` ignores this README.

## How each source was read on 15 December 2026

| File | Read from | Note |
|---|---|---|
| nist-ai-rmf.md | NIST AI Resource Center pages for AI RMF 1.0, sections 3 and 5 | |
| eu-ai-act.md | European Commission AI Act page, and a law firm's marked-up copy of the amended Act (Osborne Clarke, 10 August 2026) for article details | EUR-Lex could not be opened directly. Check article references there before relying on them. |
| altai.md | European Commission pages for ALTAI and the Ethics Guidelines | The PDF checklist itself was not read |
| unesco-recommendation.md | UNESCO overview page and a copy of the full Recommendation | |
| oecd-ai-principles.md | OECD legal instrument, PDF version | |
| ieee-7000.md | IEEE's public description only | The standard itself was not read |
| normative-ethical-theories.md | Stanford Encyclopedia of Philosophy (three entries), Internet Encyclopedia of Philosophy (one entry) | |

## Keeping it current

1. Open the official source and compare.
2. Edit the summary in your own words, and update `version` and `retrieved_on`.
3. Change dates and statuses in `config/frameworks.js`, not here.
4. Run `npm run ingest`.

Check again after 8 February 2027, when comments close on NIST's draft successor, and before each major presentation.
