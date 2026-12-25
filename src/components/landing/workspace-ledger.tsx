import Link from "next/link";
import React from "react";
import { ArrowRight } from "lucide-react";
import { auditedGolden } from "@/components/landing/golden-audits";
import { RiskTierBadge } from "@/components/ui/risk-badge";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import type { WorkspaceHref } from "@/lib/nav";

const usd = (value: number) => `$${value.toLocaleString("en-US")}`;

interface WorkspacePreview {
  href: WorkspaceHref;
  code: string;
  title: string;
  test: string;
  preview: React.ReactNode;
}

/** Preview badges are the engine's own output on the golden fixtures each workspace opens with. */
function buildPreviews(): WorkspacePreview[] {
  const coder = auditedGolden("CLM-2026-0104");
  const auditor = auditedGolden("CLM-2026-0109");
  const pended = GOLDEN_CLAIM_BUNDLES.map((b) => auditedGolden(b.claim.claimId)).filter(
    (claim) => claim?.report.tier.code === "TIER_2_AUDITOR_FLAG"
  ).length;
  const inspector = auditedGolden(GOLDEN_CLAIM_BUNDLES[0]?.claim.claimId ?? "");

  return [
    {
      href: "/coder",
      code: "01",
      title: "Hospital coder pre-audit",
      test: "Open CLM-2026-0104, inspect the clinical substantiation checklist, align to DRG-392, and submit.",
      preview: coder ? (
        <>
          <span className="ws-chip">{coder.report.claimId}</span>
          <RiskTierBadge tier={coder.report.tier} score={coder.report.totalScore} />
          <span className="ws-chip" data-tone="crit">
            +{usd(coder.report.tariffVarianceUsd)} variance
          </span>
        </>
      ) : null,
    },
    {
      href: "/auditor",
      code: "02",
      title: "Payer auditor queue",
      test: "Filter pended claims by workflow status or risk tier, trace findings in the evidence graph, and record a decision.",
      preview: auditor ? (
        <>
          <span className="ws-chip">{pended} pended of {GOLDEN_CLAIM_BUNDLES.length}</span>
          <span className="ws-chip">{auditor.report.claimId}</span>
          <RiskTierBadge tier={auditor.report.tier} score={auditor.report.totalScore} />
        </>
      ) : null,
    },
    {
      href: "/fhir-inspector",
      code: "03",
      title: "FHIR R4 and privacy inspector",
      test: "Validate a bundle against the R4 Zod schema, review triggered rules, and inspect salted SHA-256 pseudonymization.",
      preview: inspector ? (
        <>
          <span className="ws-chip" data-tone="fast">
            Schema valid · {inspector.report.rulesEvaluatedCount} rules
          </span>
          <span className="ws-chip" data-tone="accent">
            {inspector.report.patientPseudonymToken}
          </span>
        </>
      ) : null,
    },
  ];
}

const PREVIEWS = buildPreviews();

/** Architectural index of the three workspaces with live badge previews from the golden scenarios. */
export function WorkspaceLedger() {
  return (
    <ul className="ws-ledger mt-10">
      {PREVIEWS.map((workspace) => (
        <SpotlightCard as="li" key={workspace.href} className="ws-ledger-row" style={{ "--i": Number(workspace.code) - 1 }}>
          <Link href={workspace.href} className="ws-ledger-link">
            <span className="ws-ledger-code font-mono-code tabular-nums">{workspace.code}</span>
            <span className="ws-ledger-main">
              <span className="ws-ledger-title">{workspace.title}</span>
              <span className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
                {workspace.href}
              </span>
            </span>
            <span className="ws-ledger-test">{workspace.test}</span>
            <span className="ws-ledger-cta">
              <span>Open</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
          <div className="ws-ledger-preview" aria-label={`${workspace.title} preview, Simulated FHIR Sandbox`} role="group">
            {workspace.preview}
          </div>
        </SpotlightCard>
      ))}
    </ul>
  );
}
