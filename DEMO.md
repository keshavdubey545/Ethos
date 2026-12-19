# Demo guide

For a live presentation of EthiCheck to a room of decision makers. Read it the day before, and run through it once on the laptop and network you will use.

## Before the room

- Run `npm run demo:check` on the demo machine and network. Every line should say PASS. Fix anything that fails using the "Fix:" line under it. It makes one real generation and one real embedding call, so it uses two of today's AI requests, and it tells you how many reports today's allowance still covers.
- Sign in to the account you will present with. Set the theme you want (dark reads well on most projectors; check yours).
- Open these tabs in order: the home page, `/app#new-case`, `/about/technology`, `/trust`.
- Set the browser zoom so the home page headline fills the projected width without a horizontal scroll bar.

## The six-minute script

| Time | Where | What to do | What to say |
|---|---|---|---|
| 0:00 to 0:30 | Home | Move the lens slowly across the case. Switch from Outcomes to Duties to Character and care. | "The same paragraph. Each school of ethics notices something different." Then scroll once to the four checks: "EthiCheck does this for AI systems and for any piece of text, and it also has a check for disputes in India and one for decisions made by people." |
| 0:30 to 1:15 | Workspace, AI Model Check | Choose the hiring sample, show that every field is filled, go to Review and press Analyse. | "This is a real case description, about 180 words. It goes to the engine now." |
| 1:15 to 2:45 | `/about/technology` | While it runs, press Play on the pipeline, then switch "With and without sources". | "Before the AI answers, EthiCheck looks up passages from official sources, and every claim that relies on one carries a citation. It looks things up before it answers, and shows you where it looked." |
| 2:45 to 3:45 | The finished report, Board brief | Point at the overall score, then the highest single area beside it, then the top risks and actions. Press Present if the room is large. | "One score, and beside it the worst area, because an average can hide one severe problem. Three risks, three actions, and a person reviews it before anyone acts." |
| 3:45 to 4:15 | Standards tab | Open one "Why this score?" and follow a citation to its official source. | "This is EthiCheck's summary of the source, and this link goes to the official text. You can check every claim." |
| 4:15 to 5:00 | Roadmap tab | Tick the P0 actions and watch the projected residual risk fall. | "This is the plan. Tick what your team commits to, and you see the projected effect. It is an estimate, and it says so." |
| 5:00 to 6:00 | `/trust` | Scroll to where case text is sent, then to "What we do not have yet". | "Here is where your data goes, and here is what we do not have yet: no audit, no certification, no single sign-on. We would rather you hear it from us." |

## If something goes wrong

- **Prepare the day before.** Run all three sample cases with the live model, so finished live reports are already in the Case Library. If the live analysis is slow or fails in the room, open one of those.
- **Keep PDFs on the laptop.** Export the three sample reports as PDF (Export tab, Save as PDF) and keep them on the desktop in case the network fails.
- **If a mock report appears**, say so openly: "This one is a basic report, written by simple rules. The AI model was not reachable, and EthiCheck says so at the top of the report and in every export." The hollow dot beside the title is your own quick signal; a filled dot means a live AI report. Then open a prepared live report.
- **If the network fails completely**, show the PDFs and the `/trust` page from memory. Do not improvise numbers.

## Likely questions and honest answers

1. **How is this different from asking a chatbot?** A chatbot answers from memory and rarely shows its sources. EthiCheck looks up passages from a fixed library of official frameworks first, cites them, computes the scores itself from structured answers, and checks every answer against a schema. The same case always goes through the same four steps.

2. **Who is liable if a report is wrong?** The organisation that makes the decision. EthiCheck says on every report that it supports and does not replace human ethics review and legal counsel. The terms of use are still a draft for legal review.

3. **How accurate are the scores?** They are estimates from the text you provide, and they have not yet been validated against reviews by human experts. That validation is on the road ahead. Each finding shows its confidence and its reasoning so a reviewer can disagree with it.

4. **Where does our data go?** It is stored in the EthiCheck database on the server that runs it. Case text is sent to Google's Gemini API for analysis. The Trust page states what Google's terms say about that, which depends on whether the account is paid.

5. **What happens when the law changes?** Framework facts live in one file that is checked by hand, with the date of the last check shown on the site. The knowledge base is re-loaded from updated summaries. The recent EU AI Act amendment is an example: it is already reflected, with its dates.

6. **Is this legal advice?** No. The EU AI Act tier is an indication for your lawyers, and the report says so.

7. **Which frameworks does it cover?** NIST AI RMF, the EU AI Act, ALTAI, the UNESCO Recommendation, the OECD AI Principles, and IEEE 7000 review areas, plus three schools of ethics. National laws and sector rules are not covered yet.

8. **Can it be wrong about a source?** Yes. The model can misread a passage it was given. That is why every citation links to the passage and the official text, and why a person reviews every report.

9. **Does it work for our sector?** It works on any written description of an AI system. The Solutions page shows examples for healthcare, finance, hiring, education and public services. Sector rules beyond the six frameworks are not in the knowledge base yet.

10. **Is it certified or audited?** No. There is no independent security audit or certification yet, and the Trust page says so.

11. **Can our team share reports?** Not yet. Every report belongs to one account. Team workspaces and single sign-on are on the road ahead.

12. **What would a pilot look like?** A few of your AI systems, assessed by the people who own them, with the reports reviewed together, and a scope agreed first. [Owner: add duration and terms.]

13. **What does it cost?** [Owner: pricing to be decided.]

14. **What will the funding pay for?** [Owner: amount and use of funds.] The road ahead on the About page lists the next work: team workspaces and single sign-on, more sources, validation of the scores, and an independent security audit.

15. **How big is the market?** [Owner: market size, with its source.]

16. **Does it tell us which laws apply?** It gives an indication for your lawyers, not legal advice. The Legal tab says how relevant India's DPDP Act and Rules, the IT Act, the RBI's AI guidance, the GDPR and the EU AI Act seem for the case, what the team must settle, and which authorities are involved. The laws and authorities come from EthiCheck's own checked list with official links; the AI only judges relevance.

17. **Can we upload our own documents?** Yes: a PDF, Word or text file in Text Check. EthiCheck reads the text in memory, shows it for you to check, and does not keep the file.

18. **Where is the data kept?** In a MongoDB database. [Owner: say which Atlas region you chose.]

19. **Can EthiCheck help with a dispute between people or companies?** Only to prepare: Dispute Check covers consumer, workplace, online, insurance and government-service disputes in India, and helps victims of a crime find the official routes (112, an FIR, the women's helpline, cybercrime). Under crime you can choose from 21 named kinds, including a lost marksheet or driving licence. It also covers family and housing disputes, and sets out each side's case, but it never says which side is stronger. It explains the issues, the official routes such as the National Consumer Helpline or SAMADHAN, and what to bring to a lawyer. It never says who is right.

20. **Can EthiCheck judge a decision made by people?** Decision Check predicts the consequences, gives each ethical theory's view, scores five areas of ethical risk and suggests alternatives. The verdict (Ethical, Questionable, Unethical) is computed by EthiCheck with a rule shown on the report, not by the AI.
