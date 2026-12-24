import { DUR_INTERACTION_RULES, FORMULARY_CATALOG } from "@/lib/demo/knowledge-base";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import type { AuditFinding, HistoricalClaimRecord } from "@/lib/engine/code-matcher";

export interface DurAlertItem {
  id: string;
  category: "DUPLICATE_THERAPY" | "DRUG_INTERACTION" | "QUOTA_EXCEEDED" | "INDICATION_MISMATCH";
  severity: "CRITICAL" | "WARNING";
  medicationDisplay: string;
  genericIngredient: string;
  detail: string;
  recommendedAction: string;
  fhirRef: string;
}

/** Reviewer-facing names for each DUR rule category. */
export const DUR_CATEGORY_LABELS: Record<DurAlertItem["category"], string> = {
  DUPLICATE_THERAPY: "Therapeutic duplication",
  DRUG_INTERACTION: "Drug interaction",
  QUOTA_EXCEEDED: "Quantity or dose limit",
  INDICATION_MISMATCH: "Missing indication",
};

function daysBetween(startIso: string, endIso: string): number {
  const msPerDay = 86_400_000;
  return Math.round((Date.parse(`${endIso}T00:00:00Z`) - Date.parse(`${startIso}T00:00:00Z`)) / msPerDay);
}

/**
 * Real-Time Drug Utilization Review (DUR) engine modeled on South Korea's HIRA DUR benchmark.
 */
export function runDurEngine(
  bundle: ClaimBundle,
  patientPriorHistory: readonly HistoricalClaimRecord[]
): {
  score: number;
  alerts: DurAlertItem[];
  findings: AuditFinding[];
  flaggedIngredients: string[];
} {
  let score = 0;
  const alerts: DurAlertItem[] = [];
  const findings: AuditFinding[] = [];
  const flaggedIngredients = new Set<string>();

  const conditionCodes = bundle.conditions.map((c) => c.icd10Code.toUpperCase());

  // Collect active historical dispenses with remaining supply at encounter/prescription date
  const activePriorMeds: {
    claimId: string;
    facilityName: string;
    genericIngredient: string;
    display: string;
    remainingDays: number;
  }[] = [];

  for (const prior of patientPriorHistory) {
    if (prior.claimId === bundle.claim.claimId) {
      continue;
    }
    for (const disp of prior.dispensedMedications) {
      const elapsed = daysBetween(disp.dispensedOn, bundle.encounter.period.start);
      const remainingDays = disp.daysSupply - elapsed;
      if (elapsed >= 0 && remainingDays > 5) {
        activePriorMeds.push({
          claimId: prior.claimId,
          facilityName: prior.facilityName,
          genericIngredient: disp.genericIngredient.toLowerCase(),
          display: disp.display,
          remainingDays,
        });
      }
    }
  }

  for (const rx of bundle.medicationRequests) {
    const ingredient = rx.genericIngredient.trim().toLowerCase();
    const spec = FORMULARY_CATALOG.find((item) => item.genericIngredient === ingredient);
    const rxRef = `MedicationRequest/${rx.id}`;

    // 1. Cross-facility active duplicate ingredient check
    const priorDup = activePriorMeds.find((item) => item.genericIngredient === ingredient);
    if (priorDup) {
      score += 32;
      flaggedIngredients.add(ingredient);
      const detail = `Patient holds ${priorDup.remainingDays} days of active remaining supply from ${priorDup.facilityName} (Claim ${priorDup.claimId}). New ${rx.daysSupply}-day dispense duplicates active chronic therapy.`;
      alerts.push({
        id: `DUR-DUP-${rx.id}`,
        category: "DUPLICATE_THERAPY",
        severity: "CRITICAL",
        medicationDisplay: rx.display,
        genericIngredient: ingredient,
        detail,
        recommendedAction: `Hold duplicate refill until active supply reaches <= 5 days remaining.`,
        fhirRef: rxRef,
      });
      findings.push({
        id: `DUR-DUP-${rx.id}`,
        module: "REALTIME_DUR",
        severity: "CRITICAL",
        scoreContribution: 32,
        title: `Cross-Facility Duplicate Active Ingredient: ${rx.display}`,
        explanation: detail,
        fhirReferences: [rxRef, `PriorClaim/${priorDup.claimId}`],
      });
    }

    if (spec) {
      // 2. Days supply / chronic quota ceiling
      if (rx.daysSupply > spec.maxChronicDaysSupply) {
        score += 20;
        flaggedIngredients.add(ingredient);
        const detail = `Prescribed ${rx.daysSupply}-day supply exceeds formulary maximum ceiling of ${spec.maxChronicDaysSupply} days for ${spec.displayLabel}.`;
        alerts.push({
          id: `DUR-QUOTA-${rx.id}`,
          category: "QUOTA_EXCEEDED",
          severity: "WARNING",
          medicationDisplay: rx.display,
          genericIngredient: ingredient,
          detail,
          recommendedAction: `Adjust daysSupply to <= ${spec.maxChronicDaysSupply} days.`,
          fhirRef: rxRef,
        });
        findings.push({
          id: `DUR-QUOTA-${rx.id}`,
          module: "REALTIME_DUR",
          severity: "WARNING",
          scoreContribution: 20,
          title: `Formulary Quota Breach: ${rx.display} (${rx.daysSupply} days)`,
          explanation: detail,
          fhirReferences: [rxRef],
        });
      }

      // 3. Max daily dose check
      const totalDailyMg = rx.doseMg * rx.dailyFrequency;
      if (totalDailyMg > spec.maxDailyDoseMg) {
        score += 22;
        flaggedIngredients.add(ingredient);
        const detail = `Daily dose ${totalDailyMg} mg/day (${rx.doseMg} mg x ${rx.dailyFrequency}) exceeds safe formulary limit of ${spec.maxDailyDoseMg} mg/day.`;
        alerts.push({
          id: `DUR-DOSE-${rx.id}`,
          category: "QUOTA_EXCEEDED",
          severity: "CRITICAL",
          medicationDisplay: rx.display,
          genericIngredient: ingredient,
          detail,
          recommendedAction: `Reduce daily dosage within <= ${spec.maxDailyDoseMg} mg/day ceiling.`,
          fhirRef: rxRef,
        });
        findings.push({
          id: `DUR-DOSE-${rx.id}`,
          module: "REALTIME_DUR",
          severity: "CRITICAL",
          scoreContribution: 22,
          title: `Excessive Daily Regimen: ${rx.display} (${totalDailyMg} mg/day)`,
          explanation: detail,
          fhirReferences: [rxRef],
        });
      }

      // 4. Formulary diagnosis indication check
      if (spec.formularyRestrictedToIcd10Prefixes && spec.formularyRestrictedToIcd10Prefixes.length > 0) {
        const hasValidIndication = conditionCodes.some((code) =>
          spec.formularyRestrictedToIcd10Prefixes?.some((prefix) => code.startsWith(prefix))
        );
        if (!hasValidIndication) {
          score += 18;
          flaggedIngredients.add(ingredient);
          const detail = `${spec.displayLabel} requires documented ICD-10 indication (${spec.formularyRestrictedToIcd10Prefixes.join(", ")}), none present on claim.`;
          alerts.push({
            id: `DUR-IND-${rx.id}`,
            category: "INDICATION_MISMATCH",
            severity: "WARNING",
            medicationDisplay: rx.display,
            genericIngredient: ingredient,
            detail,
            recommendedAction: `Verify supporting diagnosis Condition or remove unindicated item.`,
            fhirRef: rxRef,
          });
          findings.push({
            id: `DUR-IND-${rx.id}`,
            module: "REALTIME_DUR",
            severity: "WARNING",
            scoreContribution: 18,
            title: `Missing Formulary Indication for ${rx.display}`,
            explanation: detail,
            fhirReferences: [rxRef],
          });
        }
      }
    }
  }

  // 5. Drug-Drug Interaction check (across current prescriptions + active prior medications)
  const combinedMeds: { ingredient: string; display: string; ref: string; isNewRx: boolean }[] = [
    ...bundle.medicationRequests.map((rx) => ({
      ingredient: rx.genericIngredient.trim().toLowerCase(),
      display: rx.display,
      ref: `MedicationRequest/${rx.id}`,
      isNewRx: true,
    })),
    ...activePriorMeds.map((pm) => ({
      ingredient: pm.genericIngredient,
      display: `${pm.display} (active from ${pm.facilityName})`,
      ref: `PriorClaim/${pm.claimId}`,
      isNewRx: false,
    })),
  ];

  for (const rule of DUR_INTERACTION_RULES) {
    const medA = combinedMeds.find((m) => m.ingredient === rule.ingredientA);
    const medB = combinedMeds.find((m) => m.ingredient === rule.ingredientB);
    if (medA && medB && (medA.isNewRx || medB.isNewRx)) {
      score += rule.scorePenalty;
      if (medA.isNewRx) {
        flaggedIngredients.add(medA.ingredient);
      }
      if (medB.isNewRx) {
        flaggedIngredients.add(medB.ingredient);
      }
      // Prefer removing the newly added acute offending drug (ingredientB in our rules)
      if (bundle.medicationRequests.some((rx) => rx.genericIngredient.trim().toLowerCase() === rule.ingredientB)) {
        flaggedIngredients.add(rule.ingredientB);
      }

      alerts.push({
        id: rule.id,
        category: "DRUG_INTERACTION",
        severity: rule.severity === "MODERATE" ? "WARNING" : "CRITICAL",
        medicationDisplay: `${medA.display} + ${medB.display}`,
        genericIngredient: rule.ingredientB,
        detail: `${rule.severity} interaction: ${rule.clinicalMechanism}`,
        recommendedAction: rule.recommendedAction,
        fhirRef: `${medA.ref}, ${medB.ref}`,
      });
      findings.push({
        id: rule.id,
        module: "REALTIME_DUR",
        severity: rule.severity === "MODERATE" ? "WARNING" : "CRITICAL",
        scoreContribution: rule.scorePenalty,
        title: `HIRA DUR ${rule.severity} Interaction: ${rule.ingredientA.toUpperCase()} + ${rule.ingredientB.toUpperCase()}`,
        explanation: `${rule.clinicalMechanism} Action: ${rule.recommendedAction}`,
        fhirReferences: [medA.ref, medB.ref],
      });
    }
  }

  return {
    score: Math.min(60, score),
    alerts,
    findings,
    flaggedIngredients: Array.from(flaggedIngredients),
  };
}
