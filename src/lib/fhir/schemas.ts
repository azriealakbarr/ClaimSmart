import { z } from "zod";

const VitalMetricCodeSchema = z.enum([
  "systolic_bp",
  "diastolic_bp",
  "map",
  "heart_rate",
  "temperature_c",
  "wbc",
  "lactate",
  "spo2",
]);

export type VitalMetricCode = z.infer<typeof VitalMetricCodeSchema>;

const FhirPatientResourceSchema = z.object({
  resourceType: z.literal("Patient"),
  id: z.string().min(1),
  nationalIdRaw: z.string().min(6),
  displayInitials: z.string().min(2).max(6),
  ageYears: z.number().int().min(0).max(120),
  gender: z.enum(["male", "female", "other"]),
});

const FhirEncounterResourceSchema = z.object({
  resourceType: z.literal("Encounter"),
  id: z.string().min(1),
  classCode: z.enum(["IMP", "AMB", "EMER"]),
  facilityId: z.string().min(1),
  facilityName: z.string().min(1),
  attendingClinician: z.string().min(1),
  period: z.object({
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date"),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date"),
  }),
});

const FhirConditionResourceSchema = z.object({
  resourceType: z.literal("Condition"),
  id: z.string().min(1),
  role: z.enum(["primary", "secondary"]),
  icd10Code: z.string().min(3),
  display: z.string().min(2),
});

const FhirObservationResourceSchema = z.object({
  resourceType: z.literal("Observation"),
  id: z.string().min(1),
  code: VitalMetricCodeSchema,
  display: z.string().min(2),
  valueNumber: z.number(),
  unit: z.string().min(1),
});

const FhirProcedureResourceSchema = z.object({
  resourceType: z.literal("Procedure"),
  id: z.string().min(1),
  code: z.string().min(3),
  display: z.string().min(2),
  volumeMl: z.number().nonnegative().optional(),
});

const FhirMedicationRequestResourceSchema = z.object({
  resourceType: z.literal("MedicationRequest"),
  id: z.string().min(1),
  genericIngredient: z.string().min(2),
  display: z.string().min(2),
  doseMg: z.number().positive(),
  dailyFrequency: z.number().int().min(1).max(12),
  daysSupply: z.number().int().min(1).max(180),
  authoredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date"),
});

const FhirCompositionResourceSchema = z.object({
  resourceType: z.literal("Composition"),
  id: z.string().min(1),
  title: z.string().min(2),
  clinicalNarrative: z.string().min(10),
});

const ClaimHeaderSchema = z.object({
  claimId: z.string().min(3),
  drgCode: z.string().min(3),
  drgTitle: z.string().min(3),
  claimedTariffUsd: z.number().nonnegative(),
  baseDrgCode: z.string().min(3),
  baseTariffUsd: z.number().nonnegative(),
  provenance: z.enum(["simulated", "custom_sandbox"]),
  hospitalJustification: z.string().optional(),
});

export const ClaimBundleSchema = z.object({
  resourceType: z.literal("Bundle"),
  type: z.literal("collection"),
  claim: ClaimHeaderSchema,
  patient: FhirPatientResourceSchema,
  encounter: FhirEncounterResourceSchema,
  conditions: z.array(FhirConditionResourceSchema).min(1),
  observations: z.array(FhirObservationResourceSchema),
  procedures: z.array(FhirProcedureResourceSchema),
  medicationRequests: z.array(FhirMedicationRequestResourceSchema),
  composition: FhirCompositionResourceSchema,
});

export type FhirObservationResource = z.infer<typeof FhirObservationResourceSchema>;
export type ClaimBundle = z.infer<typeof ClaimBundleSchema>;
