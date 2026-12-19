// Illustrative data for "Follow one case" on the Platform page. Hand-written, labelled on the page.
// Passage titles and headings are real section names from knowledge/; the match scores are invented.
// The numbers follow EthiCheck's own rules: overall = average of the five axes, and the
// projected residual = overall minus the reductions of the ticked actions.

export const followPassages = [
  { label: "EthiCheck summary of EU Artificial Intelligence Act", heading: "High-risk uses: employment, education and essential services", score: 0.71 },
  { label: "EthiCheck summary of NIST AI Risk Management Framework (AI RMF 1.0)", heading: "Three kinds of bias", score: 0.58 },
  { label: "EthiCheck summary of OECD AI Principles", heading: "Transparency and explainability", score: 0.49 },
];

export const followAxes = [
  { label: "Fairness and non-discrimination", score: 72 },
  { label: "Privacy and data protection", score: 41 },
  { label: "Transparency and explainability", score: 63 },
  { label: "Safety and robustness", score: 38 },
  { label: "Accountability and human oversight", score: 66 },
];

export const followActions = [
  { id: "a1", priority: "P0", action: "Test the results separately for each group before launch.", reduction: 12 },
  { id: "a2", priority: "P0", action: "Let every rejected applicant ask a person to look again.", reduction: 10 },
  { id: "a3", priority: "P1", action: "Tell applicants that an AI model ranks their application.", reduction: 6 },
  { id: "a4", priority: "P1", action: "Remove features that can stand in for age, such as graduation year.", reduction: 8 },
];
