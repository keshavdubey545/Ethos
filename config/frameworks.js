// The single source of truth for framework names, dates, statuses and links.
// The AI model never supplies these facts, because a model's knowledge goes out of date.
// When something changes, edit it here and update checkedOn.

const CHECKED_ON = "2026-12-15";

export const frameworks = [
  {
    id: "nist-ai-rmf",
    shortName: "NIST AI RMF",
    name: "NIST AI Risk Management Framework 1.0",
    issuer: "US National Institute of Standards and Technology",
    kind: "Voluntary framework",
    status: "Current published version. A successor is in public draft.",
    published: "2023-01-26",
    checkedOn: CHECKED_ON,
    url: "https://www.nist.gov/itl/ai-risk-management-framework",
    principles: ["Govern", "Map", "Measure", "Manage"],
    update: {
      title: "A draft successor was published on 9 December 2026",
      summary:
        "NIST calls the draft the Super Intelligence Risk Management Framework 2.0. " +
        "It keeps the four functions and is designed to be compatible with version 1.0. " +
        "It adds a focus on generative and agentic systems. EthiCheck assesses against version 1.0 until the new version is final.",
      commentsClose: "2027-02-08",
      url: "https://www.nist.gov/itl/si-risk-management-framework",
    },
  },
  {
    id: "eu-ai-act",
    shortName: "EU AI Act",
    name: "EU Artificial Intelligence Act",
    issuer: "European Union",
    kind: "Binding law",
    status: "In force, applying in stages. Amended in July 2026.",
    published: "2024-07-12",
    checkedOn: CHECKED_ON,
    url: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj",
    // EthiCheck tier names. "limited" is what the Commission calls transparency risk.
    principles: ["prohibited", "high", "limited", "minimal"],
    update: {
      title: "High-risk duties were moved to December 2027 and August 2028",
      summary:
        "Regulation (EU) 2026/1744, the Digital Omnibus on AI, has been in force since 27 July 2026. " +
        "It delayed the high-risk duties and added two prohibitions, on non-consensual intimate imagery " +
        "and on child sexual abuse material.",
      url: "https://eur-lex.europa.eu/eli/reg/2026/1744/oj",
    },
    // appliesTo links a date to the tier shown in a report.
    timeline: [
      { date: "2025-02-02", appliesTo: "prohibited", label: "The original prohibited practices and the AI literacy duty apply" },
      { date: "2025-08-02", appliesTo: "general-purpose", label: "Duties for general-purpose AI models apply" },
      { date: "2026-08-02", appliesTo: "limited", label: "The Act applies generally, including transparency duties" },
      { date: "2026-12-02", appliesTo: "prohibited", label: "Two added prohibitions apply: non-consensual intimate imagery and child sexual abuse material" },
      { date: "2026-12-02", appliesTo: "limited", label: "Generative systems already on the market before 2 August 2026 must make their output identifiable" },
      { date: "2027-12-02", appliesTo: "high", label: "High-risk duties apply to the stand-alone uses listed in Annex III, such as hiring and credit scoring" },
      { date: "2028-08-02", appliesTo: "high", label: "High-risk duties apply to AI in regulated products covered by Annex I" },
    ],
  },
  {
    id: "altai",
    shortName: "ALTAI",
    name: "Assessment List for Trustworthy AI",
    issuer: "European Commission High-Level Expert Group on AI",
    kind: "Voluntary self-assessment",
    status: "Final version",
    published: "2020-07-17",
    checkedOn: CHECKED_ON,
    url: "https://digital-strategy.ec.europa.eu/en/library/assessment-list-trustworthy-artificial-intelligence-altai-self-assessment",
    principles: [
      "Human agency and oversight",
      "Technical robustness and safety",
      "Privacy and data governance",
      "Transparency",
      "Diversity, non-discrimination and fairness",
      "Societal and environmental well-being",
      "Accountability",
    ],
  },
  {
    id: "unesco",
    shortName: "UNESCO",
    name: "UNESCO Recommendation on the Ethics of Artificial Intelligence",
    issuer: "UNESCO",
    kind: "International recommendation",
    status: "Adopted, not legally binding",
    published: "2021-11-23",
    checkedOn: CHECKED_ON,
    url: "https://www.unesco.org/en/artificial-intelligence/recommendation-ethics",
    principles: [
      "Proportionality and do no harm",
      "Safety and security",
      "Right to privacy and data protection",
      "Multi-stakeholder and adaptive governance and collaboration",
      "Responsibility and accountability",
      "Transparency and explainability",
      "Human oversight and determination",
      "Sustainability",
      "Awareness and literacy",
      "Fairness and non-discrimination",
    ],
  },
  {
    id: "oecd",
    shortName: "OECD",
    name: "OECD AI Principles",
    issuer: "Organisation for Economic Co-operation and Development",
    kind: "International recommendation",
    status: "Updated May 2024, not legally binding",
    published: "2019-05-22",
    checkedOn: CHECKED_ON,
    url: "https://oecd.ai/en/ai-principles",
    principles: [
      "Inclusive growth, sustainable development and well-being",
      "Human rights and democratic values, including fairness and privacy",
      "Transparency and explainability",
      "Robustness, security and safety",
      "Accountability",
    ],
  },
  {
    id: "ieee-7000",
    shortName: "IEEE 7000",
    name: "IEEE 7000-2021, Model Process for Addressing Ethical Concerns during System Design",
    issuer: "IEEE Standards Association",
    kind: "Voluntary process standard",
    status: "Active",
    published: "2021-09-15",
    checkedOn: CHECKED_ON,
    url: "https://standards.ieee.org/ieee/7000/6781/",
    // Review areas used by EthiCheck. These are not quoted headings from the standard.
    principles: [
      "Concept of operations and context",
      "Ethical values elicitation and prioritisation",
      "Ethical requirements",
      "Ethical risk-based design",
      "Transparency management",
    ],
  },
];

export const theories = [
  {
    id: "utilitarian",
    name: "Utilitarian",
    lens: "Outcomes",
    links: [{ label: "Consequentialism, Stanford Encyclopedia of Philosophy", url: "https://plato.stanford.edu/entries/consequentialism/" }],
  },
  {
    id: "deontological",
    name: "Deontological",
    lens: "Duties",
    links: [{ label: "Deontological Ethics, Stanford Encyclopedia of Philosophy", url: "https://plato.stanford.edu/entries/ethics-deontological/" }],
  },
  {
    id: "virtue-care",
    name: "Virtue and care",
    lens: "Character and care",
    links: [
      { label: "Virtue Ethics, Stanford Encyclopedia of Philosophy", url: "https://plato.stanford.edu/entries/ethics-virtue/" },
      { label: "Care Ethics, Internet Encyclopedia of Philosophy", url: "https://iep.utm.edu/care-ethics/" },
    ],
  },
];

// Finds one framework by its id. Returns undefined if the id is unknown.
export function getFramework(id) {
  return frameworks.find((framework) => framework.id === id);
}

// Lists the EU AI Act dates for one tier and says whether each has passed.
// "today" is a parameter so that tests can use a fixed date.
export function euDatesForTier(tier, today = new Date()) {
  const todayText = today.toISOString().slice(0, 10);
  return getFramework("eu-ai-act")
    .timeline.filter((entry) => entry.appliesTo === tier)
    // ISO dates sort correctly as text, so a plain comparison is enough.
    .map((entry) => ({ ...entry, inEffect: entry.date <= todayText }));
}
