// The single source of truth for Dispute Check: the kinds of dispute EthiCheck covers, the official
// routes for each, and the laws named on those official pages. Every fact here was read on an
// official Government of India page (the url beside it) on CHECKED_ON. The AI model never supplies
// routes, forums, fees, numbers or time limits; it only explains the issues in the person's words.
// When something changes, edit it here and update CHECKED_ON. The kinds of crime and their own
// routes are in config/crimes.js; those routes carry their own checked date.
import { crimeCategories, crimeLaws, crimeRoutes } from "./crimes.js";

export const CHECKED_ON = "2026-12-17";

// Shown at the top of every dispute report and export.
export const DISPUTE_NOTE =
  "EthiCheck does not say who is right or what will happen. It points out the issues, the official routes and what to prepare. " +
  "Speak to a lawyer before you act, especially about time limits.";

const DPDP_RULES_PDF = "https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf";
const PIB_VICTIM_RIGHTS = "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2150269";
const PIB_DV_FAQ = "https://www.pib.gov.in/newsite/erelcontent.aspx?relid=119820";
const PIB_WOMEN_SUPPORT = "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=1655619";
const PIB_SENIOR_CITIZENS = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080034";
const PIB_RERA = "https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1810454";
const PIB_TENANCY = "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=1744760";

// Shown on the Dispute Check form and at the top of every crime report.
export const EMERGENCY_NOTE = "If you or someone else is in danger now, call 112, India's single emergency number for police, fire and medical help.";

// Free legal aid from the Legal Services Authorities. Offered as a route for every kind of dispute.
const LEGAL_AID_ROUTE = {
  id: "legal-aid",
  name: "Free legal aid: Legal Services Authorities (NALSA)",
  what: "Free legal services in civil and criminal matters under the Legal Services Authorities Act, 1987, for people who cannot afford a lawyer and meet its criteria.",
  facts: [
    "Section 12 of the Act lists who is entitled: a member of a Scheduled Caste or Scheduled Tribe; a victim of trafficking or begar; a woman or a child; a person with a mental illness or other disability; a victim of a mass disaster, ethnic violence, caste atrocity, flood, drought, earthquake or industrial disaster; an industrial workman; a person in custody; or a person whose yearly income is below the limit set by their State.",
    "There is no bar on the kind of case, if the Legal Services Authority is satisfied that the person has a genuine case. Aid can include a lawyer, court fees and drafting, or advice only.",
    "Legal Services Authorities also hold Lok Adalats to settle disputes by agreement, whether a case is already in court or not yet filed.",
    "NALSA helpline: 15100 (toll-free).",
  ],
  url: "https://nalsa.gov.in/legal-aid/",
  urlLabel: "nalsa.gov.in (Legal Aid)",
};

// Cyber fraud and cybercrime: used by both the online and the crime kinds of dispute.
const CYBERCRIME_ROUTE = {
  id: "online-cybercrime",
  name: "Cyber fraud and cybercrime: helpline 1930 and the national portal",
  what: "For financial cyber fraud, hacking, online harassment, identity misuse and other cybercrime.",
  facts: [
    "Any victim of financial cyber fraud can dial the helpline 1930.",
    "Other cybercrime, including crime against women and children, can be reported on the National Cyber Crime Reporting Portal, run by the Ministry of Home Affairs.",
  ],
  url: "https://cybercrime.gov.in/",
  urlLabel: "cybercrime.gov.in",
};

// EthiCheck's own general advice, not legal facts: shown for every kind of dispute.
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
      LEGAL_AID_ROUTE,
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
      LEGAL_AID_ROUTE,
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
      CYBERCRIME_ROUTE,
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
      LEGAL_AID_ROUTE,
    ],
    laws: [
      { name: "Digital Personal Data Protection Act, 2023 and Rules, 2025", url: DPDP_RULES_PDF, urlLabel: "DPDP Rules, 2025 (MeitY)" },
      { name: "Reserve Bank – Integrated Ombudsman Scheme, 2026", url: "https://cms.rbi.org.in/", urlLabel: "cms.rbi.org.in" },
      { name: "Information Technology Act, 2000 and its grievance rules for platforms", url: "https://gac.gov.in/", urlLabel: "gac.gov.in" },
    ],
  },
  {
    id: "crime",
    name: "Crime",
    description: "You were the victim of a crime, or an important document or phone was lost or stolen.",
    urgent: EMERGENCY_NOTE,
    routes: [
      {
        id: "crime-emergency",
        name: "Emergency: dial 112",
        what: "India's single emergency number, for situations that need police, fire, medical or other emergency help.",
        facts: [
          "112 takes emergency requests by voice call, SMS, e-mail, a panic SOS signal and its web portal.",
          "The 112 India app sends an alert with your location and makes an emergency call at the press of a button.",
          "Older numbers such as 100 (police), 101 (fire and rescue), 108 (ambulance) and 181 (women and child care) are being joined into 112.",
        ],
        url: "https://112.gov.in/about",
        urlLabel: "112.gov.in",
      },
      {
        id: "crime-police",
        name: "Report it to the police: a First Information Report (FIR)",
        what: "Report the offence to the police so that an FIR is registered and the case is investigated.",
        facts: [
          "With Zero FIR, you can file an FIR at any police station, whatever area the crime happened in.",
          "You may report an incident by electronic communication, without going to a police station.",
          "The victim is entitled to a free copy of the FIR, and to an update on the progress of the case within 90 days.",
          "The victim and the accused are entitled to copies of the FIR, the police report and other documents within 14 days.",
          "Women, people under 15 or over 60, and people with a disability or acute illness are not required to attend a police station.",
        ],
        url: PIB_VICTIM_RIGHTS,
        urlLabel: "pib.gov.in (Ministry of Home Affairs)",
      },
      {
        id: "crime-women",
        name: "Violence against a woman: NCW Women Helpline 14490",
        what: "The National Commission for Women's helpline for women affected by violence, including at home.",
        facts: [
          "Toll-free 14490, 24 hours a day, linked to the NCW's existing helpline 7827170170. Any woman or girl above 18 can call.",
          "It registers complaints and offers counselling, referral to other services and information on government schemes.",
          "For registered complaints, the NCW may follow up the police investigation, mediate or counsel, or form an Inquiry Committee for serious crimes.",
        ],
        url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2280625",
        urlLabel: "pib.gov.in (NCW Women Helpline)",
      },
      CYBERCRIME_ROUTE,
      LEGAL_AID_ROUTE,
    ],
    laws: [
      { name: "Bharatiya Nyaya Sanhita, 2023", url: PIB_VICTIM_RIGHTS, urlLabel: "pib.gov.in (Ministry of Home Affairs)" },
      { name: "Bharatiya Nagarik Suraksha Sanhita, 2023", url: PIB_VICTIM_RIGHTS, urlLabel: "pib.gov.in (Ministry of Home Affairs)" },
    ],
  },
  {
    id: "insurance",
    name: "Insurance dispute",
    description: "A problem with an insurance company or broker: a claim rejected, delayed or underpaid, or a policy problem.",
    routes: [
      {
        id: "insurance-company",
        name: "Complain to the insurance company or broker",
        what: "Complain in writing to the insurer's or broker's grievance office, and keep a copy and the date. The Ombudsman needs this step first.",
        facts: [],
        url: null,
        urlLabel: null,
      },
      {
        id: "insurance-ombudsman",
        name: "Insurance Ombudsman",
        what: "A free complaint route for policyholders against insurance companies, their intermediaries and brokers, under the Insurance Ombudsman Rules, 2017.",
        facts: [
          "You can go to the Ombudsman if the insurer or broker has not replied within one month of your complaint, or you are not satisfied with its reply.",
          "The complaint must be made within one year of the insurer's rejection, or of the end of that one month if it did not reply.",
          "The compensation you ask for must not be more than ₹50 lakh.",
          "The Ombudsman charges no fee. You can complain online, by e-mail, by post or in person at an Ombudsman office.",
          "The Ombudsman does not sell insurance or pay money to policyholders. Anyone claiming to be from it who asks for money or details may be a fraudster.",
        ],
        url: "https://www.cioins.co.in/",
        urlLabel: "cioins.co.in (Council for Insurance Ombudsmen)",
      },
      LEGAL_AID_ROUTE,
    ],
    laws: [{ name: "Insurance Ombudsman Rules, 2017", url: "https://www.cioins.co.in/", urlLabel: "cioins.co.in" }],
  },
  {
    id: "government",
    name: "Government service dispute",
    description: "A problem with a government office or service: delays, a pension, a certificate, or information you asked for.",
    routes: [
      {
        id: "gov-cpgrams",
        name: "CPGRAMS: the national public grievance portal",
        what: "An online platform, open 24x7, for grievances to public authorities about any service they deliver.",
        facts: [
          "It is connected to all Ministries and Departments of the Government of India and to the States. A mobile app is available, including through UMANG.",
          "You can track your grievance with its registration number. If you rate the resolution 'Poor', you can file an appeal.",
          "It does not take up RTI matters, court cases, religious matters, or government employees' service matters unless they have used the proper channels first.",
          "The Government charges no fee for filing a grievance.",
        ],
        url: "https://pgportal.gov.in/",
        urlLabel: "pgportal.gov.in",
      },
      {
        id: "gov-rti",
        name: "Ask for information: RTI Online",
        what: "A portal to file Right to Information requests and first appeals online, with online payment.",
        facts: [
          "It is only for Ministries, Departments and other public authorities of the Central Government. Requests to State Government authorities, including the Government of NCT of Delhi, are returned without refund.",
          "A second appeal goes to the Central Information Commission, whose filing portal is linked to RTI Online.",
        ],
        url: "https://rtionline.gov.in/",
        urlLabel: "rtionline.gov.in",
      },
      LEGAL_AID_ROUTE,
    ],
    laws: [],
  },
  {
    id: "family",
    name: "Family dispute",
    description: "A problem in the family: violence or abuse at home, or elderly parents not being looked after.",
    urgent: EMERGENCY_NOTE,
    stateNote:
      "Divorce, custody, maintenance between spouses and family property depend on the personal law that applies and are decided by courts. EthiCheck lists no route for them: free legal aid or a lawyer can tell you where to go.",
    routes: [
      {
        id: "family-women-helpline",
        name: "Women Helpline 181 and One Stop Centres",
        what: "Government support for women affected by violence, including at home.",
        facts: [
          "The Women Helpline on the short code 181 supports women on matters of safety.",
          "One Stop Centres, under the Ministry of Women and Child Development's One Stop Centre Scheme, support women affected by violence.",
        ],
        url: PIB_WOMEN_SUPPORT,
        urlLabel: "pib.gov.in (Ministry of Women and Child Development)",
      },
      {
        id: "family-dv-protection",
        name: "Domestic violence: a Protection Officer and the Magistrate",
        what: "Relief under the Protection of Women from Domestic Violence Act, 2005, such as a protection order, through a Magistrate.",
        facts: [
          "A Protection Officer, or a registered Service Provider, records the woman's complaint in a Domestic Incident Report, as a faithful record of what she says.",
          "The Protection Officer sends the report to the Magistrate, with a copy to the police station for the area. If she wishes, the Protection Officer can help her apply to the court for relief.",
          "A woman can also apply for relief directly, without a Domestic Incident Report.",
          "Orders can be passed against female relatives of the husband too, although they cannot be ordered out of the shared household.",
        ],
        url: PIB_DV_FAQ,
        urlLabel: "pib.gov.in (questions and answers on the Act)",
      },
      {
        id: "family-senior-citizens",
        name: "Elderly parents: the Maintenance Tribunal and Elderline 14567",
        what: "For parents and senior citizens who are not being maintained by their children or relatives.",
        facts: [
          "Under the Maintenance and Welfare of Parents and Senior Citizens Act, 2007, Tribunals presided over by an officer not below the rank of Sub-Divisional Magistrate can order children or relatives to pay maintenance.",
          "Abandoning or harassing a senior citizen with the intention of leaving them in distress is an offence, punishable with up to three months in prison, a fine of up to ₹5,000, or both.",
          "Elderline, the national helpline for senior citizens, is on toll-free 14567.",
        ],
        url: PIB_SENIOR_CITIZENS,
        urlLabel: "pib.gov.in (Ministry of Social Justice and Empowerment)",
      },
      LEGAL_AID_ROUTE,
    ],
    laws: [
      { name: "Protection of Women from Domestic Violence Act, 2005", url: PIB_DV_FAQ, urlLabel: "pib.gov.in" },
      { name: "Dowry Prohibition Act, 1961", url: PIB_WOMEN_SUPPORT, urlLabel: "pib.gov.in" },
      { name: "Maintenance and Welfare of Parents and Senior Citizens Act, 2007", url: PIB_SENIOR_CITIZENS, urlLabel: "pib.gov.in" },
    ],
  },
  {
    id: "housing",
    name: "Housing dispute",
    description: "A problem with a builder over a flat or plot, or between a landlord and a tenant.",
    stateNote:
      "Housing is mostly governed by State law. Each State has its own real estate authority and its own rent law, so the forum and the rules depend on where the property is.",
    routes: [
      {
        id: "housing-rera",
        name: "Builder or project: the State Real Estate Regulatory Authority (RERA)",
        what: "For homebuyers' disputes with a promoter or builder under the Real Estate (Regulation and Development) Act, 2016.",
        facts: [
          "Each State or Union Territory sets up its own Real Estate Regulatory Authority and Real Estate Appellate Tribunal. Use the one for the State where the project is.",
          "The promoter is liable to refund the amount, with interest and compensation, if it fails to complete the project or give possession as the agreement for sale says.",
          "Seventy percent of the money collected from buyers for a project must be kept in a separate bank account for the cost of construction and land.",
        ],
        url: PIB_RERA,
        urlLabel: "pib.gov.in (Ministry of Housing and Urban Affairs)",
      },
      {
        id: "housing-tenancy",
        name: "Landlord and tenant: your State's rent law",
        what: "Tenancy disputes are decided under the rent law of the State where the property is.",
        facts: [
          "The Central Government sent a Model Tenancy Act to all States and Union Territories on 7 June 2021, for them to adopt through a new law or by amending their rent laws.",
          "Under the model, a Rent Authority, a Rent Court and a Rent Tribunal handle disputes, and a Rent Authority can order essential services such as water or power to be restored. These apply only where a State has adopted them.",
        ],
        url: PIB_TENANCY,
        urlLabel: "pib.gov.in (Ministry of Housing and Urban Affairs)",
      },
      LEGAL_AID_ROUTE,
    ],
    laws: [{ name: "Real Estate (Regulation and Development) Act, 2016", url: PIB_RERA, urlLabel: "pib.gov.in" }],
  },
];

export const DISPUTE_TYPE_IDS = disputeTypes.map((type) => type.id);

// Every route and law, once each: some (free legal aid, cybercrime) belong to more than one kind.
export const allRoutes = [...new Map([...disputeTypes.flatMap((type) => type.routes), ...crimeRoutes].map((route) => [route.id, route])).values()];
export const allLaws = [...disputeTypes.flatMap((type) => type.laws), ...crimeLaws];

export const CRIME_CATEGORY_IDS = crimeCategories.map((category) => category.id);

// Finds one kind of dispute by id.
export function disputeTypeById(id) {
  return disputeTypes.find((type) => type.id === id) ?? null;
}

// The kind of dispute for a saved case. For a crime it is narrowed to the chosen kind of crime:
// its name, its routes and its laws. Cases saved before kinds of crime existed count as "other".
export function disputeKindFor(caseData) {
  const type = disputeTypeById(caseData.disputeType);
  if (type?.id !== "crime") return type;
  const category = crimeCategories.find((c) => c.id === caseData.crimeCategory) ?? crimeCategories.find((c) => c.id === "other");
  const extraLaws = (category.laws ?? []).map((name) => allLaws.find((law) => law.name === name));
  return {
    ...type,
    name: category.id === "other" ? type.name : `Crime: ${category.name}`,
    urgent: category.urgent === false ? null : type.urgent,
    routes: category.routes.map((id) => allRoutes.find((route) => route.id === id)),
    laws: category.noLaws ? [] : [...type.laws, ...extraLaws],
    category,
  };
}
