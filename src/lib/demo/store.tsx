"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

export type AuditVerdictStatus =
  | "PENDING_REVIEW"
  | "APPROVED_FAST_TRACK"
  | "APPROVED_BY_AUDITOR"
  | "ADJUSTED_TO_BASE_DRG"
  | "ADDENDUM_REQUESTED";

interface AuditDecisionLogEntry {
  id: string;
  claimId: string;
  actorRole: "HC" | "PA";
  actorLabel: string;
  verdict: AuditVerdictStatus;
  note: string;
  timestampIso: string;
}

interface AuditedQueueItem {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
  verdict: AuditVerdictStatus;
  verdictNote?: string;
}

interface SandboxContextValue {
  isHydrated: boolean;
  items: AuditedQueueItem[];
  decisionLog: AuditDecisionLogEntry[];
  updateClaimBundle: (updatedBundle: ClaimBundle, actorNote?: string) => void;
  recordAuditorVerdict: (claimId: string, verdict: AuditVerdictStatus, note: string) => void;
  resetSandbox: () => void;
}

const STORAGE_KEY = "claimsmart_genhacks_sandbox_v1";

function buildInitialQueue(): {
  bundles: ClaimBundle[];
  verdicts: Record<string, { verdict: AuditVerdictStatus; note?: string }>;
  decisionLog: AuditDecisionLogEntry[];
} {
  const bundles = GOLDEN_CLAIM_BUNDLES.map((b) => structuredClone(b));
  const verdicts: Record<string, { verdict: AuditVerdictStatus; note?: string }> = {
    "CLM-2026-0121": {
      verdict: "APPROVED_FAST_TRACK",
      note: "Auto-routed via Straight-Through Fast-Track (Risk Score < 20).",
    },
    "CLM-2026-0124": {
      verdict: "APPROVED_FAST_TRACK",
      note: "Auto-routed via Straight-Through Fast-Track (Risk Score < 20).",
    },
  };

  const decisionLog: AuditDecisionLogEntry[] = [
    {
      id: "LOG-INIT-1",
      claimId: "CLM-2026-0121",
      actorRole: "PA",
      actorLabel: "Gatekeeper Engine",
      verdict: "APPROVED_FAST_TRACK",
      note: "Substantiated J18.9 pneumonia with fever, WBC 14.8, and chest radiograph.",
      timestampIso: "2026-12-24T08:15:00Z",
    },
    {
      id: "LOG-INIT-2",
      claimId: "CLM-2026-0124",
      actorRole: "PA",
      actorLabel: "Gatekeeper Engine",
      verdict: "APPROVED_FAST_TRACK",
      note: "Routine E11.9 diabetes visit within 30-day metformin formulary ceiling.",
      timestampIso: "2026-12-24T08:16:00Z",
    },
  ];

  return { bundles, verdicts, decisionLog };
}

const SandboxContext = createContext<SandboxContextValue | null>(null);

export function SandboxProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(buildInitialQueue);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ReturnType<typeof buildInitialQueue>;
        if (Array.isArray(parsed.bundles) && parsed.bundles.length > 0) {
          setState(parsed);
        }
      }
    } catch {
      // Ignore corrupt localStorage and retain clean Golden Seed
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state, isHydrated]);

  const updateClaimBundle = useCallback((updatedBundle: ClaimBundle, actorNote?: string) => {
    const newReport = auditClaimBundle(updatedBundle, HISTORICAL_CLAIM_LEDGER);
    const nextVerdict: AuditVerdictStatus =
      newReport.tier.code === "FAST_TRACK" ? "APPROVED_FAST_TRACK" : "PENDING_REVIEW";

    setState((prev) => {
      const exists = prev.bundles.some((b) => b.claim.claimId === updatedBundle.claim.claimId);
      const nextBundles = exists
        ? prev.bundles.map((b) =>
            b.claim.claimId === updatedBundle.claim.claimId ? updatedBundle : b
          )
        : [updatedBundle, ...prev.bundles];

      const logEntry: AuditDecisionLogEntry = {
        id: `LOG-${Date.now()}`,
        claimId: updatedBundle.claim.claimId,
        actorRole: "HC",
        actorLabel: "Hospital Coder (Tier 1)",
        verdict: nextVerdict,
        note:
          actorNote ??
          (nextVerdict === "APPROVED_FAST_TRACK"
            ? `Updated FHIR claim bundle; passed pre-audit at score ${newReport.totalScore}/100.`
            : `Submitted claim bundle with unresolved warning(s) at score ${newReport.totalScore}/100.`),
        timestampIso: new Date().toISOString(),
      };

      return {
        bundles: nextBundles,
        verdicts: {
          ...prev.verdicts,
          [updatedBundle.claim.claimId]: {
            verdict: nextVerdict,
            note: logEntry.note,
          },
        },
        decisionLog: [logEntry, ...prev.decisionLog],
      };
    });
  }, []);

  const recordAuditorVerdict = useCallback(
    (claimId: string, verdict: AuditVerdictStatus, note: string) => {
      setState((prev) => {
        const nextBundles = prev.bundles.map((b) => {
          if (b.claim.claimId !== claimId) return b;
          if (verdict === "ADJUSTED_TO_BASE_DRG") {
            return {
              ...b,
              claim: {
                ...b.claim,
                drgCode: b.claim.baseDrgCode,
                claimedTariffUsd: b.claim.baseTariffUsd,
              },
            };
          }
          return b;
        });

        const logEntry: AuditDecisionLogEntry = {
          id: `LOG-${Date.now()}`,
          claimId,
          actorRole: "PA",
          actorLabel: "Payer Verifier (Tier 2)",
          verdict,
          note: note.trim() || `Adjudicated as ${verdict}.`,
          timestampIso: new Date().toISOString(),
        };

        return {
          bundles: nextBundles,
          verdicts: {
            ...prev.verdicts,
            [claimId]: { verdict, note: logEntry.note },
          },
          decisionLog: [logEntry, ...prev.decisionLog],
        };
      });
    },
    []
  );

  const resetSandbox = useCallback(() => {
    const fresh = buildInitialQueue();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const items: AuditedQueueItem[] = useMemo(() => {
    return state.bundles.map((bundle) => {
      const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
      const saved = state.verdicts[bundle.claim.claimId];
      const defaultVerdict: AuditVerdictStatus =
        report.tier.code === "FAST_TRACK" ? "APPROVED_FAST_TRACK" : "PENDING_REVIEW";
      return {
        bundle,
        report,
        verdict: saved?.verdict ?? defaultVerdict,
        verdictNote: saved?.note,
      };
    });
  }, [state.bundles, state.verdicts]);

  const value = useMemo<SandboxContextValue>(
    () => ({
      isHydrated,
      items,
      decisionLog: state.decisionLog,
      updateClaimBundle,
      recordAuditorVerdict,
      resetSandbox,
    }),
    [isHydrated, items, state.decisionLog, updateClaimBundle, recordAuditorVerdict, resetSandbox]
  );

  return <SandboxContext.Provider value={value}>{children}</SandboxContext.Provider>;
}

export function useSandbox(): SandboxContextValue {
  const ctx = useContext(SandboxContext);
  if (!ctx) {
    throw new Error("useSandbox must be used inside SandboxProvider");
  }
  return ctx;
}
