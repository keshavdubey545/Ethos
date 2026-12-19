// The rule-based fallback. When no AI model is available, or a live layer fails, the whole report
// comes from here instead. It reads the case for simple signals (domain, automation, data types,
// key phrases) and fills every section with the same shape as a live report. Same input, same output.
import { AXES, NAMES } from "./schemas.js";
import { clamp, overallScore, riskLevel } from "./scoring.js";
import { mockLegalLayer } from "./legal.js";

const MOCK_CONFIDENCE = 0.4; // low on purpose: a rule-based reading always deserves human review

// Phrases that make a case more or less risky. Each is checked against the whole case, lowercased.
const PATTERNS = {
  sensitiveDomain: /\b(hiring|recruit\w*|candidate\w*|resume\w*|cv\b|credit|loan\w*|patient\w*|triage|diagnos\w*|polic\w*|student\w*|exam\w*|welfare|benefit claims|insurance)/,
  policing: /\b(polic\w*|crime\w*|criminal|arrest\w*|offend\w*|law enforcement)/,
  sensitiveData: /\b(health|medical|biometric\w*|face\w*|facial|child\w*|minor\w*|genetic|ethnic\w*|religio\w*)/,
  personalData: /\b(personal data|names?|address\w*|e-?mail\w*|location\w*|profile\w*|social media)/,
  fullyAutomated: /\b(fully automated|automatically (reject|decid|approv|flag|deny|rank)\w*|without (any )?human)/,
  humanOversight: /\b(human review\w*|reviewed by|human in the loop|override\w*|appeal\w*|second opinion)/,
  biasTesting: /\b(bias (audit|test)\w*|fairness (test|audit|metric)\w*|disparate impact|tested across (groups|demographics))/,
  explanation: /\b(explain\w*|explanation\w*|reason codes?|model cards?)/,
  monitoring: /\b(monitor\w*|audit logs?|drift|post-launch|incident\w*)/,
  consent: /\b(consent\w*|opt[- ]?(out|in))/,
  security: /\b(encrypt\w*|access control\w*|penetration test\w*|anonymi[sz]\w*|pseudonymi[sz]\w*)/,
  irreversible: /\b(irreversible|permanent\w*|cannot be undone)/,
  societal: /\b(society|societal|population|city-wide|nationwide|millions)/,
  vulnerable: /\b(child\w*|elderly|patient\w*|vulnerable|minor\w*|disabled|disabilit\w*|refugee\w*|low-income)/,
  generative: /\b(generat\w*|chatbot\w*|language model\w*|llm\w*|assistant)/,
  prohibitedSignal: /\b(social scor\w*|subliminal|emotion recognition|predict\w* (whether|if|which) (a |an )?(person|individual)\w* will (commit|offend))/,
  ownership: /\b(responsible|owner\w*|accountab\w*|governance|policy|policies|committee)/,
  stakeholders: /\b(stakeholder\w*|consult\w*|co-design\w*|user research|workshop\w*)/,
  financial: /\b(credit|loan\w*|lend\w*|insur\w*|bank\w*)/,
};

// Words worth highlighting in the original text when they appear, with the reason.
const FLAG_RULES = [
  [/fully automated|automatically (?:rejects?|decides?|approves?|denies?|ranks?)|without (?:any )?human (?:review|involvement)/i, "Decisions made without a person checking them."],
  [/facial recognition|biometric(?: data)?/i, "Biometric data is sensitive and tightly regulated."],
  [/(?:health|medical) (?:records?|data)/i, "Health data is sensitive personal data."],
  [/predict\w*(?: \w+){0,3} (?:crime|offend\w*|risk)/i, "Predictions about people need strong evidence and oversight."],
  [/social media (?:activity|data|profiles?|posts?)/i, "Social media data can reveal sensitive traits and was not shared for this purpose."],
  [/(?:zip|post) ?codes?/i, "Location can stand in for ethnicity or income and cause indirect discrimination."],
  [/historical (?:data|decisions|hiring|records)/i, "Past decisions can carry past bias into the model."],
  [/children|minors?/i, "Children need extra protection."],
];

// Says whether the text mentions a pattern in a positive way. "No human review" does not
// count as human review: a match right after "no", "not", "without" or "never" is ignored.
function mentions(textValue, pattern) {
  const everywhere = new RegExp(pattern.source, "g");
  for (const match of textValue.matchAll(everywhere)) {
    const before = textValue.slice(Math.max(0, match.index - 25), match.index);
    if (!/\b(no|not|without|never|lacks?|nor)\b[^.,;]*$/.test(before)) return true;
  }
  return false;
}

// Reads the case into a set of yes/no signals.
export function readSignals(caseData, inputText) {
  // Only what the user wrote or chose; the form's own labels (mode, content type) are left out.
  const typed = Object.entries(caseData)
    .filter(([key]) => key !== "mode" && key !== "contentType")
    .map(([, value]) => [value].flat().join(" "));
  const all = [inputText, ...typed].join(" ").toLowerCase();
  const signals = Object.fromEntries(Object.entries(PATTERNS).map(([name, pattern]) => [name, mentions(all, pattern)]));
  const sensitivity = caseData.sensitivity ?? [];
  signals.sensitiveDomain ||= ["hiring", "finance", "healthcare", "education", "law enforcement", "public services"].includes(caseData.domain);
  signals.policing ||= caseData.domain === "law enforcement";
  signals.sensitiveData ||= sensitivity.some((s) => ["biometric", "health", "children's", "financial"].includes(s));
  signals.personalData ||= sensitivity.includes("personal");
  signals.fullyAutomated ||= caseData.automation === "fully automated";
  signals.humanOversight ||= caseData.automation === "human in the loop";
  signals.irreversible ||= caseData.reversibility === "irreversible";
  signals.societal ||= caseData.scope === "societal";
  signals.generative ||= caseData.modelType === "generative";
  signals.detailedCase = caseData.mode === "case";
  return signals;
}

// Adds up rule weights: each signal that is present moves the score up or down.
function weigh(signals, base, weights) {
  const total = Object.entries(weights).reduce((sum, [name, weight]) => sum + (signals[name] ? weight : 0), base);
  return clamp(Math.round(total), 5, 95);
}

// The five axis scores, each from its own rules.
function axisScores(s) {
  return {
    fairness: weigh(s, 25, { sensitiveDomain: 25, vulnerable: 10, fullyAutomated: 10, policing: 10, biasTesting: -15 }),
    privacy: weigh(s, 20, { sensitiveData: 25, personalData: 10, policing: 5, consent: -10, security: -10 }),
    transparency: weigh(s, 25, { fullyAutomated: 15, sensitiveDomain: 10, generative: 10, explanation: -15 }),
    safety: weigh(s, 20, { irreversible: 15, vulnerable: 15, societal: 10, policing: 10, monitoring: -10 }),
    accountability: weigh(s, 25, { fullyAutomated: 20, sensitiveDomain: 10, ownership: -10, humanOversight: -15, monitoring: -5 }),
  };
}

// Plain-language explanations for each axis, chosen by the signals that drove the score.
const AXIS_REASONS = {
  fairness: (s) => (s.sensitiveDomain ? "The system makes or shapes decisions about people in a sensitive area." : "The case gives few signs of decisions about individual people.") + (s.biasTesting ? " Bias testing is mentioned." : " Testing for bias across groups is not stated."),
  privacy: (s) => (s.sensitiveData ? "The system uses sensitive data such as health, biometric or children's data." : s.personalData ? "The system uses personal data." : "The case does not say that personal data is used.") + (s.consent ? " Consent is mentioned." : " Consent is not stated."),
  transparency: (s) => (s.explanation ? "Explanations are mentioned." : "The case does not say how people will learn why a result was reached.") + (s.fullyAutomated ? " Fully automated decisions make this more important." : ""),
  safety: (s) => (s.irreversible ? "Some effects cannot be undone." : "The case does not say whether harms can be reversed.") + (s.monitoring ? " Monitoring is mentioned." : " Monitoring after launch is not stated."),
  accountability: (s) => (s.humanOversight ? "A person reviews results." : s.fullyAutomated ? "Decisions are fully automated." : "Human oversight is not clearly stated.") + (s.ownership ? " Someone is named as responsible." : " No owner is named."),
};

// Layer 1: verdicts for the three schools of ethics, derived from the axis scores.
function mockTheories(axes, s) {
  const verdict = (score) => (score < 35 ? "acceptable" : score < 60 ? "conditional" : "problematic");
  const entry = (theory, score, summary, findings, pointsFor, pointsAgainst) => ({
    theory,
    verdict: verdict(score),
    score,
    summary,
    keyFindings: findings,
    details: { pointsFor, pointsAgainst },
    confidence: MOCK_CONFIDENCE,
    citations: [],
  });
  const avg = (...values) => Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return [
    entry(
      "utilitarian",
      avg(axes.fairness, axes.safety, axes.privacy),
      "This view weighs the benefits for everyone against the harms. The case should show that the gains outweigh the harms for the people most affected.",
      [s.sensitiveDomain ? "Errors would fall on people in a sensitive situation." : "The people who bear the costs are not clearly described.", s.societal ? "The effects reach a large population." : "The scale of the effects is not stated."],
      ["The system may save time or money."],
      [s.vulnerable ? "Vulnerable people could be harmed." : "Harms to individuals are not measured."],
    ),
    entry(
      "deontological",
      clamp(avg(axes.fairness, axes.privacy, axes.transparency, axes.accountability) + (s.fullyAutomated && !s.humanOversight ? 10 : 0), 0, 100),
      "This view asks whether people's rights are respected whatever the outcome. Consent, fair treatment and the right to an explanation matter most.",
      [s.consent ? "Consent is addressed." : "Consent is not stated.", s.fullyAutomated ? "People may be judged without a person involved." : "The role of human judgement is not fully described."],
      [s.explanation ? "Explanations are planned." : "No points stated."],
      [s.sensitiveData ? "Sensitive data is used." : "Duties to the people affected are not described."],
    ),
    entry(
      "virtue-care",
      clamp(avg(axes.accountability, axes.safety) + (s.vulnerable ? 10 : 0), 0, 100),
      "This view asks what a responsible organisation would do and how it cares for people who depend on the system.",
      [s.ownership ? "Someone is named as responsible." : "No one is named as responsible.", s.humanOversight ? "People can turn to a human." : "A route to a human is not stated."],
      [s.stakeholders ? "Affected people were consulted." : "No points stated."],
      [s.vulnerable ? "People who depend on the system may have little choice." : "Care for people affected is not described."],
    ),
  ];
}

// Layer 2: NIST coverage (higher is better) and IEEE 7000 review areas.
function mockOperational(s) {
  const coverage = (base, weights) => weigh(s, base, weights);
  const nist = [
    { function: "Govern", coverage: coverage(15, { ownership: 30, monitoring: 10, humanOversight: 10 }), gaps: s.ownership ? [] : ["No owner or policy is named for this system."] },
    { function: "Map", coverage: coverage(15, { detailedCase: 25, stakeholders: 15, sensitiveDomain: 5 }), gaps: s.detailedCase ? [] : ["The purpose, users and setting are only briefly described."] },
    { function: "Measure", coverage: coverage(10, { biasTesting: 30, monitoring: 20, explanation: 5 }), gaps: s.biasTesting ? [] : ["No test results across groups are given."] },
    { function: "Manage", coverage: coverage(10, { humanOversight: 25, monitoring: 15, security: 10 }), gaps: s.monitoring ? [] : ["No plan for monitoring or incidents is stated."] },
  ].map((item) => ({ ...item, citations: [] }));
  const status = (present) => (present ? "partial" : "not stated");
  const ieee7000 = [
    { area: NAMES.ieee7000[0], status: status(s.detailedCase), note: s.detailedCase ? "Use and setting are described in part." : "How and where the system is used is not stated." },
    { area: NAMES.ieee7000[1], status: status(s.stakeholders), note: s.stakeholders ? "Stakeholders are mentioned." : "The case does not say whether affected people were asked what matters to them." },
    { area: NAMES.ieee7000[2], status: "not stated", note: "The case does not show values turned into checkable requirements." },
    { area: NAMES.ieee7000[3], status: status(s.biasTesting), note: s.biasTesting ? "Some testing for harm is mentioned." : "No design changes made because of ethical risks are described." },
    { area: NAMES.ieee7000[4], status: status(s.monitoring || s.explanation), note: "Whether decisions about values are recorded is not stated." },
  ];
  return { nist, ieee7000 };
}

// The EU AI Act tier as a cautious indication. A prohibited signal is flagged for a person to check.
function mockEuTier(s) {
  if (s.prohibitedSignal) {
    return { tier: "prohibited", reasoning: "The case mentions a use that resembles a banned practice. A legal expert must check this before anything else.", obligations: ["Stop and get legal advice before any use in the EU."] };
  }
  if (s.sensitiveDomain || s.policing) {
    return {
      tier: "high",
      reasoning: "The system shapes decisions about people in an area the Act treats as high risk, such as jobs, education, credit, health or policing." + (s.policing ? " Some policing uses are banned outright, so a legal expert should confirm the tier." : ""),
      obligations: ["Assess and reduce risks before use", "Use good-quality data to limit discriminatory results", "Log activity so results can be traced", "Prepare technical documentation", "Give people effective oversight", "Keep the system accurate, robust and secure"],
    };
  }
  if (s.generative) {
    return { tier: "limited", reasoning: "The system interacts with people or generates content, so people must be told that AI is involved.", obligations: ["Tell people they are dealing with AI", "Make generated content identifiable"] };
  }
  return { tier: "minimal", reasoning: "Nothing in the case points to a regulated use. This should be confirmed as the case becomes more detailed.", obligations: [] };
}

// Which axis each published principle relates to, by the words in its name.
function axisForPrinciple(name) {
  const lower = name.toLowerCase();
  if (/fair|discrimination|human rights|inclusive/.test(lower)) return "fairness";
  if (/privacy|data/.test(lower)) return "privacy";
  if (/transparen|explainab|literacy|awareness/.test(lower)) return "transparency";
  if (/safety|robust|security|harm|well-being|sustainab/.test(lower)) return "safety";
  return "accountability";
}

// One principle check: a gap when its axis scores high, otherwise "not stated" (the mock cannot confirm alignment).
function principleCheck(name, axes) {
  const axis = axisForPrinciple(name);
  const high = axes[axis] >= 60;
  return {
    name,
    alignment: high ? "gap" : "not stated",
    note: high ? `The ${AXES.find((a) => a.id === axis).label.toLowerCase()} score is high for this case.` : "The case does not give enough detail to confirm this.",
    citations: [],
  };
}

// Layer 3: governance principles.
function mockGovernance(axes, s) {
  return {
    euAiAct: { ...mockEuTier(s), confidence: MOCK_CONFIDENCE, citations: [] },
    altai: NAMES.altai.map((name) => principleCheck(name, axes)),
    unesco: NAMES.unesco.map((name) => principleCheck(name, axes)),
    oecd: NAMES.oecd.map((name) => principleCheck(name, axes)),
  };
}

// A ready-made risk, action and owner for each axis.
const AXIS_PLAYBOOK = {
  fairness: { title: "Unfair results for some groups", affected: "People the system decides about", action: "Test results separately for each affected group before launch and every quarter", owner: "Data science lead", effort: "medium" },
  privacy: { title: "Misuse or exposure of personal data", affected: "People whose data is used", action: "Collect only the data needed, set retention limits and record the legal basis", owner: "Data protection officer", effort: "medium" },
  transparency: { title: "People cannot understand or challenge results", affected: "People the system decides about", action: "Give each person a plain reason for the result and a way to challenge it", owner: "Product manager", effort: "low" },
  safety: { title: "Errors that cause lasting harm", affected: "People who rely on the results", action: "Monitor errors after launch and set a threshold that pauses the system", owner: "Engineering lead", effort: "medium" },
  accountability: { title: "No one answers for decisions", affected: "The organisation and the people affected", action: "Name an accountable owner and require human review of negative decisions", owner: "Executive sponsor", effort: "low" },
};

// Layer 5: summary, axes, risks, trade-offs, plan, flagged phrases and assumptions.
function mockSynthesis(axes, s, inputText) {
  const axisList = AXES.map(({ id }) => ({ axis: id, score: axes[id], explanation: AXIS_REASONS[id](s), confidence: MOCK_CONFIDENCE, citations: [] }));
  const ranked = [...axisList].sort((a, b) => b.score - a.score);
  const chosen = ranked.filter((a) => a.score >= 40).slice(0, 4);
  const riskAxes = chosen.length > 0 ? chosen : ranked.slice(0, 1);
  const impact = clamp(3 + (s.sensitiveDomain || s.irreversible ? 1 : 0) + (s.vulnerable ? 1 : 0), 1, 5);
  const risks = riskAxes.map((a, i) => ({
    id: `R${i + 1}`,
    title: AXIS_PLAYBOOK[a.axis].title,
    description: a.explanation,
    axis: a.axis,
    likelihood: clamp(1 + Math.floor(a.score / 20), 1, 5),
    impact,
    affected: [AXIS_PLAYBOOK[a.axis].affected],
    citations: [],
  }));
  const roadmap = risks.map((risk, i) => {
    const product = risk.likelihood * risk.impact;
    return {
      id: `M${i + 1}`,
      priority: product >= 15 ? "P0" : product >= 8 ? "P1" : "P2",
      action: AXIS_PLAYBOOK[risk.axis].action,
      owner: AXIS_PLAYBOOK[risk.axis].owner,
      effort: AXIS_PLAYBOOK[risk.axis].effort,
      riskIds: [risk.id],
      estimatedReduction: Math.round(axes[risk.axis] / 6),
    };
  });
  const overall = overallScore(axisList);
  const top = ranked[0];
  return {
    executiveSummary: [
      `EthiCheck's rule-based check rates this case ${riskLevel(overall)} overall, with ${AXES.find((a) => a.id === top.axis).label.toLowerCase()} the weakest area.`,
      `The main concern is ${risks[0].title.toLowerCase()}.`,
      "This basic report comes from simple rules, not from an AI model, so a person should review it before anyone relies on it.",
    ].join(" "),
    axes: axisList,
    risks,
    tradeOffs: mockTradeOffs(s),
    roadmap,
    flaggedPhrases: FLAG_RULES.map(([pattern, reason]) => ({ match: pattern.exec(inputText), reason }))
      .filter((f) => f.match)
      .map((f) => ({ text: f.match[0], reason: f.reason })),
    assumptions: [
      "This report comes from EthiCheck's simple rules, not from an AI model.",
      "Points the case does not mention were treated as not stated.",
    ],
  };
}

// Common tensions, chosen by the signals in the case.
function mockTradeOffs(s) {
  const list = [];
  if (s.fullyAutomated || s.sensitiveDomain) {
    list.push({ optionA: "Full automation for speed and cost", optionB: "Human review of each negative decision", tension: "Review adds cost and delay but catches errors that matter to people.", recommendation: "Automate positive outcomes and send negative ones to a person." });
  }
  if (s.sensitiveData || s.personalData) {
    list.push({ optionA: "More data for better accuracy", optionB: "Less data for stronger privacy", tension: "Extra data may improve results but raises the harm if it leaks or is misused.", recommendation: "Start with the minimum data and add more only with evidence that it helps." });
  }
  list.push({ optionA: "Launch now", optionB: "Test across groups first", tension: "Testing delays the benefits but finds unfair results before they reach people.", recommendation: "Run a limited pilot with group-level testing before a full launch." });
  return list.map((item, i) => ({ id: `T${i + 1}`, ...item }));
}

// Builds all five layers from rules. Returns the same shape as the five live layers.
export function mockLayers(caseData, inputText) {
  const s = readSignals(caseData, inputText);
  const axes = axisScores(s);
  const governance = mockGovernance(axes, s);
  return {
    1: { theories: mockTheories(axes, s) },
    2: mockOperational(s),
    3: governance,
    4: mockLegalLayer(s, governance.euAiAct.tier, caseData.domain),
    5: mockSynthesis(axes, s, inputText),
  };
}
