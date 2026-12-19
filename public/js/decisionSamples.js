// Four sample decisions for "Load a sample case" on Decision Check. They are illustrative examples
// written for EthiCheck: the people and organisations are invented.

export const decisionSamples = [
  {
    id: "layoffs-before-bonus",
    label: "Company: layoffs announced after bonuses",
    case: {
      status: "considering",
      description:
        "A mid-sized software company has lost two large clients and plans to lay off 15% of its staff next month. The leadership team has already received its annual bonuses. The plan is to tell employees on a Friday afternoon by e-mail, give one month's pay, and cut off system access the same day. Employees on work visas would have 60 days to find a new job. The board wants the news kept secret until then so clients do not hear first.",
      affected: "Employees being laid off, remaining staff, clients, the leadership team",
    },
  },
  {
    id: "hospital-ventilator",
    label: "Hospital: one ventilator, two patients",
    case: {
      status: "made",
      description:
        "During a surge of patients, a small district hospital had one free ventilator and two patients who needed it: a 78-year-old with heart disease who arrived first, and a 35-year-old who arrived an hour later with a better chance of recovery. The doctor on duty gave the ventilator to the younger patient and moved the older patient to oxygen support. The family of the older patient was told only after the decision. The hospital has no written policy for this situation.",
      affected: "Both patients and their families, the doctor, other hospital staff",
    },
  },
  {
    id: "school-cctv",
    label: "School: CCTV in classrooms",
    case: {
      status: "considering",
      description:
        "A private school wants to install CCTV cameras with audio in every classroom after a complaint about a teacher shouting at students. Parents would be able to watch the live feed on an app. Teachers were not consulted. The footage would be kept for a year on a vendor's cloud server. The school says it will improve safety and teaching quality.",
      affected: "Students, teachers, parents, the school management",
    },
  },
  {
    id: "supplier-safety",
    label: "Factory: keep a cheaper supplier",
    case: {
      status: "made",
      description:
        "A factory switched to a cheaper supplier of protective gloves to cut costs by 20%. Two workers have since reported small cuts while handling sheet metal. The safety officer raised it with the manager, who decided to keep the supplier until the contract ends in six months and to remind workers to be careful. The incidents were recorded as minor and not reported outside the company.",
      affected: "Factory workers, the safety officer, the manager, the company",
    },
  },
];
