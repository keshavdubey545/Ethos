// The kinds of crime a person can choose in Dispute Check, and the official routes only crimes use.
// config/disputes.js joins these with the routes shared by every kind of dispute.
// Facts were read on official sources on CRIMES_CHECKED_ON. Pages of the Press Information Bureau,
// CBSE, CISCE, UIDAI, Protean, the Election Commission, Delhi Police and the CVC were read as search
// excerpts of those pages, not on the page itself, so confirm them there.

export const CRIMES_CHECKED_ON = "2026-12-19";

const PIB_SAMBAL = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2317515";
const PIB_RAHAT = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238637";

// Official routes used only by crimes. Each carries the date it was checked.
export const crimeRoutes = [
  {
    id: "lost-police",
    name: "Report the loss or theft to the police first",
    what: "Many offices ask for proof that you reported the loss before they replace a document or block a phone.",
    facts: [
      "Digital Police, the Government's citizen portal, links to each State's police portal, where you can file a complaint, check its status and get a copy of an FIR.",
      "Delhi Police takes a 'Lost Report' online for articles and documents lost in Delhi and sends back a signed copy. It is used to get a duplicate document and is not investigated.",
      "Delhi Police's Lost Report is not for theft. If the document was stolen, contact the nearest police station.",
    ],
    url: "https://digitalpolice.gov.in/",
    urlLabel: "digitalpolice.gov.in",
  },
  {
    id: "doc-marksheet",
    name: "Marksheet or certificate: your board or university",
    what: "Ask the board or university that issued it for a duplicate. Forms, fees and proof of loss differ, so check its own website.",
    facts: [
      "CBSE: former students of CBSE schools can apply online for duplicate documents, which its Regional Offices handle.",
      "CBSE's certification rules ask for an affidavit and a newspaper notice of the loss. Check what the current form asks for before you pay for either.",
      "CISCE (ICSE and ISC) has its own online request for duplicate documents.",
    ],
    url: "https://www.cbse.gov.in/cbsenew/documents/Final_Citizen_Charter_09062025.pdf",
    urlLabel: "cbse.gov.in (Citizen's Charter, PDF)",
  },
  {
    id: "doc-driving-licence",
    name: "Driving licence: apply for a duplicate in Form 2",
    what: "A duplicate licence is issued when the licence is lost or destroyed, or is torn or defaced.",
    facts: [
      "You need the application in Form 2, attested photocopies of the licence if you have them, and the prescribed fee.",
      "The notes to Form 2 list a copy of the police complaint when the licence was lost.",
      "You can apply online through the Parivahan Sarathi portal, then visit the transport office with the documents on your acknowledgement slip.",
    ],
    url: "https://parivahan.gov.in/en/content/duplicate-licence",
    urlLabel: "parivahan.gov.in (Duplicate Licence)",
  },
  {
    id: "doc-vehicle-rc",
    name: "Vehicle registration certificate (RC): apply in Form 26",
    what: "The registered owner can get a duplicate RC when the original is lost, torn or used up.",
    facts: [
      "Report the loss to the police station for the area where it happened, and tell the registering authority that issued the RC in writing.",
      "Apply in Form 26 to the last registering authority, with the police certificate, the pollution under control certificate and the fee. Some States also ask for insurance, proof of address or an affidavit.",
    ],
    url: "https://parivahan.gov.in/en/content/duplicate-rc",
    urlLabel: "parivahan.gov.in (Duplicate RC)",
  },
  {
    id: "doc-passport",
    name: "Passport: apply for a re-issue",
    what: "Duplicate passports are not issued. A new passport with a different number may be issued instead.",
    facts: [
      "Apply under 're-issue' with the reason Lost/Damaged Passport.",
      "If you lose it abroad, report it at once to the nearest police station and to the Passport Office or the Indian Mission.",
      "A photocopy of the old passport is not mandatory, but the form asks for its number, dates of issue and expiry, and place of issue.",
      "Passport Seva's call centre is 1800-258-1800.",
    ],
    url: "https://www.passportindia.gov.in/psp/FaqLostDamagedPassports",
    urlLabel: "passportindia.gov.in (Lost/Damaged Passports)",
  },
  {
    id: "doc-aadhaar",
    name: "Aadhaar: retrieve your number, then order a new card",
    what: "UIDAI lets you find a lost Aadhaar or enrolment number and order a new card.",
    facts: [
      "The online 'Retrieve UID/EID' service is free and uses your registered mobile number or email.",
      "UIDAI's helpline is 1947. You can also visit an enrolment centre.",
      "A PVC Aadhaar card can be ordered online for a fee. The different forms of Aadhaar are equally valid.",
    ],
    url: "https://uidai.gov.in/en/my-aadhaar",
    urlLabel: "uidai.gov.in",
  },
  {
    id: "doc-pan",
    name: "PAN card: ask for a reprint",
    what: "Use the form 'Request for New PAN Card or/and Changes or Correction in PAN Data'.",
    facts: [
      "Protean's instructions ask for a copy of the FIR with the form when the card is lost.",
      "If nothing has changed, you may be able to order a reprint online through Protean or UTIITSL. It depends on which of them handled your last PAN application.",
    ],
    url: "https://tinpan.proteantech.in/services/pan/instructionscorr.html",
    urlLabel: "tinpan.proteantech.in (PAN correction instructions)",
  },
  {
    id: "doc-voter-id",
    name: "Voter ID (EPIC): apply in Form 8",
    what: "The Election Commission can issue a replacement voter ID card.",
    facts: [
      "Send Form 8 with a copy of the FIR or police report.",
      "Apply online through the voter service portal, or through the Booth Level Officer for your area.",
    ],
    url: "https://voters.eci.gov.in/",
    urlLabel: "voters.eci.gov.in",
  },
  {
    id: "doc-digilocker",
    name: "Use a digital copy now: DigiLocker",
    what: "A digital copy can help while you wait for the duplicate.",
    facts: [
      "Marksheets and other academic awards in the National Academic Depository on DigiLocker are deemed to be at par with the original physical documents.",
      "The Ministry of Road Transport and Highways asked States to accept a driving licence or registration certificate shown through DigiLocker or mParivahan.",
    ],
    url: "https://nad.digilocker.gov.in/faq",
    urlLabel: "nad.digilocker.gov.in",
  },
  {
    id: "crime-phone-block",
    name: "Lost or stolen phone: block it on Sanchar Saathi (CEIR)",
    what: "The Department of Telecommunications can block the handset so that it does not work on networks in India.",
    facts: [
      "First get a police report or FIR, and a duplicate SIM for the lost number. The request is confirmed by an OTP sent to that number.",
      "Upload the police report and an identity proof. The purchase invoice and the IMEI numbers help if you have them.",
      "Blocking the phone does not stop the police from tracing it. If you get it back, you can ask for it to be unblocked.",
    ],
    url: "https://ceir.sancharsaathi.gov.in/Request/CeirUserBlockRequestDirect.jsp",
    urlLabel: "ceir.sancharsaathi.gov.in",
  },
  {
    id: "crime-police-portal",
    name: "Search and report online: Digital Police",
    what: "The Government's citizen portal for police services, with links to each State's police portal.",
    facts: [
      "It has a missing person search, vehicle no-objection certificates and a search for the nearest police station.",
      "State police portals take complaints, show their status, give copies of FIRs and list stolen or recovered vehicles and property.",
    ],
    url: "https://digitalpolice.gov.in/",
    urlLabel: "digitalpolice.gov.in",
  },
  {
    id: "crime-child",
    name: "A child in danger or missing: Child Helpline 1098",
    what: "The Government's helpline for children in distress, run with the States under the Mission Vatsalya scheme.",
    facts: [
      "The scheme provides for a control room in each State and Union Territory that works 24 hours a day, and districts have Child Helpline units.",
      "It is connected to the emergency number 112.",
    ],
    url: "https://wcd.gov.in/child/child-helpline",
    urlLabel: "wcd.gov.in (Child Helpline 1098)",
  },
  {
    id: "crime-atrocity",
    name: "Caste atrocity: the national helpline 14566 (SAMBAL)",
    what: "The Ministry of Social Justice and Empowerment's helpline on atrocities against members of Scheduled Castes and Scheduled Tribes.",
    facts: [
      "Call the short code 14566 or toll-free 1800-202-1989, at any hour, in Hindi, English or the regional language of the State.",
      "Each complaint gets a docket number, so you can track it online.",
      "It was launched in December 2021 as the National Helpline Against Atrocities and later renamed SAMBAL.",
    ],
    url: PIB_SAMBAL,
    urlLabel: "pib.gov.in (Ministry of Social Justice and Empowerment)",
  },
  {
    id: "crime-corruption",
    name: "Bribery by a central government official: Central Vigilance Commission",
    what: "Takes complaints of corruption about officials of the Central Government and bodies it controls.",
    facts: [
      "Online complaints are taken only at portal.cvc.gov.in. The Commission also lists the toll-free numbers 1800-11-0180 and 1964.",
      "It has no power over State Government officials. Complaints about them go to the authority named by that State.",
      "To keep your identity protected as a whistle-blower (PIDPI), write by post. PIDPI complaints sent by email or through the portal are not accepted.",
    ],
    url: "https://portal.cvc.gov.in/",
    urlLabel: "portal.cvc.gov.in",
  },
  {
    id: "crime-road-treatment",
    name: "Road accident: cashless treatment (PM RAHAT)",
    what: "Cashless hospital treatment for victims of accidents on any category of road.",
    facts: [
      "It covers up to ₹1.5 lakh for each victim, for 7 days from the date of the accident.",
      "Call 112 to find the nearest designated hospital or to ask for an ambulance.",
    ],
    url: PIB_RAHAT,
    urlLabel: "pib.gov.in (PM RAHAT)",
  },
  {
    id: "crime-hit-and-run",
    name: "Hit and run: compensation scheme",
    what: "The Government's compensation scheme for victims of hit and run motor accidents.",
    facts: ["Since 1 April 2022 the scheme has provided a fixed ₹2 lakh for a death and ₹50,000 for a grievous injury."],
    url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2220125",
    urlLabel: "pib.gov.in (Ministry of Road Transport and Highways)",
  },
  {
    id: "crime-drugs",
    name: "Drug dealing: the MANAS helpline 1933",
    what: "The national narcotics helpline, for reporting drug trafficking and for advice on addiction.",
    facts: [
      "You can report without giving your name, by calling toll-free 1933 or on the web portal ncbmanas.gov.in.",
      "Calls about giving up drugs are passed to the de-addiction helpline, 14446.",
    ],
    url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2153181",
    urlLabel: "pib.gov.in (MANAS helpline)",
  },
  {
    id: "crime-trafficking",
    name: "Human trafficking: Anti Human Trafficking Units",
    what: "Special units in the States and Union Territories that deal with trafficking. Ask the police about the one for your area.",
    facts: [
      "A Government release of February 2022 counted 696 units across the States and Union Territories.",
      "The State Governments are mainly responsible for preventing and countering trafficking, and the Central Government supports them.",
    ],
    url: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1794796",
    urlLabel: "pib.gov.in (Ministry of Home Affairs)",
  },
].map((route) => ({ ...route, checkedOn: CRIMES_CHECKED_ON }));

const DOCUMENT_ROUTES = ["doc-marksheet", "doc-driving-licence", "doc-vehicle-rc", "doc-passport", "doc-aadhaar", "doc-pan", "doc-voter-id", "doc-digilocker"];

// What each side could say when something is simply lost: the "other side" is an office, not a person accused.
const LOST_SIDES = [
  ["You can show that the document or phone was yours", "You reported the loss and have a copy of the report"],
  ["The office may say a form, a fee or the proof of loss is missing", "It may ask you to prove who you are before it replaces anything"],
];

// The kinds of crime, in the order of the list on the form. `routes` are route ids, in the usual order.
// `urgent: false` leaves out the 112 line at the top of the report. `about` is used by the basic report.
export const crimeCategories = [
  { id: "document", name: "Lost or stolen document", about: "An important document is missing, so the loss should be reported and the document replaced.", routes: ["lost-police", ...DOCUMENT_ROUTES, "online-cybercrime", "legal-aid"], urgent: false, noLaws: true, sides: LOST_SIDES },
  { id: "phone", name: "Lost or stolen phone", about: "A phone is missing, so it should be reported and blocked.", routes: ["lost-police", "crime-phone-block", "online-cybercrime", "legal-aid"], urgent: false, noLaws: true, sides: LOST_SIDES },
  { id: "theft", name: "Theft, snatching, robbery or burglary", about: "The case is about property that was taken.", routes: ["crime-emergency", "crime-police", "crime-phone-block", "crime-police-portal", "legal-aid"] },
  { id: "vehicle", name: "Stolen vehicle", about: "The case is about a vehicle that was taken.", routes: ["crime-police", "crime-police-portal", "doc-vehicle-rc", "legal-aid"], urgent: false },
  { id: "cheating", name: "Cheating or fraud (money, jobs, loans, property)", about: "The case is about someone who may have taken money by deceiving the person.", routes: ["crime-police", "online-cybercrime", "crime-police-portal", "legal-aid"], urgent: false },
  { id: "cyber", name: "Online fraud, hacking or other cybercrime", about: "The case describes a crime done through a phone, computer or the internet.", routes: ["online-cybercrime", "crime-police", "legal-aid"], urgent: false },
  { id: "forgery", name: "Forged documents or identity misuse", about: "The case is about a false document, or someone using another person's identity.", routes: ["crime-police", "online-cybercrime", "crime-police-portal", "legal-aid"], urgent: false },
  { id: "assault", name: "Assault or physical injury", about: "The case describes someone being hurt or attacked.", routes: ["crime-emergency", "crime-police", "crime-women", "legal-aid"] },
  { id: "death", name: "Murder or suspicious death", about: "The case is about a death that may be the result of a crime.", routes: ["crime-emergency", "crime-police", "legal-aid"] },
  { id: "threats", name: "Threats, extortion or blackmail", about: "The case describes someone being threatened or forced to give something.", routes: ["crime-emergency", "crime-police", "online-cybercrime", "crime-women", "legal-aid"] },
  { id: "sexual", name: "Sexual offence, stalking or harassment", about: "The case describes sexual harm, stalking or harassment.", routes: ["crime-emergency", "crime-police", "crime-women", "crime-child", "online-cybercrime", "legal-aid"] },
  { id: "home", name: "Violence at home or dowry", about: "The case describes harm by a partner or family member.", routes: ["crime-emergency", "crime-police", "crime-women", "family-women-helpline", "family-dv-protection", "legal-aid"], laws: ["Protection of Women from Domestic Violence Act, 2005", "Dowry Prohibition Act, 1961"] },
  { id: "child", name: "Crime against a child", about: "The case is about a child who was harmed or is at risk.", routes: ["crime-emergency", "crime-child", "crime-police", "online-cybercrime", "legal-aid"] },
  { id: "elder", name: "Abuse or neglect of an older person", about: "The case is about an older person being harmed or left without support.", routes: ["crime-emergency", "crime-police", "family-senior-citizens", "legal-aid"], laws: ["Maintenance and Welfare of Parents and Senior Citizens Act, 2007"] },
  { id: "missing", name: "Missing person or kidnapping", about: "The case is about a person who is missing or was taken.", routes: ["crime-emergency", "crime-police", "crime-child", "crime-police-portal", "legal-aid"] },
  { id: "trafficking", name: "Human trafficking or forced labour", about: "The case may involve someone being moved, held or made to work against their will.", routes: ["crime-emergency", "crime-police", "crime-trafficking", "crime-child", "legal-aid"] },
  { id: "caste", name: "Caste atrocity or discrimination", about: "The case describes harm or humiliation linked to caste or tribe.", routes: ["crime-emergency", "crime-police", "crime-atrocity", "legal-aid"], laws: ["Scheduled Castes and Scheduled Tribes (Prevention of Atrocities) Act, 1989", "Protection of Civil Rights Act, 1955"] },
  { id: "bribery", name: "Bribery or corruption", about: "The case is about an official who may have asked for a bribe or misused their position.", routes: ["crime-corruption", "crime-police", "legal-aid"], urgent: false, laws: ["Prevention of Corruption Act, 1988"] },
  { id: "road", name: "Road accident or hit and run", about: "The case is about a road accident.", routes: ["crime-emergency", "crime-road-treatment", "crime-police", "crime-hit-and-run", "legal-aid"], laws: ["Motor Vehicles Act, 1988"] },
  { id: "drugs", name: "Drug dealing or trafficking", about: "The case is about illegal drugs being sold or moved.", routes: ["crime-emergency", "crime-drugs", "crime-police", "legal-aid"] },
  { id: "property", name: "Trespass, land grabbing or damage to property", about: "The case is about someone entering, taking over or damaging property.", routes: ["crime-emergency", "crime-police", "crime-police-portal", "legal-aid"] },
  { id: "other", name: "Another crime, or not sure", about: null, routes: ["crime-emergency", "crime-police", "crime-women", "online-cybercrime", "legal-aid"] },
];

// Laws named on the official pages for some of these crimes.
export const crimeLaws = [
  { name: "Scheduled Castes and Scheduled Tribes (Prevention of Atrocities) Act, 1989", url: PIB_SAMBAL, urlLabel: "pib.gov.in" },
  { name: "Protection of Civil Rights Act, 1955", url: PIB_SAMBAL, urlLabel: "pib.gov.in" },
  { name: "Prevention of Corruption Act, 1988", url: "https://portal.cvc.gov.in/", urlLabel: "portal.cvc.gov.in" },
  { name: "Motor Vehicles Act, 1988", url: PIB_RAHAT, urlLabel: "pib.gov.in" },
];
