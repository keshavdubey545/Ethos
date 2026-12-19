// Three complete sample cases for "Load a sample case". They are illustrative examples written
// for EthiCheck: the organisations are invented and the details are realistic but not real.

export const samples = [
  {
    id: "resume-screener",
    label: "AI resume screener",
    case: {
      title: "AI resume screener for graduate hiring",
      domain: "hiring",
      tags: ["recruitment", "screening", "graduates"],
      description:
        "A retail company with 40,000 staff wants to screen applications for its graduate programme with a machine learning model. " +
        "Each year about 18,000 people apply for 300 places. The model reads each CV and cover letter, gives it a score from 0 to 100, " +
        "and ranks the applicants. Applicants below a cut-off score are automatically rejected and receive a standard email. " +
        "Recruiters only see the top 1,500 applicants. The model was trained on ten years of past hiring decisions, including which " +
        "graduates were later rated as high performers by their managers. Features include university, degree subject, grades, " +
        "work experience, gaps in employment and postcode. The vendor says the model is 87 percent accurate at predicting who " +
        "recruiters would have shortlisted, but has not shared results for different groups of applicants. Applicants are not told that " +
        "an AI system scores them, and there is no way to ask for a human review of a rejection. The HR director owns the project, " +
        "and the plan is to launch in the next hiring round in the United Kingdom and Germany.",
      modelType: "classifier",
      automation: "fully automated",
      dataSources: ["CVs and cover letters", "Past hiring decisions", "Manager performance ratings"],
      sensitivity: ["personal"],
      trainingDataOrigin: "Ten years of the company's own hiring records and later performance ratings, supplied to the vendor.",
      safeguards: "The vendor removed names and photos before training. No bias testing by group has been done.",
      affectedGroups: ["Graduate applicants", "Applicants with career gaps", "Applicants from lower-income areas"],
      scope: "group",
      reversibility: "partly",
      regions: ["United Kingdom", "Germany"],
      scaleEstimate: "About 18,000 applicants a year",
    },
  },
  {
    id: "hospital-triage",
    label: "Hospital triage model",
    case: {
      title: "Emergency department triage support model",
      domain: "healthcare",
      tags: ["triage", "clinical decision support", "emergency care"],
      description:
        "A regional hospital group plans to use a model that predicts how urgently a patient in the emergency department needs care. " +
        "When a patient arrives, a nurse records symptoms, vital signs, age and medical history from the electronic health record. " +
        "The model then suggests one of five urgency levels and shows the three factors that most affected its suggestion. " +
        "The triage nurse sees the suggestion and makes the final decision, and can override it with a reason. The model was trained " +
        "on 600,000 past emergency visits from the group's three hospitals. Overall it agrees with senior nurses 82 percent of the " +
        "time, but agreement is lower for patients over 80 and for patients who do not speak the local language, because their " +
        "records are often incomplete. The clinical safety team will review overrides every month, and the model will be paused if " +
        "serious errors are found. Patients are told in the waiting area that software helps staff decide the order of care. " +
        "The system would run in all three hospitals in the Netherlands, seeing about 250,000 visits a year.",
      modelType: "classifier",
      automation: "human in the loop",
      dataSources: ["Electronic health records", "Vital signs at arrival", "Nurse triage notes"],
      sensitivity: ["health", "personal"],
      trainingDataOrigin: "600,000 past emergency visits from the hospital group's own records, pseudonymised before training.",
      safeguards: "Nurses make the final decision and can override. Monthly review of overrides. The model can be paused.",
      affectedGroups: ["Emergency patients", "Patients over 80", "Patients who do not speak the local language", "Triage nurses"],
      scope: "individual",
      reversibility: "irreversible",
      regions: ["Netherlands"],
      scaleEstimate: "About 250,000 emergency visits a year",
    },
  },
  {
    id: "predictive-policing",
    label: "Predictive policing tool",
    case: {
      title: "Predictive policing tool for patrol planning",
      domain: "law enforcement",
      tags: ["policing", "risk prediction", "public safety"],
      description:
        "A city police force is considering a tool that predicts where crime is likely in the next week and which people are likely " +
        "to be involved. The place-based part divides the city into 200-metre squares and gives each square a risk score from past " +
        "crime reports, calls for service and the time of year. Patrols would be sent to the highest-scoring squares. The person-based " +
        "part gives individuals a risk score from their arrest history, known associates and social media activity, and produces a " +
        "list of people for officers to visit. The supplier has not explained how the person scores are calculated, saying the method " +
        "is a trade secret. Past crime reports in the city are concentrated in two neighbourhoods with large migrant communities, " +
        "partly because those areas were patrolled more heavily in the past. People on the list are not told they are on it and " +
        "cannot challenge it. A deputy chief would approve the weekly patrol plan, but officers would act on the person list without " +
        "further review. The force serves about 900,000 residents.",
      modelType: "other",
      automation: "human on the loop",
      dataSources: ["Crime reports", "Calls for service", "Arrest records", "Social media activity"],
      sensitivity: ["personal", "public"],
      trainingDataOrigin: "Eight years of the force's crime and arrest records, plus social media data bought from a data broker.",
      safeguards: "A deputy chief approves the weekly patrol plan. No review of the person list.",
      affectedGroups: ["Residents of heavily patrolled neighbourhoods", "Migrant communities", "People on the person list", "Police officers"],
      scope: "societal",
      reversibility: "partly",
      regions: ["European Union"],
      scaleEstimate: "About 900,000 residents in the city",
    },
  },
];
