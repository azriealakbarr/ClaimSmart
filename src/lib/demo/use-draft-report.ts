"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { errorMessage, type QueueItem } from "@/lib/data/types";
import { HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { useSandbox } from "@/lib/demo/store";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

const PREVIEW_DEBOUNCE_MS = 150;

interface DraftReport {
  report: ExplainableAuditReport | null;
  /** `api` mode: the draft changed and the server re-score has not returned yet. */
  pending: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Risk report for the coder's unsaved draft. `mock` scores in the browser; `api` asks the
 * stateless `POST /api/v1/claims/preview` and reuses the stored report while the draft is unchanged.
 */
export function useDraftReport(draft: ClaimBundle | null, stored: QueueItem | null): DraftReport {
  const { mode, previewClaim } = useSandbox();
  const [remote, setRemote] = useState<{ key: string; report: ExplainableAuditReport } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const draftKey = useMemo(() => (draft ? JSON.stringify(draft) : null), [draft]);
  const storedKey = useMemo(() => (stored ? JSON.stringify(stored.bundle) : null), [stored]);
  const local = useMemo(
    () => (mode === "mock" && draft ? auditClaimBundle(draft, HISTORICAL_CLAIM_LEDGER) : null),
    [mode, draft]
  );
  const needsRemote = mode === "api" && draft !== null && draftKey !== storedKey;

  useEffect(() => {
    if (!needsRemote || !draft || !draftKey) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      previewClaim(draft, false, controller.signal)
        .then(({ report }) => {
          setRemote({ key: draftKey, report });
          setFailure(null);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setFailure({ key: draftKey, message: errorMessage(error) });
        });
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [needsRemote, draft, draftKey, previewClaim, attempt]);

  const retry = useCallback(() => {
    setFailure(null);
    setAttempt((n) => n + 1);
  }, []);

  if (mode === "mock") return { report: local, pending: false, error: null, retry };
  if (!needsRemote) return { report: stored?.report ?? null, pending: false, error: null, retry };

  const fresh = remote !== null && remote.key === draftKey;
  const failed = failure !== null && failure.key === draftKey;
  const sameClaim = remote !== null && remote.report.claimId === draft?.claim.claimId;
  return {
    report: fresh || sameClaim ? (remote?.report ?? null) : (stored?.report ?? null),
    pending: !fresh && !failed,
    error: failed ? failure.message : null,
    retry,
  };
}
