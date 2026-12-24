import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

/**
 * FHIR & cross-claim evidence graph: a pure projection of one claim bundle and its audit report into
 * four layers (pseudonym token, facility encounters, claimed ICD-10 / DRG, FHIR evidence).
 * Node ids are the same FHIR references the engines cite in `AuditFinding.fhirReferences`, so a
 * finding maps to its evidence path without any extra bookkeeping.
 */

export const EVIDENCE_LAYERS = [
  "Pseudonym token",
  "Facility encounters",
  "Claimed ICD-10 / DRG",
  "FHIR evidence",
] as const;

export type EvidenceLayer = 0 | 1 | 2 | 3;

export type EvidenceNodeKind =
  | "token"
  | "encounter"
  | "prior-claim"
  | "claim"
  | "condition"
  | "observation"
  | "procedure"
  | "medication"
  | "composition";

/** `unmet`: cited but does not meet the rubric. `missing`: required but absent from the bundle. */
export type EvidenceStatus = "neutral" | "met" | "unmet" | "missing" | "conflict";

export interface EvidenceGraphNode {
  id: string;
  layer: EvidenceLayer;
  kind: EvidenceNodeKind;
  caption: string;
  label: string;
  detail: string;
  status: EvidenceStatus;
}

interface EvidenceGraphEdge {
  id: string;
  source: string;
  target: string;
  status: EvidenceStatus;
}

interface EvidenceGraph {
  nodes: EvidenceGraphNode[];
  edges: EvidenceGraphEdge[];
  tokenId: string;
  encounterId: string;
  claimNodeId: string;
}

interface EvidencePath {
  nodeIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(iso: string): string {
  const month = MONTHS[Number(iso.slice(5, 7)) - 1] ?? iso.slice(5, 7);
  return `${month} ${Number(iso.slice(8, 10))}`;
}

function stayLabel(start: string, end: string): string {
  return start === end ? shortDate(start) : `${shortDate(start)} to ${shortDate(end)}`;
}

function worstStatus(statuses: readonly boolean[]): EvidenceStatus {
  if (statuses.length === 0) return "neutral";
  return statuses.every(Boolean) ? "met" : "unmet";
}

export function buildEvidenceGraph(
  bundle: ClaimBundle,
  report: ExplainableAuditReport
): EvidenceGraph {
  const nodes = new Map<string, EvidenceGraphNode>();
  const edges = new Map<string, EvidenceGraphEdge>();

  const addNode = (node: EvidenceGraphNode) => {
    if (!nodes.has(node.id)) nodes.set(node.id, node);
  };
  const addEdge = (source: string, target: string, status: EvidenceStatus) => {
    const id = `${source}->${target}`;
    if (!edges.has(id)) edges.set(id, { id, source, target, status });
  };

  const tokenId = "Patient/pseudonym";
  const encounterId = `Encounter/${bundle.encounter.id}`;
  const claimNodeId = `Claim/${bundle.claim.claimId}`;
  const current = report.crossClaimTimeline.find((entry) => entry.isCurrentClaim);
  const currentConflict = current !== undefined && current.conflictKind !== "NONE";

  addNode({
    id: tokenId,
    layer: 0,
    kind: "token",
    caption: "Patient · salted SHA-256",
    label: report.patientPseudonymToken,
    detail: `${report.crossClaimTimeline.length} encounter${report.crossClaimTimeline.length === 1 ? "" : "s"} on this token`,
    status: "neutral",
  });

  addNode({
    id: encounterId,
    layer: 1,
    kind: "encounter",
    caption: `Encounter · ${bundle.encounter.classCode} · this claim`,
    label: bundle.encounter.facilityName,
    detail: `${stayLabel(bundle.encounter.period.start, bundle.encounter.period.end)} · ${bundle.claim.claimId}`,
    status: currentConflict ? "conflict" : "neutral",
  });
  addEdge(tokenId, encounterId, currentConflict ? "conflict" : "neutral");

  for (const entry of report.crossClaimTimeline) {
    if (entry.isCurrentClaim) continue;
    const id = `PriorClaim/${entry.claimId}`;
    const conflict = entry.conflictKind !== "NONE";
    addNode({
      id,
      layer: 1,
      kind: "prior-claim",
      caption: `Paid claim · ${entry.classCode} · ${entry.claimId}`,
      label: entry.facilityName,
      detail: `${stayLabel(entry.startDate, entry.endDate)}${conflict ? " · overlap" : ""}`,
      status: conflict ? "conflict" : "neutral",
    });
    addEdge(tokenId, id, conflict ? "conflict" : "neutral");
  }

  const variance = report.tariffVarianceUsd;
  addNode({
    id: claimNodeId,
    layer: 2,
    kind: "claim",
    caption: "Claim · billed DRG",
    label: bundle.claim.drgCode,
    detail: `$${bundle.claim.claimedTariffUsd.toLocaleString("en-US")} billed${variance > 0 ? ` · +$${variance.toLocaleString("en-US")}` : ""}`,
    status: variance > 0 ? "unmet" : "neutral",
  });
  addEdge(encounterId, claimNodeId, variance > 0 ? "unmet" : "neutral");

  const checklistByCode = new Map<string, ExplainableAuditReport["evidenceChecklist"]>();
  for (const item of report.evidenceChecklist) {
    checklistByCode.set(item.icd10Code, [...(checklistByCode.get(item.icd10Code) ?? []), item]);
  }

  for (const cond of bundle.conditions) {
    const id = `Condition/${cond.id}`;
    const checks = checklistByCode.get(cond.icd10Code) ?? [];
    const status = worstStatus(checks.map((c) => c.satisfied));
    addNode({
      id,
      layer: 2,
      kind: "condition",
      caption: `Condition · ${cond.role === "primary" ? "principal" : "secondary"}`,
      label: cond.icd10Code,
      detail: cond.display,
      status,
    });
    addEdge(encounterId, id, status);
  }

  const observationStatus = new Map<string, boolean[]>();
  for (const item of report.evidenceChecklist) {
    observationStatus.set(item.fhirResourceRef, [
      ...(observationStatus.get(item.fhirResourceRef) ?? []),
      item.satisfied,
    ]);
  }

  for (const obs of bundle.observations) {
    const id = `Observation/${obs.id}`;
    addNode({
      id,
      layer: 3,
      kind: "observation",
      caption: "Observation",
      label: obs.display,
      detail: `${obs.valueNumber} ${obs.unit}`,
      status: worstStatus(observationStatus.get(id) ?? []),
    });
  }

  for (const proc of bundle.procedures) {
    const id = `Procedure/${proc.id}`;
    addNode({
      id,
      layer: 3,
      kind: "procedure",
      caption: "Procedure",
      label: proc.display,
      detail: proc.volumeMl ? `${proc.code} · ${proc.volumeMl} mL` : proc.code,
      status: worstStatus(observationStatus.get(id) ?? []),
    });
  }

  for (const item of report.evidenceChecklist) {
    if (nodes.has(item.fhirResourceRef)) continue;
    const [resourceType = "Resource", rest = item.fhirResourceRef] = item.fhirResourceRef.split("/");
    addNode({
      id: item.fhirResourceRef,
      layer: 3,
      kind: resourceType === "Procedure" ? "procedure" : "observation",
      caption: `${resourceType} · missing`,
      label: rest.replace(" (missing)", ""),
      detail: "Not in the FHIR bundle",
      status: "missing",
    });
  }

  for (const cond of bundle.conditions) {
    for (const item of checklistByCode.get(cond.icd10Code) ?? []) {
      const target = nodes.get(item.fhirResourceRef);
      const status: EvidenceStatus = item.satisfied ? "met" : target?.status === "missing" ? "missing" : "unmet";
      addEdge(`Condition/${cond.id}`, item.fhirResourceRef, status);
    }
  }

  const flaggedRx = new Set(
    report.durAlerts.flatMap((alert) => alert.fhirRef.split(",").map((ref) => ref.trim()))
  );
  for (const rx of bundle.medicationRequests) {
    const id = `MedicationRequest/${rx.id}`;
    const flagged = flaggedRx.has(id);
    addNode({
      id,
      layer: 3,
      kind: "medication",
      caption: "MedicationRequest",
      label: rx.display,
      detail: `${rx.doseMg} mg × ${rx.dailyFrequency}/day · ${rx.daysSupply} days`,
      status: flagged ? "conflict" : "neutral",
    });
    addEdge(encounterId, id, flagged ? "conflict" : "neutral");
  }

  addNode({
    id: `Composition/${bundle.composition.id}`,
    layer: 3,
    kind: "composition",
    caption: "Composition",
    label: bundle.composition.title,
    detail: bundle.composition.id,
    status: "neutral",
  });

  // Evidence not tied to a coded diagnosis still belongs to the encounter (Observation.encounter).
  const linkedTargets = new Set(Array.from(edges.values(), (e) => e.target));
  for (const node of nodes.values()) {
    if (node.layer === 3 && !linkedTargets.has(node.id)) {
      addEdge(encounterId, node.id, node.status);
    }
  }

  // DUR findings that cite a paid claim connect that claim's dispense to the new prescription.
  for (const finding of report.findings) {
    const priors = finding.fhirReferences.filter((ref) => ref.startsWith("PriorClaim/"));
    const meds = finding.fhirReferences.filter((ref) => ref.startsWith("MedicationRequest/"));
    for (const prior of priors) {
      for (const med of meds) {
        if (nodes.has(prior) && nodes.has(med)) addEdge(prior, med, "conflict");
      }
    }
  }

  return {
    nodes: Array.from(nodes.values()),
    edges: Array.from(edges.values()),
    tokenId,
    encounterId,
    claimNodeId,
  };
}

/**
 * Nodes and edges behind one finding: the FHIR resources it cites, plus the token and the current
 * encounter that anchor them, plus the billed DRG when a coded diagnosis is in question.
 */
export function evidencePathFor(
  graph: EvidenceGraph,
  fhirReferences: readonly string[]
): EvidencePath {
  const known = new Set(graph.nodes.map((n) => n.id));
  const cited = fhirReferences.filter((ref) => known.has(ref));
  if (cited.length === 0) {
    return { nodeIds: new Set(), edgeIds: new Set() };
  }

  const nodeIds = new Set(cited);
  nodeIds.add(graph.tokenId);
  if (cited.some((ref) => !ref.startsWith("PriorClaim/"))) nodeIds.add(graph.encounterId);
  if (cited.some((ref) => ref.startsWith("Condition/"))) nodeIds.add(graph.claimNodeId);

  const edgeIds = new Set(
    graph.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target)).map((e) => e.id)
  );
  return { nodeIds, edgeIds };
}
