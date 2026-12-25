import React from "react";
import { AlertTriangle, CheckCircle2, OctagonAlert } from "lucide-react";
import type { RiskTierMeta } from "@/lib/engine/risk-tiers";

export function RiskTierBadge({
  tier,
  score,
}: {
  tier: RiskTierMeta;
  score?: number;
}) {
  const styles =
    tier.tone === "fast"
      ? { bg: "var(--tier-fast-bg)", fg: "var(--tier-fast-fg)" }
      : tier.tone === "warn"
      ? { bg: "var(--tier-warn-bg)", fg: "var(--tier-warn-fg)" }
      : { bg: "var(--tier-crit-bg)", fg: "var(--tier-crit-fg)" };

  const Icon =
    tier.tone === "fast"
      ? CheckCircle2
      : tier.tone === "warn"
      ? AlertTriangle
      : OctagonAlert;

  return (
    <span
      className="tabular-nums inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold"
      style={{
        backgroundColor: styles.bg,
        color: styles.fg,
        borderRadius: "var(--radius-pill)",
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {tier.shortLabel}
        {score !== undefined ? ` · ${score}/100` : ""}
      </span>
    </span>
  );
}

/** Compact 0-100 bar next to the tier badge; the number is the accessible value. */
export function RiskMeter({ score, tone }: { score: number; tone: RiskTierMeta["tone"] }) {
  const value = Math.min(100, Math.max(0, Math.round(score)));
  return (
    <span className="risk-meter" data-tone={tone} title={`Risk index ${value} of 100`}>
      <span className="risk-meter-track" aria-hidden="true">
        <span className="risk-meter-fill" style={{ width: `${value === 0 ? 0 : Math.max(value, 3)}%` }} />
      </span>
      <span className="risk-meter-value font-mono-code tabular-nums">{value}</span>
      <span className="sr-only">of 100</span>
    </span>
  );
}

export function DossierStamp({
  satisfiedCount,
  totalCriteriaCount,
  tariffVarianceUsd,
  rulesEvaluatedCount,
}: {
  satisfiedCount: number;
  totalCriteriaCount: number;
  tariffVarianceUsd: number;
  rulesEvaluatedCount: number;
}) {
  return (
    <div className="dossier-stamp" data-variance={tariffVarianceUsd > 0}>
      <span>
        EVIDENCE {satisfiedCount}/{totalCriteriaCount}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        VARIANCE {tariffVarianceUsd > 0 ? `+$${tariffVarianceUsd.toLocaleString("en-US")}` : "$0"}
      </span>
      <span aria-hidden="true">·</span>
      <span>{rulesEvaluatedCount} RULES</span>
    </div>
  );
}

export function FhirRefTag({ reference }: { reference: string }) {
  return (
    <span
      className="font-mono-code inline-block border px-1.5 py-0.5 text-[11px]"
      style={{
        borderRadius: "var(--radius-xs)",
        backgroundColor: "var(--accent-soft)",
        color: "var(--accent-on-soft)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {reference}
    </span>
  );
}
