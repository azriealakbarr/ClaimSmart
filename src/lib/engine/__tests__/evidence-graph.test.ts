import { describe, expect, it } from "vitest";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { buildEvidenceGraph, evidencePathFor } from "@/lib/engine/evidence-graph";

function graphFor(claimId: string) {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
  return { report, graph: buildEvidenceGraph(bundle, report) };
}

function finding(report: ReturnType<typeof graphFor>["report"], id: string) {
  const found = report.findings.find((f) => f.id === id);
  if (!found) throw new Error(`Missing finding ${id}`);
  return found;
}

describe("FHIR & cross-claim evidence graph", () => {
  it("links token, both facility encounters, coded diagnoses, and FHIR evidence for every golden claim", () => {
    for (const bundle of GOLDEN_CLAIM_BUNDLES) {
      const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
      const graph = buildEvidenceGraph(bundle, report);
      const ids = new Set(graph.nodes.map((n) => n.id));

      expect(graph.nodes.filter((n) => n.layer === 0)).toHaveLength(1);
      expect(graph.nodes.filter((n) => n.layer === 1)).toHaveLength(report.crossClaimTimeline.length);
      for (const edge of graph.edges) {
        expect(ids.has(edge.source)).toBe(true);
        expect(ids.has(edge.target)).toBe(true);
      }
      // Every evidence node is reachable from the encounter layer or a coded diagnosis.
      const targets = new Set(graph.edges.map((e) => e.target));
      for (const node of graph.nodes.filter((n) => n.layer > 0)) {
        expect(targets.has(node.id)).toBe(true);
      }
      // Every FHIR reference an engine cites resolves to a node.
      for (const f of report.findings) {
        expect(f.fhirReferences.every((ref) => ids.has(ref))).toBe(true);
      }
    }
  });

  it("flags the Metro General vs Harbor Regional inpatient overlap on CLM-2026-0109", () => {
    const { report, graph } = graphFor("CLM-2026-0109");
    const prior = graph.nodes.find((n) => n.id === "PriorClaim/CLM-2026-0088");
    const current = graph.nodes.find((n) => n.id === graph.encounterId);

    expect(current?.label).toBe("Metro General Hospital");
    expect(current?.status).toBe("conflict");
    expect(prior?.label).toBe("Harbor Regional Clinic");
    expect(prior?.status).toBe("conflict");

    const path = evidencePathFor(graph, finding(report, "OVERLAP-CLM-2026-0088").fhirReferences);
    expect([...path.nodeIds].sort()).toEqual(
      [graph.tokenId, graph.encounterId, "PriorClaim/CLM-2026-0088"].sort()
    );
    expect([...path.edgeIds].sort()).toEqual(
      [`${graph.tokenId}->${graph.encounterId}`, `${graph.tokenId}->PriorClaim/CLM-2026-0088`].sort()
    );
  });

  it("connects the duplicate atorvastatin MedicationRequest to the paid Harbor dispense", () => {
    const { report, graph } = graphFor("CLM-2026-0109");
    const path = evidencePathFor(graph, finding(report, "DUR-DUP-rx-0109-1").fhirReferences);

    expect(path.edgeIds.has("PriorClaim/CLM-2026-0088->MedicationRequest/rx-0109-1")).toBe(true);
    expect(path.nodeIds.has("MedicationRequest/rx-0109-2")).toBe(false);
  });

  it("traces the R57.1 upcoding finding to unmet vitals and the missing bolus procedure only", () => {
    const { report, graph } = graphFor("CLM-2026-0104");
    const path = evidencePathFor(graph, finding(report, "UPCODE-R57.1").fhirReferences);

    expect(path.nodeIds.has("Condition/cond-0104-2")).toBe(true);
    expect(path.nodeIds.has(graph.claimNodeId)).toBe(true);
    expect(path.nodeIds.has("Procedure/PROC-IV-BOLUS (missing)")).toBe(true);
    expect(path.nodeIds.has("Condition/cond-0104-1")).toBe(false);
    expect(path.nodeIds.has("Observation/obs-bp-d-0104")).toBe(false);
    expect(path.edgeIds.has("Condition/cond-0104-2->Observation/obs-bp-s-0104")).toBe(true);

    const missing = graph.nodes.find((n) => n.id === "Procedure/PROC-IV-BOLUS (missing)");
    expect(missing?.status).toBe("missing");
    expect(graph.nodes.find((n) => n.id === "Condition/cond-0104-2")?.status).toBe("unmet");
  });

  it("returns an empty path when a finding cites nothing in the graph", () => {
    const { graph } = graphFor("CLM-2026-0121");
    const path = evidencePathFor(graph, ["Observation/not-in-bundle"]);
    expect(path.nodeIds.size).toBe(0);
    expect(path.edgeIds.size).toBe(0);
  });
});
