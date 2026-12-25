"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AuditDecisionLogEntry, GeminiDiagnostics, QueueMetrics } from "@/lib/api/schemas";
import { createSandboxAdapter } from "@/lib/data/adapter";
import {
  errorMessage,
  type AdjudicationVerdict,
  type ClarificationOutcome,
  type DataMode,
  type GeminiSetup,
  type PreviewOutcome,
  type QueueItem,
  type SandboxAdapter,
  type SandboxSnapshot,
  type SubmitOutcome,
  type SyncStatus,
} from "@/lib/data/types";
import type { OperatorRole } from "@/lib/demo/operators";
import type { ClarificationAudience } from "@/lib/engine/clinical-clarification";
import type { ClaimBundle } from "@/lib/fhir/schemas";

type LoadStatus = "loading" | "ready" | "error";

/** Shared Gemini state, so every view shows the same truthful status. */
interface GeminiState {
  /** `null` until `GET /api/v1/meta` answers. */
  setup: GeminiSetup | null;
  /** Most recent call that actually reached Gemini (`live` or `fallback`). */
  last: GeminiDiagnostics | null;
  /** A Gemini-backed request is in flight. */
  pending: boolean;
}

interface SandboxContextValue {
  mode: DataMode;
  /** `loading` until the first snapshot arrives, `error` if it never did. */
  status: LoadStatus;
  loadError: string | null;
  /** A later refresh or shell action failed; the last good snapshot stays on screen. */
  shellError: string | null;
  dismissShellError: () => void;
  syncStatus: SyncStatus;
  retry: () => void;
  items: QueueItem[];
  metrics: QueueMetrics | null;
  decisionLog: AuditDecisionLogEntry[];
  activeRole: OperatorRole;
  rolePending: boolean;
  /** Resolves `false` when the switch failed (the reason lands in `shellError`). */
  setActiveRole: (role: OperatorRole) => Promise<boolean>;
  resetPending: boolean;
  resetSandbox: () => Promise<boolean>;
  previewClaim: (
    bundle: ClaimBundle,
    useGeminiExtractor: boolean,
    signal?: AbortSignal
  ) => Promise<PreviewOutcome>;
  gemini: GeminiState;
  draftClarification: (
    bundle: ClaimBundle,
    audience: ClarificationAudience,
    useGemini: boolean
  ) => Promise<ClarificationOutcome>;
  /** Mutations reject with `DataError` (for example `FORBIDDEN`) for the calling view to show. */
  submitClaim: (bundle: ClaimBundle, coderNote: string) => Promise<SubmitOutcome>;
  recordAuditorVerdict: (claimId: string, verdict: AdjudicationVerdict, note: string) => Promise<void>;
  exportAuditCsv: () => Promise<string>;
}

/** Event bursts (stream open plus a write) collapse into one refetch. */
const SYNC_DEBOUNCE_MS = 120;

const SandboxContext = createContext<SandboxContextValue | null>(null);

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function SandboxProvider({ children }: { children: React.ReactNode }) {
  const [adapter] = useState<SandboxAdapter>(createSandboxAdapter);
  const [snapshot, setSnapshot] = useState<SandboxSnapshot | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shellError, setShellError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("connecting");
  const [activeRole, setActiveRoleState] = useState<OperatorRole>("HC");
  const [rolePending, setRolePending] = useState(true);
  const [resetPending, setResetPending] = useState(false);
  const [geminiSetup, setGeminiSetup] = useState<GeminiSetup | null>(null);
  const [geminiLast, setGeminiLast] = useState<GeminiDiagnostics | null>(null);
  const [geminiInFlight, setGeminiInFlight] = useState(0);
  const requestSeq = useRef(0);
  const hasSnapshot = useRef(false);

  /** Latest request wins, so a slow response never overwrites a newer snapshot. */
  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const next = await adapter.loadSnapshot();
      if (seq !== requestSeq.current) return;
      hasSnapshot.current = true;
      setSnapshot(next);
      setStatus("ready");
      setLoadError(null);
    } catch (error) {
      if (seq !== requestSeq.current) return;
      if (hasSnapshot.current) {
        setShellError(`Queue refresh failed: ${errorMessage(error)}`);
      } else {
        setStatus("error");
        setLoadError(errorMessage(error));
      }
    }
  }, [adapter]);

  const refreshRole = useCallback(async () => {
    try {
      setActiveRoleState(await adapter.loadRole());
    } catch (error) {
      setShellError(`Operator session unavailable: ${errorMessage(error)}`);
    } finally {
      setRolePending(false);
    }
  }, [adapter]);

  useEffect(() => {
    let cancelled = false;
    adapter
      .loadGeminiStatus()
      .then((setup) => {
        if (!cancelled) setGeminiSetup(setup);
      })
      .catch(() => {
        if (!cancelled) setGeminiSetup({ configured: false, models: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  /** Runs a request that may call Gemini and records what the call did. */
  const trackGemini = useCallback(
    async <T extends { gemini: GeminiDiagnostics }>(requested: boolean, work: () => Promise<T>): Promise<T> => {
      if (!requested) return work();
      setGeminiInFlight((n) => n + 1);
      try {
        const result = await work();
        if (result.gemini.status === "live" || result.gemini.status === "fallback") setGeminiLast(result.gemini);
        return result;
      } finally {
        setGeminiInFlight((n) => n - 1);
      }
    },
    []
  );

  useEffect(() => {
    void refresh();
    void refreshRole();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleSync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void refresh();
        void refreshRole();
      }, SYNC_DEBOUNCE_MS);
    };
    const unsubscribe = adapter.subscribe(scheduleSync, setSyncStatus);

    // The role lives in one cookie per browser, so another tab may have switched it.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshRole();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [adapter, refresh, refreshRole]);

  const retry = useCallback(() => {
    if (!hasSnapshot.current) {
      setStatus("loading");
      setLoadError(null);
    }
    setShellError(null);
    void refresh();
  }, [refresh]);

  const setActiveRole = useCallback(
    async (role: OperatorRole) => {
      setRolePending(true);
      try {
        setActiveRoleState(await adapter.setRole(role));
        setShellError(null);
        return true;
      } catch (error) {
        setShellError(`Role switch failed: ${errorMessage(error)}`);
        return false;
      } finally {
        setRolePending(false);
      }
    },
    [adapter]
  );

  const resetSandbox = useCallback(async () => {
    setResetPending(true);
    try {
      await adapter.resetSandbox();
      await refresh();
      setShellError(null);
      return true;
    } catch (error) {
      setShellError(`Seed reset failed: ${errorMessage(error)}`);
      return false;
    } finally {
      setResetPending(false);
    }
  }, [adapter, refresh]);

  const submitClaim = useCallback(
    async (bundle: ClaimBundle, coderNote: string) => {
      const outcome = await adapter.submitClaim(bundle, coderNote);
      await refresh();
      return outcome;
    },
    [adapter, refresh]
  );

  const recordAuditorVerdict = useCallback(
    async (claimId: string, verdict: AdjudicationVerdict, note: string) => {
      await adapter.recordVerdict(claimId, verdict, note);
      await refresh();
    },
    [adapter, refresh]
  );

  const exportAuditCsv = useCallback(async () => {
    const { blob, filename } = await adapter.exportAuditCsv();
    downloadBlob(blob, filename);
    return filename;
  }, [adapter]);

  const previewClaim = useCallback(
    (bundle: ClaimBundle, useGeminiExtractor: boolean, signal?: AbortSignal) =>
      trackGemini(useGeminiExtractor, () => adapter.previewClaim(bundle, useGeminiExtractor, signal)),
    [adapter, trackGemini]
  );

  const draftClarification = useCallback(
    (bundle: ClaimBundle, audience: ClarificationAudience, useGemini: boolean) =>
      trackGemini(useGemini, () => adapter.draftClarification(bundle, audience, useGemini)),
    [adapter, trackGemini]
  );

  const gemini = useMemo<GeminiState>(
    () => ({ setup: geminiSetup, last: geminiLast, pending: geminiInFlight > 0 }),
    [geminiSetup, geminiLast, geminiInFlight]
  );

  const dismissShellError = useCallback(() => setShellError(null), []);

  const value = useMemo<SandboxContextValue>(
    () => ({
      mode: adapter.mode,
      status,
      loadError,
      shellError,
      dismissShellError,
      syncStatus,
      retry,
      items: snapshot?.items ?? [],
      metrics: snapshot?.metrics ?? null,
      decisionLog: snapshot?.decisionLog ?? [],
      activeRole,
      rolePending,
      setActiveRole,
      resetPending,
      resetSandbox,
      previewClaim,
      gemini,
      draftClarification,
      submitClaim,
      recordAuditorVerdict,
      exportAuditCsv,
    }),
    [
      adapter.mode,
      status,
      loadError,
      shellError,
      dismissShellError,
      syncStatus,
      retry,
      snapshot,
      activeRole,
      rolePending,
      setActiveRole,
      resetPending,
      resetSandbox,
      previewClaim,
      gemini,
      draftClarification,
      submitClaim,
      recordAuditorVerdict,
      exportAuditCsv,
    ]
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
