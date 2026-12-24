import type { VitalMetricCode } from "@/lib/fhir/schemas";

export interface VitalCriterion {
  id: string;
  label: string;
  metric: VitalMetricCode;
  operator: "lt" | "gt" | "lte" | "gte";
  threshold: number;
  unit: string;
}

interface ProcedureCriterion {
  id: string;
  label: string;
  acceptedCodes: readonly string[];
  minVolumeMl?: number;
}

interface Icd10AuditRubric {
  icd10Code: string;
  display: string;
  organChapter: string;
  isHighSeverityUpgrade: boolean;
  typicalDrgCode: string;
  typicalTariffUsd: number;
  minRequiredVitalCriteria: number;
  vitalCriteria: readonly VitalCriterion[];
  requiredProcedure?: ProcedureCriterion;
  contradictedByStabilityNarrative: boolean;
  clinicalRationale: string;
}

export const ICD10_CATALOG: readonly Icd10AuditRubric[] = [
  {
    icd10Code: "A09",
    display: "Infectious gastroenteritis and colitis, unspecified",
    organChapter: "digestive",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-392",
    typicalTariffUsd: 680,
    minRequiredVitalCriteria: 0,
    vitalCriteria: [],
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Base uncomplicated enteric infection managed with routine hydration.",
  },
  {
    icd10Code: "R57.1",
    display: "Hypovolemic shock",
    organChapter: "circulatory_shock",
    isHighSeverityUpgrade: true,
    typicalDrgCode: "DRG-391-MCC",
    typicalTariffUsd: 2140,
    minRequiredVitalCriteria: 2,
    vitalCriteria: [
      {
        id: "shock-sbp",
        label: "Systolic BP < 90 mmHg (hypotension)",
        metric: "systolic_bp",
        operator: "lt",
        threshold: 90,
        unit: "mmHg",
      },
      {
        id: "shock-map",
        label: "Mean Arterial Pressure < 65 mmHg",
        metric: "map",
        operator: "lt",
        threshold: 65,
        unit: "mmHg",
      },
      {
        id: "shock-hr",
        label: "Compensatory tachycardia (HR > 110 bpm)",
        metric: "heart_rate",
        operator: "gt",
        threshold: 110,
        unit: "bpm",
      },
      {
        id: "shock-lactate",
        label: "Tissue hypoperfusion (Serum Lactate >= 2.0 mmol/L)",
        metric: "lactate",
        operator: "gte",
        threshold: 2.0,
        unit: "mmol/L",
      },
    ],
    requiredProcedure: {
      id: "shock-resus",
      label: "Rapid IV crystalloid bolus (>= 1,500 mL) or vasopressor infusion",
      acceptedCodes: ["PROC-IV-BOLUS", "PROC-VASOPRESSOR"],
      minVolumeMl: 1500,
    },
    contradictedByStabilityNarrative: true,
    clinicalRationale:
      "Major Complication/Comorbidity (MCC) shock upgrade requires objective hemodynamic compromise and active resuscitation.",
  },
  {
    icd10Code: "A41.9",
    display: "Sepsis, unspecified organism",
    organChapter: "systemic_infection",
    isHighSeverityUpgrade: true,
    typicalDrgCode: "DRG-871-MCC",
    typicalTariffUsd: 3450,
    minRequiredVitalCriteria: 2,
    vitalCriteria: [
      {
        id: "sepsis-temp",
        label: "Systemic fever > 38.3 C",
        metric: "temperature_c",
        operator: "gt",
        threshold: 38.3,
        unit: "C",
      },
      {
        id: "sepsis-wbc",
        label: "Leukocytosis (WBC > 12.0 x10^9/L)",
        metric: "wbc",
        operator: "gt",
        threshold: 12.0,
        unit: "x10^9/L",
      },
      {
        id: "sepsis-lactate",
        label: "Elevated Lactate >= 2.0 mmol/L",
        metric: "lactate",
        operator: "gte",
        threshold: 2.0,
        unit: "mmol/L",
      },
    ],
    requiredProcedure: {
      id: "sepsis-culture",
      label: "Blood culture draw & IV broad-spectrum antimicrobial protocol",
      acceptedCodes: ["PROC-BLOOD-CULTURE", "PROC-IV-ANTIBIOTIC"],
    },
    contradictedByStabilityNarrative: true,
    clinicalRationale:
      "Sepsis DRG tier requires documented systemic inflammatory markers plus culture/IV antimicrobial intervention.",
  },
  {
    icd10Code: "J96.0",
    display: "Acute respiratory failure",
    organChapter: "respiratory",
    isHighSeverityUpgrade: true,
    typicalDrgCode: "DRG-189-MCC",
    typicalTariffUsd: 2980,
    minRequiredVitalCriteria: 1,
    vitalCriteria: [
      {
        id: "arf-spo2",
        label: "Hypoxemia (SpO2 < 90%)",
        metric: "spo2",
        operator: "lt",
        threshold: 90,
        unit: "%",
      },
    ],
    requiredProcedure: {
      id: "arf-vent",
      label: "High-flow oxygen or mechanical ventilation support",
      acceptedCodes: ["PROC-O2-HIGHFLOW", "PROC-MECH-VENT"],
    },
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Acute respiratory failure upgrade requires documented hypoxemia and ventilatory support.",
  },
  {
    icd10Code: "I10",
    display: "Essential (primary) hypertension",
    organChapter: "cardiovascular",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-305",
    typicalTariffUsd: 420,
    minRequiredVitalCriteria: 0,
    vitalCriteria: [],
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Chronic blood pressure management tier.",
  },
  {
    icd10Code: "E78.5",
    display: "Hyperlipidemia, unspecified",
    organChapter: "metabolic",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-641",
    typicalTariffUsd: 390,
    minRequiredVitalCriteria: 0,
    vitalCriteria: [],
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Routine lipid management diagnosis.",
  },
  {
    icd10Code: "M17.1",
    display: "Unilateral primary osteoarthritis of knee",
    organChapter: "musculoskeletal",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-554",
    typicalTariffUsd: 890,
    minRequiredVitalCriteria: 0,
    vitalCriteria: [],
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Orthopedic joint pain and mobility care episode.",
  },
  {
    icd10Code: "J18.9",
    display: "Pneumonia, unspecified organism",
    organChapter: "respiratory",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-194",
    typicalTariffUsd: 1120,
    minRequiredVitalCriteria: 1,
    vitalCriteria: [
      {
        id: "pna-temp",
        label: "Documented fever > 38.0 C",
        metric: "temperature_c",
        operator: "gt",
        threshold: 38.0,
        unit: "C",
      },
      {
        id: "pna-wbc",
        label: "Elevated WBC > 11.0 x10^9/L",
        metric: "wbc",
        operator: "gt",
        threshold: 11.0,
        unit: "x10^9/L",
      },
    ],
    requiredProcedure: {
      id: "pna-cxr",
      label: "Thoracic radiograph (Chest X-Ray)",
      acceptedCodes: ["PROC-CHEST-XRAY"],
    },
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Standard inpatient community-acquired pneumonia diagnosis.",
  },
  {
    icd10Code: "E11.9",
    display: "Type 2 diabetes mellitus without complications",
    organChapter: "metabolic",
    isHighSeverityUpgrade: false,
    typicalDrgCode: "DRG-639",
    typicalTariffUsd: 410,
    minRequiredVitalCriteria: 0,
    vitalCriteria: [],
    contradictedByStabilityNarrative: false,
    clinicalRationale: "Outpatient glycemic control management.",
  },
];

interface FormularyDrugSpec {
  genericIngredient: string;
  displayLabel: string;
  maxDailyDoseMg: number;
  maxChronicDaysSupply: number;
  formularyRestrictedToIcd10Prefixes?: readonly string[];
}

export const FORMULARY_CATALOG: readonly FormularyDrugSpec[] = [
  {
    genericIngredient: "atorvastatin",
    displayLabel: "Atorvastatin Calcium",
    maxDailyDoseMg: 80,
    maxChronicDaysSupply: 30,
  },
  {
    genericIngredient: "warfarin",
    displayLabel: "Warfarin Sodium",
    maxDailyDoseMg: 15,
    maxChronicDaysSupply: 30,
  },
  {
    genericIngredient: "ketorolac",
    displayLabel: "Ketorolac Tromethamine (NSAID)",
    maxDailyDoseMg: 40,
    maxChronicDaysSupply: 5,
  },
  {
    genericIngredient: "clarithromycin",
    displayLabel: "Clarithromycin",
    maxDailyDoseMg: 1000,
    maxChronicDaysSupply: 14,
  },
  {
    genericIngredient: "lisinopril",
    displayLabel: "Lisinopril",
    maxDailyDoseMg: 40,
    maxChronicDaysSupply: 30,
  },
  {
    genericIngredient: "spironolactone",
    displayLabel: "Spironolactone",
    maxDailyDoseMg: 100,
    maxChronicDaysSupply: 30,
  },
  {
    genericIngredient: "metformin",
    displayLabel: "Metformin HCl",
    maxDailyDoseMg: 2000,
    maxChronicDaysSupply: 30,
    formularyRestrictedToIcd10Prefixes: ["E11", "E10", "R73"],
  },
  {
    genericIngredient: "ceftriaxone",
    displayLabel: "Ceftriaxone IV",
    maxDailyDoseMg: 4000,
    maxChronicDaysSupply: 14,
  },
  {
    genericIngredient: "azithromycin",
    displayLabel: "Azithromycin",
    maxDailyDoseMg: 500,
    maxChronicDaysSupply: 7,
  },
  {
    genericIngredient: "ondansetron",
    displayLabel: "Ondansetron",
    maxDailyDoseMg: 24,
    maxChronicDaysSupply: 7,
  },
];

interface DrugInteractionRule {
  id: string;
  ingredientA: string;
  ingredientB: string;
  severity: "CONTRAINDICATED" | "MAJOR" | "MODERATE";
  scorePenalty: number;
  clinicalMechanism: string;
  recommendedAction: string;
}

export const DUR_INTERACTION_RULES: readonly DrugInteractionRule[] = [
  {
    id: "DDI-WARFARIN-KETOROLAC",
    ingredientA: "warfarin",
    ingredientB: "ketorolac",
    severity: "CONTRAINDICATED",
    scorePenalty: 35,
    clinicalMechanism:
      "Concurrent oral anticoagulation and systemic ketorolac markedly elevates severe gastrointestinal hemorrhage risk.",
    recommendedAction:
      "Discontinue ketorolac; switch to non-NSAID analgesic protocol and verify INR monitoring.",
  },
  {
    id: "DDI-ATORVASTATIN-CLARITHROMYCIN",
    ingredientA: "atorvastatin",
    ingredientB: "clarithromycin",
    severity: "MAJOR",
    scorePenalty: 28,
    clinicalMechanism:
      "Strong CYP3A4 inhibition by clarithromycin raises atorvastatin concentration and acute myopathy/rhabdomyolysis risk.",
    recommendedAction:
      "Temporarily suspend atorvastatin during macrolide therapy or select non-CYP3A4 antibiotic.",
  },
  {
    id: "DDI-LISINOPRIL-SPIRONOLACTONE",
    ingredientA: "lisinopril",
    ingredientB: "spironolactone",
    severity: "MODERATE",
    scorePenalty: 18,
    clinicalMechanism:
      "Combined ACE inhibition and potassium-sparing diuresis increases life-threatening hyperkalemia risk.",
    recommendedAction: "Confirm serum potassium and renal function monitoring within 72 hours.",
  },
];
