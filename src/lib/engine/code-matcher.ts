import { ICD10_CATALOG, type VitalCriterion } from "@/lib/demo/knowledge-base";
import type { ClaimBundle, FhirObservationResource } from "@/lib/fhir/schemas";
import type { ExtractedClinicalSignals } from "@/lib/engine/clinical-lexicon";

export interface EvidenceCheckItem {
  id: string;
  icd10Code: string;
  requirementLabel: string;
  fhirResourceRef: string;
  observedValueSummary: string;
  satisfied: boolean;
}

export interface AuditFinding {
  id: string;
  module: "CLINICAL_CODE_MATCHER" | "CROSS_CLAIM_GRAPH" | "REALTIME_DUR";
  severity: "CRITICAL" | "WARNING" | "INFO";
  scoreContribution: number;
  title: string;
  explanation: string;
  fhirReferences: string[];
}

export interface SuggestedClinicalFix {
  summary: string;
  removeConditionIcd10Codes: string[];
  removeMedicationIngredients: string[];
  targetDrgCode: string;
  targetTariffUsd: number;
}

export interface HistoricalClaimRecord {
  claimId: string;
  patientNationalIdRaw: string;
  facilityId: string;
  facilityName: string;
  classCode: "IMP" | "AMB";
  primaryIcd10: string;
  organChapter: string;
  period: {
    start: string;
    end: string;
  };
  dispensedMedications: {
    genericIngredient: string;
    display: string;
    dispensedOn: string;
    daysSupply: number;
  }[];
}

function evaluateVitalCriterion(
  criterion: VitalCriterion,
  observations: readonly FhirObservationResource[]
): { satisfied: boolean; summary: string; ref: string } {
  const matching = observations.filter((obs) => obs.code === criterion.metric);
  if (matching.length === 0) {
    return {
      satisfied: false,
      summary: `No FHIR Observation recorded for ${criterion.metric}`,
      ref: `Observation/${criterion.metric} (missing)`,
    };
  }

  for (const obs of matching) {
    const val = obs.valueNumber;
    const hit =
      (criterion.operator === "lt" && val < criterion.threshold) ||
      (criterion.operator === "gt" && val > criterion.threshold) ||
      (criterion.operator === "lte" && val <= criterion.threshold) ||
      (criterion.operator === "gte" && val >= criterion.threshold);
    if (hit) {
      return {
        satisfied: true,
        summary: `${obs.display}: ${val} ${obs.unit}`,
        ref: `Observation/${obs.id}`,
      };
    }
  }

  const first = matching[0];
  return {
    satisfied: false,
    summary: first ? `Recorded ${first.valueNumber} ${first.unit} (does not meet ${criterion.label})` : "Not met",
    ref: first ? `Observation/${first.id}` : `Observation/${criterion.metric}`,
  };
}

function daysBetweenIso(dateA: string, dateB: string): number {
  const msPerDay = 86_400_000;
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  return Math.round((b - a) / msPerDay);
}

export function runClinicalCodeMatcher(
  bundle: ClaimBundle,
  signals: ExtractedClinicalSignals,
  patientPriorHistory: readonly HistoricalClaimRecord[]
): {
  score: number;
  tariffVarianceUsd: number;
  evidenceChecklist: EvidenceCheckItem[];
  findings: AuditFinding[];
  unsubstantiatedUpgrades: string[];
} {
  let score = 0;
  const evidenceChecklist: EvidenceCheckItem[] = [];
  const findings: AuditFinding[] = [];
  const unsubstantiatedUpgrades: string[] = [];
  const seenCodes = new Set<string>();
  let hasSubstantiatedUpgrade = false;

  for (const cond of bundle.conditions) {
    const code = cond.icd10Code.trim().toUpperCase();
    if (seenCodes.has(code)) {
      continue;
    }
    seenCodes.add(code);

    const rubric = ICD10_CATALOG.find((item) => item.icd10Code === code);
    if (!rubric) {
      score += 25;
      findings.push({
        id: `NO-RUBRIC-${code}`,
        module: "CLINICAL_CODE_MATCHER",
        severity: "WARNING",
        scoreContribution: 25,
        title: `No Evidence Rubric for ${cond.icd10Code}`,
        explanation: "This code cannot be verified automatically, so the claim needs a manual coder review.",
        fhirReferences: [`Condition/${cond.id}`],
      });
      continue;
    }

    let satisfiedVitalCount = 0;
    const missingLabels: string[] = [];
    const refs: string[] = [`Condition/${cond.id}`];

    for (const criterion of rubric.vitalCriteria) {
      const result = evaluateVitalCriterion(criterion, bundle.observations);
      evidenceChecklist.push({
        id: `${cond.id}-${criterion.id}`,
        icd10Code: cond.icd10Code,
        requirementLabel: criterion.label,
        fhirResourceRef: result.ref,
        observedValueSummary: result.summary,
        satisfied: result.satisfied,
      });
      refs.push(result.ref);
      if (result.satisfied) {
        satisfiedVitalCount += 1;
      } else {
        missingLabels.push(criterion.label);
      }
    }

    let procedureSatisfied = true;
    if (rubric.requiredProcedure) {
      const procRule = rubric.requiredProcedure;
      const matchedProc = bundle.procedures.find(
        (proc) =>
          procRule.acceptedCodes.includes(proc.code) &&
          (procRule.minVolumeMl === undefined || (proc.volumeMl ?? 0) >= procRule.minVolumeMl)
      );
      procedureSatisfied = Boolean(matchedProc);
      const procRef = matchedProc ? `Procedure/${matchedProc.id}` : `Procedure/${procRule.acceptedCodes[0]} (missing)`;
      refs.push(procRef);
      evidenceChecklist.push({
        id: `${cond.id}-${procRule.id}`,
        icd10Code: cond.icd10Code,
        requirementLabel: procRule.label,
        fhirResourceRef: procRef,
        observedValueSummary: matchedProc
          ? `${matchedProc.display}${matchedProc.volumeMl ? ` (${matchedProc.volumeMl} mL)` : ""}`
          : "Required supporting procedure absent from FHIR Bundle",
        satisfied: procedureSatisfied,
      });
      if (!procedureSatisfied) {
        missingLabels.push(procRule.label);
      }
    }

    const vitalsMet = satisfiedVitalCount >= rubric.minRequiredVitalCriteria;
    const narrativeContradiction =
      rubric.contradictedByStabilityNarrative &&
      (signals.assertsHemodynamicStability ||
        signals.negatesShockOrHypotension ||
        signals.mentionsMildDehydrationOnly) &&
      !signals.mentionsShockResuscitation;

    if (rubric.isHighSeverityUpgrade && vitalsMet && procedureSatisfied) {
      hasSubstantiatedUpgrade = true;
    }

    if (rubric.isHighSeverityUpgrade && (!vitalsMet || !procedureSatisfied)) {
      const penalty = narrativeContradiction ? 84 : 56;
      score += penalty;
      unsubstantiatedUpgrades.push(cond.icd10Code);

      const quoteNote =
        narrativeContradiction && signals.evidenceQuotes.length > 0
          ? ` Discharge narrative explicitly states: "${signals.evidenceQuotes.join('", "')}".`
          : "";

      findings.push({
        id: `UPCODE-${cond.icd10Code}`,
        module: "CLINICAL_CODE_MATCHER",
        severity: "CRITICAL",
        scoreContribution: penalty,
        title: `Unsubstantiated High-Severity Upgrade: ${cond.icd10Code} (${cond.display})`,
        explanation: `Claimed MCC upgrade requires >= ${rubric.minRequiredVitalCriteria} objective instability markers and supporting intervention, but only ${satisfiedVitalCount} vital marker(s) matched. Missing: ${missingLabels.slice(0, 3).join("; ")}.${quoteNote}`,
        fhirReferences: Array.from(new Set([...refs, `Composition/${bundle.composition.id}`])),
      });
    } else if (!rubric.isHighSeverityUpgrade && (!vitalsMet || !procedureSatisfied)) {
      score += 18;
      findings.push({
        id: `DOC-GAP-${cond.icd10Code}`,
        module: "CLINICAL_CODE_MATCHER",
        severity: "WARNING",
        scoreContribution: 18,
        title: `Incomplete Clinical Documentation for ${cond.icd10Code}`,
        explanation: `Primary diagnosis lacks expected supporting FHIR record: ${missingLabels.join("; ")}. Attach missing lab/imaging Observation before submission.`,
        fhirReferences: Array.from(new Set(refs)),
      });
    }
  }

  // Check < 7-day readmission unbundling against prior claims for same patient & organ chapter
  const primaryCondition = bundle.conditions.find((c) => c.role === "primary") ?? bundle.conditions[0];
  const primaryRubric = primaryCondition
    ? ICD10_CATALOG.find((r) => r.icd10Code === primaryCondition.icd10Code.trim().toUpperCase())
    : undefined;

  if (primaryRubric) {
    for (const prior of patientPriorHistory) {
      if (prior.claimId === bundle.claim.claimId) {
        continue;
      }
      const gapDays = daysBetweenIso(prior.period.end, bundle.encounter.period.start);
      if (gapDays >= 1 && gapDays <= 7 && prior.organChapter === primaryRubric.organChapter) {
        score += 28;
        findings.push({
          id: `UNBUNDLE-${prior.claimId}`,
          module: "CLINICAL_CODE_MATCHER",
          severity: "WARNING",
          scoreContribution: 28,
          title: `Potential Episode Unbundling (${gapDays}-Day Split Readmission)`,
          explanation: `Current ${primaryRubric.organChapter} encounter starts ${gapDays} day(s) after prior claim ${prior.claimId} (${prior.primaryIcd10} discharged ${prior.period.end}). Verify whether this belongs under a single continuing DRG episode.`,
          fhirReferences: [`Encounter/${bundle.encounter.id}`, `PriorClaim/${prior.claimId}`],
        });
      }
    }
  }

  const billsAboveBase =
    bundle.claim.claimedTariffUsd > bundle.claim.baseTariffUsd || /-MCC$/i.test(bundle.claim.drgCode);
  const unsupportedTariff = billsAboveBase && !hasSubstantiatedUpgrade && unsubstantiatedUpgrades.length === 0;

  if (unsupportedTariff) {
    score += 60;
    findings.push({
      id: "TARIFF-UNSUPPORTED",
      module: "CLINICAL_CODE_MATCHER",
      severity: "CRITICAL",
      scoreContribution: 60,
      title: "Billed Tier Has No Supporting Diagnosis",
      explanation: `Claim bills ${bundle.claim.drgCode} at $${bundle.claim.claimedTariffUsd.toLocaleString("en-US")}, above the base tier ${bundle.claim.baseDrgCode} ($${bundle.claim.baseTariffUsd.toLocaleString("en-US")}), but no coded diagnosis substantiates a high-severity upgrade.`,
      fhirReferences: [`Encounter/${bundle.encounter.id}`],
    });
  }

  const tariffVarianceUsd =
    unsubstantiatedUpgrades.length > 0 || unsupportedTariff
      ? Math.max(0, bundle.claim.claimedTariffUsd - bundle.claim.baseTariffUsd)
      : 0;

  return {
    score: Math.min(85, score),
    tariffVarianceUsd,
    evidenceChecklist,
    findings,
    unsubstantiatedUpgrades,
  };
}
