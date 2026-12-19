// Sample disputes for "Load a sample case" on Dispute Check: one for each kind, and a second under
// crime for lost documents.
// They are illustrative examples written for EthiCheck: the people and events are invented, and
// they leave out names and account numbers, as the form asks.

export const disputeSamples = [
  {
    id: "consumer-washing-machine",
    label: "Consumer: faulty washing machine",
    case: {
      disputeType: "consumer",
      description:
        "On 2 November I bought a washing machine from an online store for ₹28,000. It stopped spinning after eight days. I raised a complaint on the store's website on 12 November and was told a technician would visit within 48 hours. Nobody came. I wrote again on 20 November and asked for a replacement or a refund. The store replied that the warranty is with the manufacturer and closed the complaint. The manufacturer's service centre says the store must arrange the return. I have the invoice, the order confirmation and screenshots of both chats.",
      outcome: "A replacement machine or a full refund",
    },
  },
  {
    id: "workplace-unpaid-salary",
    label: "Workplace: unpaid salary after resigning",
    case: {
      disputeType: "workplace",
      description:
        "I worked as a sales executive at a private company for three years. I resigned on 30 September and served my one-month notice. My salary for September and October, about ₹70,000 in total, has not been paid. HR says the final settlement is 'under process' but gives no date. They also deducted ₹15,000 from my August salary for a laptop, without asking me, although I returned the laptop on my last day. I have my offer letter, salary slips, the resignation e-mail and HR's replies.",
      outcome: "My unpaid salary and the deducted amount",
    },
  },
  {
    id: "online-upi-fraud",
    label: "Online: UPI fraud after a fake call",
    case: {
      disputeType: "online",
      description:
        "Yesterday evening I got a call from someone who said they were from my bank and that my card would be blocked. They sent a link and asked me to enter my details to 'verify'. A few minutes later three UPI payments, totalling ₹42,500, left my savings account. I did not approve these payments. I called my bank about two hours later and they blocked my account. I have the SMS alerts, the caller's number and a screenshot of the link.",
      outcome: "To report the fraud and try to get the money back",
    },
  },
  {
    id: "crime-phone-snatching",
    label: "Crime: phone snatched and pushed",
    case: {
      disputeType: "crime",
      crimeCategory: "theft",
      description:
        "Last Saturday at about 9 pm, two men on a motorbike snatched my phone while I was walking home from the bus stop. When I held on, one of them pushed me and I fell and hurt my wrist. A shopkeeper saw it. I went to the nearest police station that night, but I was told the area belongs to another station and to go there. I have not been able to file a report yet. I have a doctor's note for my wrist and the phone's purchase bill.",
      outcome: "To report the crime and get my phone traced",
    },
  },
  {
    id: "crime-lost-documents",
    label: "Loss: marksheet and driving licence missing",
    case: {
      disputeType: "crime",
      crimeCategory: "document",
      description:
        "On 5 December I left a folder on a city bus. It had my original Class 12 marksheet and my driving licence. I went to the bus depot the next day but nobody had handed it in. I do not know if someone took it or if it is just lost. I have a photo of the marksheet and a photocopy of the licence. I need the marksheet for a college admission in January and I drive to work every day. I have not told the police yet.",
      outcome: "Duplicates of both documents",
    },
  },
  {
    id: "insurance-claim-rejected",
    label: "Insurance: health claim rejected",
    case: {
      disputeType: "insurance",
      description:
        "My father was in hospital for five days in August for a planned knee operation. The hospital bill was ₹2,10,000. We paid it ourselves and filed a reimbursement claim with his health insurer in September. In November the insurer rejected the claim, saying the condition existed before the policy started. He has had this policy for six years and declared his health history when he bought it. I wrote to the insurer's grievance cell on 25 November and have had no reply.",
      outcome: "The claim to be paid",
    },
  },
  {
    id: "government-pension-delay",
    label: "Government: pension pending for months",
    case: {
      disputeType: "government",
      description:
        "My mother retired from a central government department in March. Her pension has still not started. She submitted all the forms before retiring and has visited the office four times. Each time she is told the file is 'pending for approval'. No one tells her what is missing. She has copies of the forms she submitted and the acknowledgement slips. We would also like to know where the file is stuck.",
      outcome: "The pension to start and the arrears to be paid",
    },
  },
  {
    id: "family-elderly-parent",
    label: "Family: elderly father not supported",
    case: {
      disputeType: "family",
      description:
        "My father is 74 and lives alone in his own house. His only income is a small pension that does not cover his medicines. My elder brother lives in the same city, earns well and has stopped giving him any money since last year. When my father asked him for help in October, my brother told him to sell the house. I live in another state and send what I can. My father has his medical bills and bank statements.",
      outcome: "Regular monthly support for my father",
    },
  },
  {
    id: "housing-builder-delay",
    label: "Housing: flat not handed over",
    case: {
      disputeType: "housing",
      description:
        "In 2022 I booked a flat in a registered housing project and have paid ₹38 lakh of the ₹45 lakh price. The agreement for sale promised possession by June 2025. Construction has stopped for over a year and the builder keeps giving new dates. I am paying both a home loan and rent. I have the agreement, payment receipts, the builder's letters and photos of the site.",
      outcome: "Possession with compensation for the delay, or my money back with interest",
    },
  },
];
