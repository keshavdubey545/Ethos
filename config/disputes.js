// The single source of truth for Dispute Check: the kinds of dispute Ethos covers, the official
// routes for each, and the laws named on those official pages. Every fact here was read on an
// official Government of India page (the url beside it) on CHECKED_ON. The AI model never supplies
// routes, forums, fees, numbers or time limits; it only explains the issues in the person's words.
// When something changes, edit it here and update CHECKED_ON.

export const CHECKED_ON = "2026-12-17";

// Shown at the top of every dispute report and export.
export const DISPUTE_NOTE =
  "Ethos does not say who is right or what will happen. It points out the issues, the official routes and what to prepare. " +
  "Speak to a lawyer before you act, especially about time limits.";

const DPDP_RULES_PDF = "https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf";

// Ethos's own general advice, not legal facts: shown for every kind of dispute.
export const GENERAL_DOCUMENTS = [
  "A short timeline of what happened, with dates",
  "Bills, receipts, contracts, offer letters or order confirmations",
  "Messages, emails and screenshots with the other side",
  "Names and contact details of anyone who saw what happened",
  "Copies of any complaint you already made, with its reference number and any reply",
];

// The kinds of dispute Dispute Check covers. Each route is an official place to go, in the usual order.
export const disputeTypes = [
  {
    id: "consumer",
    name: "Consumer dispute",
    description: "A problem with goods or services you paid for: defects, poor service, refunds, unfair terms.",
    routes: [
      {
        id: "consumer-company",
        name: "Write to the seller or service provider",
        what: "Explain the problem and what you want, in writing, and keep a copy. Most routes ask what you did first.",
        facts: [],
        url: null,
        urlLabel: null,
      },
      {
        id: "consumer-nch",
        name: "National Consumer Helpline",
        what: "A government helpline that registers your grievance and forwards it to the company. It is a step before going to a Consumer Commission.",
        facts: [
          "Toll-free 1915 (8 AM to 8 PM). WhatsApp and SMS: 8800001915. Also the NCH app and the UMANG app.",
          "The helpline describes itself as a pre-litigation step. A grievance may take up to 30 days to reach a conclusion, and registering one does not guarantee a remedy.",
          "If you are not satisfied, you can approach the appropriate Consumer Commission.",
        ],
        url: "https://consumerhelpline.gov.in/public/about",
        urlLabel: "consumerhelpline.gov.in",
      },
      {
        id: "consumer-commission",
        name: "Consumer Commission, filed online through e-Jagriti",
        what: "A consumer complaint under the Consumer Protection Act, 2019, filed with the District, State or National Commission.",
        facts: [
          "The Commission depends on the value of goods or services paid for: District up to ₹50 lakh; State above ₹50 lakh and up to ₹2 crore; National above ₹2 crore.",
          "No fee up to ₹5 lakh. Fees rise with the value (for example ₹200 above ₹5 lakh and up to ₹10 lakh).",
          "You do not need an advocate; you can present your own complaint. A notarised affidavit is required.",
        ],
        url: "https://e-jagriti.gov.in/faq",
        urlLabel: "e-jagriti.gov.in (FAQ)",
      },
    ],
    laws: [{ name: "Consumer Protection Act, 2019", url: "https://e-jagriti.gov.in/faq", urlLabel: "e-jagriti.gov.in (FAQ)" }],
  },
  {
    id: "workplace",
    name: "Workplace dispute",
    description: "A problem at work: unpaid wages or bonus, unfair deductions, gratuity, retrenchment, or harassment.",
    routes: [
      {
        id: "workplace-employer",
        name: "Raise it inside the organisation",
        what: "Use the employer's grievance process or HR in writing, and keep a copy. Ask a union, if you have one, for help.",
        facts: [],
        url: null,
        urlLabel: null,
      },
      {
        id: "workplace-samadhan",
        name: "SAMADHAN portal (Ministry of Labour and Employment)",
        what: "An online platform for raising labour grievances with the central labour authorities.",
        facts: [
          "It accepts industrial disputes, complaints under the Industrial Relations Code 2020, wages, overtime and bonus claims, unauthorised deductions, delayed payments, gratuity and maternity benefit claims, and lay-off, retrenchment and closure compensation.",
          "Depending on the employer, the case may belong to a state labour department instead. Ask the labour department or a lawyer which applies.",
        ],
        url: "https://samadhan.labour.gov.in/",
        urlLabel: "samadhan.labour.gov.in",
      },
      {
        id: "workplace-posh",
        name: "Sexual harassment at work: Internal or Local Committee, and SHe-Box",
        what: "A complaint under the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013.",
        facts: [
          "The complaint goes in writing to the Internal Committee at the workplace, within 3 months of the incident or the last incident. A later complaint must give reasons for the delay.",
          "Where there is no Internal Committee, or the complaint is against the employer, it goes to the Local Committee set up by the District Officer.",
          "SHe-Box is the Government of India's online box for these complaints. It forwards them to the Committee chosen and lets you track them.",
        ],
        url: "https://shebox.wcd.gov.in/faq",
        urlLabel: "shebox.wcd.gov.in (FAQ)",
      },
    ],
    laws: [
      { name: "The Code on Wages, 2019", url: "https://www.labour.gov.in/offerings/schemes-and-services/details/labour-codes-gzNzQzMtQWa", urlLabel: "labour.gov.in" },
      { name: "The Industrial Relations Code, 2020", url: "https://www.labour.gov.in/offerings/schemes-and-services/details/labour-codes-gzNzQzMtQWa", urlLabel: "labour.gov.in" },
      { name: "The Code on Social Security, 2020", url: "https://www.labour.gov.in/offerings/schemes-and-services/details/labour-codes-gzNzQzMtQWa", urlLabel: "labour.gov.in" },
      { name: "The Occupational Safety, Health and Working Conditions Code, 2020", url: "https://www.labour.gov.in/offerings/schemes-and-services/details/labour-codes-gzNzQzMtQWa", urlLabel: "labour.gov.in" },
      { name: "Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013", url: "https://shebox.wcd.gov.in/faq", urlLabel: "shebox.wcd.gov.in (FAQ)" },
    ],
  },
  {
    id: "online",
    name: "Online, payment or data dispute",
    description: "Fraud, a problem with a bank or payment app, a social media or app decision, or misuse of your personal data.",
    routes: [
      {
        id: "online-cybercrime",
        name: "Cyber fraud and cybercrime: helpline 1930 and the national portal",
        what: "For financial cyber fraud, hacking, online harassment, identity misuse and other cybercrime.",
        facts: [
          "Any victim of financial cyber fraud can dial the helpline 1930.",
          "Other cybercrime, including crime against women and children, can be reported on the National Cyber Crime Reporting Portal, run by the Ministry of Home Affairs.",
        ],
        url: "https://cybercrime.gov.in/",
        urlLabel: "cybercrime.gov.in",
      },
      {
        id: "online-bank",
        name: "Bank or payment problem: your bank, then the RBI Ombudsman",
        what: "Take it up with your bank or payment provider first. If that does not resolve it, use the Reserve Bank's complaint system.",
        facts: [
          "If you get an alert about a transaction you did not make or authorise, take it up with your bank immediately.",
          "Complaints and appeals under the Reserve Bank – Integrated Ombudsman Scheme, 2026 are filed on the RBI's Complaint Management System.",
          "The RBI contact centre is 14448 (automated 24x7; staff Monday to Saturday, 8 AM to 10 PM, except national holidays).",
        ],
        url: "https://cms.rbi.org.in/",
        urlLabel: "cms.rbi.org.in",
      },
      {
        id: "online-platform",
        name: "Social media or app decision: Grievance Officer, then the Grievance Appellate Committee",
        what: "Complain first to the platform's Grievance Officer. If you disagree with the decision, or get none, you can appeal.",
        facts: [
          "Platforms must publish their Grievance Officer's name and contact details on their website or app.",
          "An appeal to the Grievance Appellate Committee is filed online within 30 days of the Grievance Officer's decision, or of no response.",
          "The Committee does not handle financial fraud or cybercrime; those go to 1930 or cybercrime.gov.in.",
        ],
        url: "https://gac.gov.in/",
        urlLabel: "gac.gov.in",
      },
      {
        id: "online-data",
        name: "Misuse of your personal data: the company first",
        what: "Complain to the company that holds your data, in writing.",
        facts: [
          "Under the Digital Personal Data Protection Rules, 2025, rule 14 requires data fiduciaries to answer grievances within a reasonable period of no more than ninety days.",
          "Rule 14 applies eighteen months after the Rules were published on 13 November 2025.",
        ],
        url: DPDP_RULES_PDF,
        urlLabel: "DPDP Rules, 2025 (Gazette of India, MeitY)",
      },
    ],
    laws: [
      { name: "Digital Personal Data Protection Act, 2023 and Rules, 2025", url: DPDP_RULES_PDF, urlLabel: "DPDP Rules, 2025 (MeitY)" },
      { name: "Reserve Bank – Integrated Ombudsman Scheme, 2026", url: "https://cms.rbi.org.in/", urlLabel: "cms.rbi.org.in" },
      { name: "Information Technology Act, 2000 and its grievance rules for platforms", url: "https://gac.gov.in/", urlLabel: "gac.gov.in" },
    ],
  },
];

export const DISPUTE_TYPE_IDS = disputeTypes.map((type) => type.id);

// Finds one kind of dispute by id.
export function disputeTypeById(id) {
  return disputeTypes.find((type) => type.id === id) ?? null;
}
