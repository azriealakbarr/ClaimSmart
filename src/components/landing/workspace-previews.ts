import { auditedGolden, usd } from "@/components/landing/golden-audits";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import type { WorkspaceHref } from "@/lib/nav";

interface WorkspaceMetric {
  label: string;
  tone?: "crit" | "fast" | "accent";
}

interface WorkspacePreview {
  href: WorkspaceHref;
  code: string;
  title: string;
  test: string;
  metrics: WorkspaceMetric[];
}

/** Every metric is the engine's own output on the golden fixture each workspace opens with. */
function buildPreviews(): WorkspacePreview[] {
  const coder = auditedGolden("CLM-2026-0104");
  const auditor = auditedGolden("CLM-2026-0109");
  const inspector = auditedGolden(GOLDEN_CLAIM_BUNDLES[0]?.claim.claimId ?? "");
  const pended = GOLDEN_CLAIM_BUNDLES.map((b) => auditedGolden(b.claim.claimId)).filter(
    (claim) => claim?.report.tier.code === "TIER_2_AUDITOR_FLAG"
  ).length;

  return [
    {
      href: "/coder",
      code: "01",
      title: "Hospital coder pre-audit",
      test: "Open CLM-2026-0104, read the clinical substantiation checklist, align to the supported DRG, and submit.",
      metrics: coder
        ? [
            { label: coder.report.claimId },
            { label: `${coder.report.tier.shortLabel} ${coder.report.totalScore}/100`, tone: "crit" },
            { label: `+${usd(coder.report.tariffVarianceUsd)} variance`, tone: "crit" },
          ]
        : [],
    },
    {
      href: "/auditor",
      code: "02",
      title: "Payer auditor queue",
      test: "Filter pended claims by workflow status or risk tier, trace findings in the evidence graph, and record a decision.",
      metrics: auditor
        ? [
            { label: `${pended} pended of ${GOLDEN_CLAIM_BUNDLES.length}` },
            { label: auditor.report.claimId },
            { label: `${auditor.report.tier.shortLabel} ${auditor.report.totalScore}/100`, tone: "crit" },
          ]
        : [],
    },
    {
      href: "/fhir-inspector",
      code: "03",
      title: "FHIR R4 and privacy inspector",
      test: "Validate a bundle against the R4 Zod schema, review triggered rules, and inspect salted SHA-256 pseudonyms.",
      metrics: inspector
        ? [
            { label: `Schema valid · ${inspector.report.rulesEvaluatedCount} rules`, tone: "fast" },
            { label: inspector.report.patientPseudonymToken, tone: "accent" },
          ]
        : [],
    },
  ];
}

export const WORKSPACE_PREVIEWS = buildPreviews();
