// The legal perspective of a report. The model (or the mock) says how relevant each law seems;
// this file decides which laws to show for the case's regions and adds every fact (names, status,
// links, penalties, authorities) from config/laws.js. The model's text never names an authority.
import { LEGAL_NOTE, RELEVANCE, authorityById, laws } from "../../config/laws.js";

const EU_COUNTRIES = [
  "austria", "belgium", "bulgaria", "croatia", "cyprus", "czechia", "czech republic", "denmark", "estonia", "finland",
  "france", "germany", "greece", "hungary", "ireland", "italy", "latvia", "lithuania", "luxembourg", "malta",
  "netherlands", "poland", "portugal", "romania", "slovakia", "slovenia", "spain", "sweden",
  // EEA countries outside the EU also apply the GDPR.
  "iceland", "liechtenstein", "norway",
];
const REGION_WORDS = {
  india: /\b(india|indian|bharat|mumbai|delhi|bengaluru|bangalore|chennai|hyderabad|kolkata|pune)\b/i,
  eu: new RegExp(`\\b(eu|e\\.u\\.|european union|europe|european|eea|${EU_COUNTRIES.join("|")})\\b`, "i"),
};
const RELEVANT = new Set(["likely applies", "may apply"]);

// Which of India and the EU the case mentions, from its regions and text.
// When it names neither, both are shown and the report says the regions were not stated.
export function caseRegions(caseData, inputText = "") {
  const words = [...(caseData.regions ?? []), caseData.text ?? "", caseData.description ?? "", inputText].join(" ");
  const found = Object.keys(REGION_WORDS).filter((region) => REGION_WORDS[region].test(words));
  return found.length > 0 ? { regions: found, stated: true } : { regions: Object.keys(REGION_WORDS), stated: false };
}

// Says whether a law belongs in this report: its region is in play, and a domain-only law
// (such as the RBI guidance for finance) matches the case's domain or was judged relevant anyway.
function lawIsShown(law, regions, domain, relevance) {
  if (!regions.includes(law.region)) return false;
  if (!law.domains) return true;
  return law.domains.includes(domain) || RELEVANT.has(relevance);
}

// Lists the authorities for the laws that seem to apply, each once, with the laws that bring it in.
function authoritiesFor(shownLaws) {
  const byId = new Map();
  for (const law of shownLaws.filter((l) => RELEVANT.has(l.relevance))) {
    for (const id of law.authorityIds) {
      const authority = authorityById(id);
      if (!byId.has(id)) byId.set(id, { ...authority, forLaws: [] });
      byId.get(id).forLaws.push(law.shortName);
    }
  }
  return [...byId.values()];
}

// Builds the legal section of a report from the checked layer 4 result.
export function buildLegalSection(caseData, inputText, legalLayer) {
  const { regions, stated } = caseRegions(caseData, inputText);
  const findings = new Map(legalLayer.legal.map((item) => [item.law, item]));
  const shownLaws = laws
    .map((law) => ({ law, finding: findings.get(law.id) }))
    .filter(({ law, finding }) => finding && lawIsShown(law, regions, caseData.domain, finding.relevance))
    .map(({ law, finding }) => ({
      id: law.id,
      region: law.region,
      shortName: law.shortName,
      name: law.name,
      kind: law.kind,
      status: law.status,
      penalties: law.penalties ?? null,
      url: law.url,
      checkedOn: law.checkedOn,
      authorityIds: law.authorities,
      relevance: finding.relevance,
      reasoning: finding.reasoning,
      clarityQuestions: finding.clarityQuestions,
      citations: finding.citations,
      ...(finding.unsourced ? { unsourced: true } : {}),
    }))
    // Most relevant first; within a level, the order of config/laws.js.
    .sort((a, b) => RELEVANCE.indexOf(a.relevance) - RELEVANCE.indexOf(b.relevance));
  return {
    regions,
    regionsStated: stated,
    note: LEGAL_NOTE,
    laws: shownLaws.map(({ authorityIds, ...law }) => law),
    authorities: authoritiesFor(shownLaws).map(({ id, name, role, url, urlLabel, forLaws }) => ({ id, name, role, url, urlLabel, forLaws })),
  };
}

// The rule-based legal layer for mock reports: same shape as the live layer 4.
// signals come from mockAnalyzer's readSignals; euTier is the mock governance layer's tier.
export function mockLegalLayer(signals, euTier, domain) {
  const personal = signals.personalData || signals.sensitiveData;
  const finance = domain === "finance" || signals.financial;
  const dataQuestions = ["Which personal data does the system collect or infer, and from whom?", "Where do the people affected live, and where is the data processed?"];
  const entry = (law, relevance, reasoning, clarityQuestions) => ({ law, relevance, reasoning, clarityQuestions, citations: [] });
  return {
    legal: [
      entry(
        "india-dpdp",
        personal ? "likely applies" : "not stated",
        personal
          ? "The case describes personal data about people. If any of them are in India, India's data protection law sets duties on notice, consent, security and breach reporting."
          : "The case does not say whether personal data is used. If it is, and people in India are affected, this law would apply.",
        dataQuestions,
      ),
      entry(
        "india-it-act",
        "may apply",
        "Any AI system run on computers in India can be part of a cyber security incident. Teams should know how incidents are reported.",
        ["Who in the team handles a security incident that affects this system?"],
      ),
      entry(
        "india-rbi-ai",
        finance ? "likely applies" : "unlikely",
        finance
          ? "The case is about financial services, where India's central bank has issued guidance on responsible AI."
          : "The case does not describe financial products or services.",
        finance ? ["Is the organisation regulated by the Reserve Bank of India?"] : [],
      ),
      entry(
        "eu-gdpr",
        personal ? "likely applies" : "not stated",
        personal
          ? "The case describes personal data about people. If any of them are in the EU or EEA, the GDPR applies to that processing."
          : "The case does not say whether personal data is used. If it is, and people in the EU are affected, the GDPR would apply.",
        dataQuestions,
      ),
      entry(
        "eu-ai-act",
        euTier === "minimal" ? "unlikely" : "likely applies",
        euTier === "minimal"
          ? "The rule-based check places this case in the minimal risk tier, which carries no specific duties under the Act."
          : `The rule-based check places this case in the ${euTier} tier, which carries duties under the Act if the system is used in the EU.`,
        ["Is the system placed on the market or used in the EU?", "Is the organisation the provider of the system, or a deployer using someone else's?"],
      ),
    ],
  };
}
