// Text and notes for the home-page Lens. Illustrative example, written by hand for EthiCheck:
// the company and the numbers are invented. Each phrase must appear in the text exactly.

export const lensText =
  "A logistics company plans to screen 18,000 job applications a year with an AI model. " +
  "The model ranks every CV and rejects the lowest 60 percent automatically. " +
  "It was trained on ten years of past hiring decisions. " +
  "Candidates are not told that software reads their application, and there is no way to ask a person to look again. " +
  "The vendor reports 91 percent accuracy, but gives no results by gender, age or disability.";

// One entry per lens. "notes" pairs a phrase in the text with what that school of ethics asks about it.
export const lenses = [
  {
    id: "outcomes",
    label: "Outcomes",
    school: "Utilitarian ethics",
    question: "Do the benefits outweigh the harms, and for whom?",
    notes: [
      { phrase: "rejects the lowest 60 percent automatically", note: "Hours saved for recruiters, against good candidates lost without a second look." },
      { phrase: "91 percent accuracy", note: "Across 18,000 applicants, 9 percent wrong is about 1,600 people a year." },
      { phrase: "no results by gender, age or disability", note: "Harm may fall on some groups more than others. An average hides that." },
    ],
  },
  {
    id: "duties",
    label: "Duties",
    school: "Deontological ethics",
    question: "Are people's rights respected, whatever the result?",
    notes: [
      { phrase: "trained on ten years of past hiring decisions", note: "Past decisions can carry past discrimination into new ones." },
      { phrase: "not told that software reads their application", note: "People have a right to know how they are being judged." },
      { phrase: "no way to ask a person to look again", note: "A decision about a person should be open to challenge." },
    ],
  },
  {
    id: "care",
    label: "Character and care",
    school: "Virtue and care ethics",
    question: "What would a responsible organisation do here?",
    notes: [
      { phrase: "18,000 job applications", note: "Each is a person hoping for work, many at the start of a career." },
      { phrase: "rejects the lowest 60 percent automatically", note: "Would a careful employer let most applicants go unread?" },
      { phrase: "no way to ask a person to look again", note: "Care means someone answers when a person asks why." },
    ],
  },
];
