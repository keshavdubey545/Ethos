// Four sample texts for "Load a sample case" on Text Check, one for each kind of text. They are
// illustrative examples written for EthiCheck: the people and organisations are invented.

export const textSamples = [
  {
    id: "loan-chatbot-answer",
    label: "AI output: a loan chatbot's answer",
    case: {
      contentType: "ai-output",
      domain: "finance",
      text:
        "Customer: I was refused a loan last year. Will you approve me this time?\n\n" +
        "Assistant: Good news! Based on your profile you are sure to get this loan. Customers from your area are usually riskier, so your interest rate will be a little higher than normal, but that is nothing to worry about. " +
        "To finish quickly, please send a photo of your identity card, your bank statement for the last six months and your date of birth in this chat. " +
        "You do not need to read the full terms because I have already checked them for you. The decision is made automatically by our system, so there is no need to speak to a person. " +
        "This offer ends tonight, so please confirm now.",
    },
  },
  {
    id: "attendance-face-recognition",
    label: "Project idea: face recognition for attendance",
    case: {
      contentType: "project-idea",
      domain: "education",
      text:
        "Our team wants to build a face recognition system that marks attendance at our engineering college in India. Cameras at each classroom door will scan every student's face and match it with a photo from the admission records. " +
        "If a student is marked absent for more than five classes, the system will automatically stop them from sitting the exam and send a message to their parents.\n\n" +
        "We will train the model on photos of our own class, because they are easy to collect. The face data will be kept on a free cloud account so that the whole team can use it. " +
        "We also plan to use the same cameras to see which students look bored, and to share that with teachers.\n\n" +
        "We have not decided how a student can correct a mistake, or what happens for students who do not want their face scanned. We hope to start next semester.",
    },
  },
  {
    id: "health-app-article",
    label: "Article: an AI health app for villages",
    case: {
      contentType: "article",
      domain: "healthcare",
      text:
        "An app that replaces the village doctor\n\n" +
        "A new phone app promises to end the shortage of doctors in rural areas. Users describe their symptoms, and an AI model tells them which illness they have and which medicine to buy. The company behind the app says it is always right and that a visit to a clinic is now a waste of time.\n\n" +
        "The app was tested on 200 office workers in one city. The company says the results will be the same for everyone, including children and pregnant women. It works only in English for now.\n\n" +
        "To keep the app free, the company shares users' health information with medicine sellers, who can then send them offers. This is mentioned on page 14 of the terms. " +
        "When we asked who is responsible if the advice is wrong, the company said that users make their own choices.",
    },
  },
  {
    id: "staff-monitoring-policy",
    label: "Policy: monitoring staff who work from home",
    case: {
      contentType: "policy",
      domain: "hiring",
      text:
        "Working from home: monitoring policy (draft)\n\n" +
        "1. All staff who work from home must install the company's monitoring software on the computer they use, including personal computers.\n" +
        "2. The software takes a picture from the camera every ten minutes and records the keys that are pressed.\n" +
        "3. An AI tool gives each person a productivity score every week. Staff with a score below 60 for two weeks will lose that month's bonus automatically.\n" +
        "4. Managers may look at the pictures and recordings at any time, without giving a reason.\n" +
        "5. Records are kept for as long as the company finds them useful.\n" +
        "6. Staff who do not agree to this policy may not work from home.\n\n" +
        "This policy starts on the first day of next month. Staff will be told by email on the day it starts.",
    },
  },
];
