import type { ClaimBundle } from "@/lib/fhir/schemas";
import type { AuditFinding, HistoricalClaimRecord } from "@/lib/engine/code-matcher";

export interface CrossClaimTimelineEntry {
  claimId: string;
  facilityName: string;
  classCode: "IMP" | "AMB" | "EMER";
  primaryIcd10: string;
  startDate: string;
  endDate: string;
  isCurrentClaim: boolean;
  conflictKind: "NONE" | "INPATIENT_OVERLAP" | "DUPLICATE_EPISODE";
}

function intervalsOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && startB <= endA;
}

export function runCrossClaimEngine(
  bundle: ClaimBundle,
  patientPseudonymToken: string,
  patientPriorHistory: readonly HistoricalClaimRecord[]
): {
  score: number;
  findings: AuditFinding[];
  timeline: CrossClaimTimelineEntry[];
} {
  let score = 0;
  const findings: AuditFinding[] = [];
  const timeline: CrossClaimTimelineEntry[] = [];

  const curStart = bundle.encounter.period.start;
  const curEnd = bundle.encounter.period.end;
  const curPrimary = bundle.conditions.find((c) => c.role === "primary")?.icd10Code ?? bundle.conditions[0]?.icd10Code ?? "UNKNOWN";

  for (const prior of patientPriorHistory) {
    if (prior.claimId === bundle.claim.claimId) {
      continue;
    }

    let conflictKind: CrossClaimTimelineEntry["conflictKind"] = "NONE";

    const isExactDuplicate =
      prior.primaryIcd10 === curPrimary &&
      prior.period.start === curStart &&
      prior.facilityId === bundle.encounter.facilityId;

    const isCrossFacilityInpatientOverlap =
      bundle.encounter.classCode === "IMP" &&
      prior.classCode === "IMP" &&
      prior.facilityId !== bundle.encounter.facilityId &&
      intervalsOverlap(curStart, curEnd, prior.period.start, prior.period.end);

    if (isExactDuplicate) {
      conflictKind = "DUPLICATE_EPISODE";
      score += 55;
      findings.push({
        id: `DUP-${prior.claimId}`,
        module: "CROSS_CLAIM_GRAPH",
        severity: "CRITICAL",
        scoreContribution: 55,
        title: `Repeat Episode Billing Detected against ${prior.claimId}`,
        explanation: `Pseudonymized patient ${patientPseudonymToken} already has an identical ${curPrimary} episode at ${prior.facilityName} starting ${prior.period.start}.`,
        fhirReferences: [`Encounter/${bundle.encounter.id}`, `PriorClaim/${prior.claimId}`],
      });
    } else if (isCrossFacilityInpatientOverlap) {
      conflictKind = "INPATIENT_OVERLAP";
      score += 60;
      findings.push({
        id: `OVERLAP-${prior.claimId}`,
        module: "CROSS_CLAIM_GRAPH",
        severity: "CRITICAL",
        scoreContribution: 60,
        title: `Impossible Cross-Facility Inpatient Overlap (${prior.facilityName})`,
        explanation: `Pseudonymized patient ${patientPseudonymToken} is billed inpatient at ${bundle.encounter.facilityName} (${curStart} to ${curEnd}) while simultaneously recorded inpatient on claim ${prior.claimId} at ${prior.facilityName} (${prior.period.start} to ${prior.period.end}).`,
        fhirReferences: [`Encounter/${bundle.encounter.id}`, `PriorClaim/${prior.claimId}`],
      });
    }

    timeline.push({
      claimId: prior.claimId,
      facilityName: prior.facilityName,
      classCode: prior.classCode,
      primaryIcd10: prior.primaryIcd10,
      startDate: prior.period.start,
      endDate: prior.period.end,
      isCurrentClaim: false,
      conflictKind,
    });
  }

  timeline.push({
    claimId: bundle.claim.claimId,
    facilityName: bundle.encounter.facilityName,
    classCode: bundle.encounter.classCode,
    primaryIcd10: curPrimary,
    startDate: curStart,
    endDate: curEnd,
    isCurrentClaim: true,
    conflictKind: findings.length > 0 ? "INPATIENT_OVERLAP" : "NONE",
  });

  timeline.sort((a, b) => a.startDate.localeCompare(b.startDate));

  return {
    score: Math.min(65, score),
    findings,
    timeline,
  };
}
