// The single source of truth for the laws and authorities in a report's legal perspective.
// Every fact here was read on an official page (the url beside it) on the checkedOn date.
// The AI model only says how relevant each law seems; it never supplies names, sections,
// dates, penalties or authorities. When something changes, edit it here and update checkedOn.

const CHECKED_ON = "2026-12-16";

const DPDP_RULES_PDF = "https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf";

// Bodies a team may have to deal with. Shown only when a law that involves them seems relevant.
export const authorities = [
  {
    id: "dpb-india",
    region: "india",
    name: "Data Protection Board of India",
    role:
      "Receives reports of personal data breaches from data fiduciaries and holds inquiries under the Digital Personal Data Protection Act. " +
      "It works as a digital office, and its orders can be appealed to the Appellate Tribunal.",
    url: DPDP_RULES_PDF,
    urlLabel: "DPDP Rules, 2025 (Gazette of India, MeitY)",
  },
  {
    id: "meity",
    region: "india",
    name: "Ministry of Electronics and Information Technology (MeitY)",
    role: "The Government of India ministry that notified the Digital Personal Data Protection Rules, 2025.",
    url: "https://www.meity.gov.in/",
    urlLabel: "meity.gov.in",
  },
  {
    id: "cert-in",
    region: "india",
    name: "Indian Computer Emergency Response Team (CERT-In)",
    role:
      "The national nodal agency for responding to computer security incidents. It collects incident reports and issues alerts, " +
      "advisories and guidelines, including guidance on AI security.",
    url: "https://www.cert-in.org.in/",
    urlLabel: "cert-in.org.in",
  },
  {
    id: "rbi",
    region: "india",
    name: "Reserve Bank of India (RBI)",
    role: "Issued guidance on the responsible adoption of AI for entities in the financial sector, and says it may issue specific regulations.",
    url: "https://www.rbi.org.in/",
    urlLabel: "rbi.org.in",
  },
  {
    id: "eu-dpa",
    region: "eu",
    name: "National data protection authority in each EU and EEA country",
    role: "Supervises the GDPR in its country and handles complaints. The European Data Protection Board lists every authority and its website.",
    url: "https://www.edpb.europa.eu/about-edpb/our-members_en",
    urlLabel: "EDPB list of members",
  },
  {
    id: "edpb",
    region: "eu",
    name: "European Data Protection Board (EDPB)",
    role:
      "An independent EU body that keeps the GDPR applied consistently: it gives guidance, advises the Commission and settles disputes " +
      "between national authorities with binding decisions.",
    url: "https://www.edpb.europa.eu/",
    urlLabel: "edpb.europa.eu",
  },
  {
    id: "eu-ai-office",
    region: "eu",
    name: "European AI Office",
    role:
      "Enforces the AI Act rules for general-purpose AI models, for AI systems built on the same provider's general-purpose model, " +
      "and for AI in designated very large online platforms and search engines. It runs a complaints tool.",
    url: "https://digital-strategy.ec.europa.eu/en/policies/ai-office",
    urlLabel: "European Commission: AI Office",
  },
  {
    id: "eu-msa",
    region: "eu",
    name: "National market surveillance authority for the AI Act",
    role:
      "Investigates and enforces the AI Act for other AI systems, including the prohibitions and high-risk rules, and accepts complaints " +
      "from any person. The Commission lists each country's single point of contact; some designations are still pending.",
    url: "https://digital-strategy.ec.europa.eu/en/policies/market-surveillance-authorities-under-ai-act",
    urlLabel: "European Commission: market surveillance authorities",
  },
];

// The laws EthiCheck checks. "region" decides when a law is shown; "domains", when set, limits a law to those case domains.
export const laws = [
  {
    id: "india-dpdp",
    region: "india",
    shortName: "DPDP Act and Rules",
    name: "Digital Personal Data Protection Act, 2023 and Digital Personal Data Protection Rules, 2025",
    kind: "Binding law",
    status:
      "The Rules were notified on 13 November 2025 (G.S.R. 846(E)). Rules 1, 2 and 17 to 21 applied on publication, " +
      "rule 4 applies one year after publication, and rules 3, 5 to 16, 22 and 23 apply eighteen months after publication.",
    covers: "Personal data of people in India: notice and consent, security safeguards, breach reporting, children's data and extra duties for significant data fiduciaries.",
    checkedOn: CHECKED_ON,
    url: DPDP_RULES_PDF,
    authorities: ["dpb-india", "meity"],
  },
  {
    id: "india-it-act",
    region: "india",
    shortName: "IT Act, 2000",
    name: "Information Technology Act, 2000",
    kind: "Binding law",
    status: "CERT-In acts as the national agency for computer security incidents under this Act, as amended in 2008.",
    covers: "Computer resources and cyber security incidents, including incidents that affect AI systems.",
    checkedOn: CHECKED_ON,
    url: "https://www.cert-in.org.in/s2cMainServlet?pageid=PUBWEL01",
    authorities: ["cert-in"],
  },
  {
    id: "india-rbi-ai",
    region: "india",
    domains: ["finance"],
    shortName: "RBI AI guidance",
    name: "Guidance on Responsible Adoption of Artificial Intelligence (RAAI Guidance) in the Financial Sector, 2026",
    kind: "Regulator guidance",
    status: "Announced by the Reserve Bank of India on 10 December 2026. Principle-based; the RBI says it will update it and may issue specific regulations.",
    covers:
      "Entities in the AI value chain for financial products and services in India: AI strategy and policy, lifecycle management, " +
      "third-party AI, customer protection, security and resilience, and independent oversight.",
    checkedOn: CHECKED_ON,
    url: "https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=64170",
    authorities: ["rbi"],
  },
  {
    id: "eu-gdpr",
    region: "eu",
    shortName: "GDPR",
    name: "General Data Protection Regulation (Regulation (EU) 2016/679)",
    kind: "Binding law",
    status: "Entered into force on 24 May 2016 and applies since 25 May 2018. It is part of the EEA Agreement.",
    covers: "Processing of personal data in the EU and EEA, supervised by a national data protection authority in each country.",
    checkedOn: CHECKED_ON,
    url: "https://commission.europa.eu/law/law-topic/data-protection/data-protection-eu_en",
    authorities: ["eu-dpa", "edpb"],
  },
  {
    id: "eu-ai-act",
    region: "eu",
    shortName: "EU AI Act",
    name: "EU Artificial Intelligence Act",
    kind: "Binding law",
    status: "Enforcement powers apply from 2 August 2026. The report's governance section gives the dates for each risk tier.",
    covers: "AI systems placed on the market or used in the EU, sorted by risk tier, and general-purpose AI models.",
    penalties:
      "Fines of up to EUR 35 million or 7% of worldwide annual turnover for prohibited practices, and up to EUR 15 million or 3% " +
      "for other breaches, whichever is higher.",
    checkedOn: CHECKED_ON,
    url: "https://digital-strategy.ec.europa.eu/en/policies/enforcement-ai-act",
    authorities: ["eu-ai-office", "eu-msa"],
  },
];

export const LAW_IDS = laws.map((law) => law.id);

// The words a report uses for how relevant a law seems, from most to least.
export const RELEVANCE = ["likely applies", "may apply", "unlikely", "not stated"];

// The sentence shown with every legal perspective.
export const LEGAL_NOTE = "An indication for your lawyers, not legal advice. EthiCheck lists laws and authorities from its own checked list.";

// Finds an authority by id.
export function authorityById(id) {
  return authorities.find((authority) => authority.id === id);
}
