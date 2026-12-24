import type { ClaimBundle } from "@/lib/fhir/schemas";
import { pseudonymizePatientId } from "@/lib/privacy/pseudonymize";
import {
  extractClinicalSignalsDeterministic,
  type ExtractedClinicalSignals,
} from "@/lib/engine/clinical-lexicon";
import {
  runClinicalCodeMatcher,
  type AuditFinding,
  type EvidenceCheckItem,
  type HistoricalClaimRecord,
  type SuggestedClinicalFix,
} from "@/lib/engine/code-matcher";
import { runCrossClaimEngine, type CrossClaimTimelineEntry } from "@/lib/engine/cross-claim";
import { runDurEngine, type DurAlertItem } from "@/lib/engine/dur-engine";
import { getRiskTierMeta, type RiskTierMeta } from "@/lib/engine/risk-tiers";

const CLAIMSMART_ENGINE_VERSION = "claimsmart-rules-1.0.0";

export interface ExplainableAuditReport {
  claimId: string;
  totalScore: number;
  tier: RiskTierMeta;
  subScores: {
    clinicalCode: number;
    crossClaim: number;
    dur: number;
  };
  tariffVarianceUsd: number;
  patientPseudonymToken: string;
  patientPseudonymHashHex: string;
  clinicalSignals: ExtractedClinicalSignals;
  evidenceChecklist: EvidenceCheckItem[];
  findings: AuditFinding[];
  crossClaimTimeline: CrossClaimTimelineEntry[];
  durAlerts: DurAlertItem[];
  suggestedFix: SuggestedClinicalFix | null;
  engineVersion: string;
  rulesEvaluatedCount: number;
}

export function auditClaimBundle(
  bundle: ClaimBundle,
  historicalLedger: readonly HistoricalClaimRecord[],
  overrideSignals?: ExtractedClinicalSignals
): ExplainableAuditReport {
  const currentPseudonym = pseudonymizePatientId(bundle.patient.nationalIdRaw);

  // Match historical claims strictly via salted SHA-256 pseudonym hash (privacy-preserving lookup)
  const patientPriorHistory = historicalLedger.filter(
    (record) => pseudonymizePatientId(record.patientNationalIdRaw).fullHashHex === currentPseudonym.fullHashHex
  );

  const clinicalSignals =
    overrideSignals ?? extractClinicalSignalsDeterministic(bundle.composition.clinicalNarrative);

  const mod1 = runClinicalCodeMatcher(bundle, clinicalSignals, patientPriorHistory);
  const mod2 = runCrossClaimEngine(bundle, currentPseudonym.token, patientPriorHistory);
  const mod3 = runDurEngine(bundle, patientPriorHistory);

  const totalScore = Math.min(100, mod1.score + mod2.score + mod3.score);
  const tier = getRiskTierMeta(totalScore);

  const findings = [...mod1.findings, ...mod2.findings, ...mod3.findings].sort(
    (a, b) => b.scoreContribution - a.scoreContribution
  );

  const canSuggestFix =
    mod1.unsubstantiatedUpgrades.length > 0 || mod3.flaggedIngredients.length > 0;

  const suggestedFix: SuggestedClinicalFix | null = canSuggestFix
    ? {
        summary: [
          mod1.unsubstantiatedUpgrades.length > 0
            ? `Remove unsubstantiated upgrade code(s) ${mod1.unsubstantiatedUpgrades.join(", ")} and align DRG to ${bundle.claim.baseDrgCode} ($${bundle.claim.baseTariffUsd.toLocaleString("en-US")})`
            : null,
          mod3.flaggedIngredients.length > 0
            ? `Hold/adjust flagged DUR prescription(s): ${mod3.flaggedIngredients.join(", ")}`
            : null,
        ]
          .filter(Boolean)
          .join("; "),
        removeConditionIcd10Codes: mod1.unsubstantiatedUpgrades,
        removeMedicationIngredients: mod3.flaggedIngredients,
        targetDrgCode:
          mod1.unsubstantiatedUpgrades.length > 0 ? bundle.claim.baseDrgCode : bundle.claim.drgCode,
        targetTariffUsd:
          mod1.unsubstantiatedUpgrades.length > 0
            ? bundle.claim.baseTariffUsd
            : bundle.claim.claimedTariffUsd,
      }
    : null;

  const rulesEvaluatedCount =
    mod1.evidenceChecklist.length +
    patientPriorHistory.length +
    bundle.medicationRequests.length +
    bundle.conditions.length;

  return {
    claimId: bundle.claim.claimId,
    totalScore,
    tier,
    subScores: {
      clinicalCode: mod1.score,
      crossClaim: mod2.score,
      dur: mod3.score,
    },
    tariffVarianceUsd: mod1.tariffVarianceUsd,
    patientPseudonymToken: currentPseudonym.token,
    patientPseudonymHashHex: currentPseudonym.fullHashHex,
    clinicalSignals,
    evidenceChecklist: mod1.evidenceChecklist,
    findings,
    crossClaimTimeline: mod2.timeline,
    durAlerts: mod3.alerts,
    suggestedFix,
    engineVersion: CLAIMSMART_ENGINE_VERSION,
    rulesEvaluatedCount,
  };
}

export function applySuggestedClinicalFix(
  bundle: ClaimBundle,
  fix: SuggestedClinicalFix
): ClaimBundle {
  const nextConditions = bundle.conditions.filter(
    (c) => !fix.removeConditionIcd10Codes.includes(c.icd10Code) || c.role === "primary"
  );
  const nextMeds = bundle.medicationRequests.filter(
    (rx) => !fix.removeMedicationIngredients.includes(rx.genericIngredient.trim().toLowerCase())
  );

  return {
    ...bundle,
    claim: {
      ...bundle.claim,
      drgCode: fix.targetDrgCode,
      drgTitle: `${fix.targetDrgCode} (Clinically Aligned Base Tier)`,
      claimedTariffUsd: fix.targetTariffUsd,
    },
    conditions: nextConditions,
    medicationRequests: nextMeds,
  };
}
