import { z } from "zod";
import { auditLogToCsv } from "@/lib/api/audit-csv";
import {
  AuditDecisionLogEntrySchema,
  VerdictStatusSchema,
  type AuditDecisionLogEntry,
} from "@/lib/api/schemas";
import { SESSION_PROFILES } from "@/lib/api/session-profiles";
import { computeQueueMetrics, routingVerdict, VERDICT_LABELS } from "@/lib/data/queue-metrics";
import { DataError, type QueueItem, type SandboxAdapter } from "@/lib/data/types";
import { API_ROLE_FOR_OPERATOR, isOperatorRole, type OperatorRole } from "@/lib/demo/operators";
import {
  GOLDEN_CLAIM_BUNDLES,
  HISTORICAL_CLAIM_LEDGER,
  SEED_AUTO_ROUTE_NOTES,
  SEED_SNAPSHOT_ISO,
} from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { draftClarificationTemplate } from "@/lib/engine/clinical-clarification";
import { geminiNotCalled } from "@/lib/engine/gemini-client";
import { ClaimBundleSchema, type ClaimBundle } from "@/lib/fhir/schemas";

const STATE_KEY = "claimsmart_sandbox_v3";
const ROLE_KEY = "claimsmart_operator_role";
const MOCK_GEMINI_REASON = "Mock mode runs offline; Gemini needs api mode";

/** Key-value store behind the mock adapter. `subscribe` fires when another tab writes. */
interface MockStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  subscribe(onExternalWrite: () => void): () => void;
}

const MockStateSchema = z.object({
  bundles: z.array(ClaimBundleSchema).min(1),
  verdicts: z.record(z.object({ verdict: VerdictStatusSchema, note: z.string().nullable() })),
  /** Newest first, like `GET /api/v1/audit-logs`. */
  log: z.array(AuditDecisionLogEntrySchema),
  nextLogId: z.number().int().positive(),
});
type MockState = z.infer<typeof MockStateSchema>;

/** Same Golden Seed the server writes on first open and on `POST /api/v1/demo/reset`. */
function seedState(): MockState {
  const verdicts: MockState["verdicts"] = {};
  const log: AuditDecisionLogEntry[] = [];
  for (const bundle of GOLDEN_CLAIM_BUNDLES) {
    const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
    const fastTrack = report.tier.code === "FAST_TRACK";
    verdicts[bundle.claim.claimId] = {
      verdict: routingVerdict(report),
      note: fastTrack ? "Auto-approved on fast-track." : null,
    };
    if (!fastTrack) continue;
    const autoRoute = SEED_AUTO_ROUTE_NOTES[bundle.claim.claimId] ?? {
      note: `Auto-approved at risk ${report.totalScore}.`,
      timestampIso: SEED_SNAPSHOT_ISO,
    };
    log.unshift({
      id: log.length + 1,
      claimId: bundle.claim.claimId,
      action: "AUTO_ROUTED",
      actorRole: "system",
      actorName: "Rules engine",
      verdict: "APPROVED_FAST_TRACK",
      note: autoRoute.note,
      riskScore: report.totalScore,
      tariffUsd: bundle.claim.claimedTariffUsd,
      timestampIso: autoRoute.timestampIso,
    });
  }
  return {
    bundles: GOLDEN_CLAIM_BUNDLES.map((b) => structuredClone(b)),
    verdicts,
    log,
    nextLogId: log.length + 1,
  };
}

function parseState(raw: string | null): MockState | null {
  if (!raw) return null;
  try {
    const parsed = MockStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** In-process storage shared by every adapter created from it: one instance per simulated browser. */
export function createMemoryStorage(): MockStorage {
  const values = new Map<string, string>();
  const listeners = new Set<() => void>();
  return {
    read: (key) => values.get(key) ?? null,
    write(key, value) {
      values.set(key, value);
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** `localStorage` with the cross-tab `storage` event; falls back to memory when storage is blocked. */
function createBrowserStorage(): MockStorage {
  try {
    const store = window.localStorage;
    store.getItem(STATE_KEY);
    return {
      read: (key) => store.getItem(key),
      write(key, value) {
        try {
          store.setItem(key, value);
        } catch {
          // Quota exceeded: the write still applies to the in-memory snapshot of this tab.
        }
      },
      subscribe(listener) {
        const onStorage = (event: StorageEvent) => {
          if (event.key === STATE_KEY || event.key === ROLE_KEY || event.key === null) listener();
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
      },
    };
  } catch {
    return createMemoryStorage();
  }
}

/**
 * Offline adapter: runs the deterministic engine in the browser, persists to localStorage,
 * and applies the same role guard and messages as `/api/v1`, so both modes behave alike.
 */
export function createMockAdapter(storage: MockStorage = createBrowserStorage()): SandboxAdapter {
  let cached: MockState | null = null;

  const readState = (): MockState => {
    cached = parseState(storage.read(STATE_KEY)) ?? cached ?? seedState();
    return cached;
  };
  const writeState = (next: MockState) => {
    cached = next;
    storage.write(STATE_KEY, JSON.stringify(next));
  };
  const readRole = (): OperatorRole => {
    const raw = storage.read(ROLE_KEY);
    return isOperatorRole(raw) ? raw : "HC";
  };
  const requireRole = (role: OperatorRole, message: string) => {
    if (readRole() !== role) throw new DataError("FORBIDDEN", message, 403);
    return SESSION_PROFILES[API_ROLE_FOR_OPERATOR[role]];
  };
  const appendLog = (
    state: MockState,
    entry: Omit<AuditDecisionLogEntry, "id" | "timestampIso">
  ): Pick<MockState, "log" | "nextLogId"> => ({
    log: [{ ...entry, id: state.nextLogId, timestampIso: new Date().toISOString() }, ...state.log],
    nextLogId: state.nextLogId + 1,
  });
  const findBundle = (state: MockState, claimId: string): ClaimBundle => {
    const bundle = state.bundles.find((b) => b.claim.claimId === claimId);
    if (!bundle) throw new DataError("NOT_FOUND", `Claim ${claimId} was not found.`, 404);
    return bundle;
  };

  return {
    mode: "mock",

    async loadSnapshot() {
      const state = readState();
      const items = state.bundles.map((bundle): QueueItem => {
        const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
        const saved = state.verdicts[bundle.claim.claimId];
        return {
          bundle,
          report,
          verdict: saved?.verdict ?? routingVerdict(report),
          verdictNote: saved?.note ?? null,
        };
      });
      return { items, metrics: computeQueueMetrics(items), decisionLog: state.log };
    },

    async loadRole() {
      return readRole();
    },

    async setRole(role) {
      storage.write(ROLE_KEY, role);
      return role;
    },

    async previewClaim(bundle) {
      return {
        report: auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER),
        geminiModelUsed: null,
        fallbackReason: null,
        gemini: geminiNotCalled("not_configured", MOCK_GEMINI_REASON),
      };
    },

    async loadGeminiStatus() {
      return { configured: false, models: [] };
    },

    async draftClarification(bundle, audience) {
      return {
        draft: draftClarificationTemplate(bundle, auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER), audience),
        gemini: geminiNotCalled("not_configured", MOCK_GEMINI_REASON),
      };
    },

    async submitClaim(bundle, coderNote) {
      const session = requireRole(
        "HC",
        "Only a hospital coder or sandbox administrator can submit claim bundles."
      );
      const state = readState();
      const claimId = bundle.claim.claimId;
      findBundle(state, claimId);
      const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
      const verdict = routingVerdict(report);
      const note =
        coderNote.trim() ||
        `Submitted at risk ${report.totalScore}: ${report.tier.shortLabel.toLowerCase()}.`;
      writeState({
        bundles: state.bundles.map((b) => (b.claim.claimId === claimId ? bundle : b)),
        verdicts: { ...state.verdicts, [claimId]: { verdict, note } },
        ...appendLog(state, {
          claimId,
          action: "SUBMITTED",
          actorRole: session.role,
          actorName: session.actorName,
          verdict,
          note,
          riskScore: report.totalScore,
          tariffUsd: bundle.claim.claimedTariffUsd,
        }),
      });
      return { verdict, report };
    },

    async recordVerdict(claimId, verdict, note) {
      const session = requireRole(
        "PA",
        "Only a payer verifier or sandbox administrator can record a Tier 2 verdict."
      );
      const state = readState();
      const current = findBundle(state, claimId);
      const riskScore = auditClaimBundle(current, HISTORICAL_CLAIM_LEDGER).totalScore;
      const bundle: ClaimBundle =
        verdict === "ADJUSTED_TO_BASE_DRG"
          ? {
              ...current,
              claim: {
                ...current.claim,
                drgCode: current.claim.baseDrgCode,
                claimedTariffUsd: current.claim.baseTariffUsd,
              },
            }
          : current;
      const finalNote = note.trim() || `${VERDICT_LABELS[verdict]}.`;
      writeState({
        bundles: state.bundles.map((b) => (b.claim.claimId === claimId ? bundle : b)),
        verdicts: { ...state.verdicts, [claimId]: { verdict, note: finalNote } },
        ...appendLog(state, {
          claimId,
          action: "ADJUDICATED",
          actorRole: session.role,
          actorName: session.actorName,
          verdict,
          note: finalNote,
          riskScore,
          tariffUsd: bundle.claim.claimedTariffUsd,
        }),
      });
    },

    async resetSandbox() {
      writeState(seedState());
    },

    async exportAuditCsv() {
      requireRole("PA", "Only a payer verifier or sandbox administrator can export the audit trail.");
      const csv = auditLogToCsv([...readState().log].reverse());
      return {
        filename: `claimsmart-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
        blob: new Blob([csv], { type: "text/csv;charset=utf-8" }),
      };
    },

    subscribe(onChange, onStatus) {
      onStatus("local");
      return storage.subscribe(() => {
        cached = null;
        onChange();
      });
    },
  };
}
