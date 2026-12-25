import { afterEach, describe, expect, it } from "vitest";
import { GET as getAuditLogsCsv } from "@/app/api/v1/audit-logs.csv/route";
import { GET as getAuditLogs } from "@/app/api/v1/audit-logs/route";
import { GET as getClaim, PUT as putClaim } from "@/app/api/v1/claims/[claimId]/route";
import { POST as postVerdict } from "@/app/api/v1/claims/[claimId]/verdict/route";
import { POST as postPreview } from "@/app/api/v1/claims/preview/route";
import { GET as getClaims } from "@/app/api/v1/claims/route";
import { POST as postReset } from "@/app/api/v1/demo/reset/route";
import { GET as getEvents } from "@/app/api/v1/events/route";
import { POST as postRole } from "@/app/api/v1/session/role/route";
import { GET as getSession } from "@/app/api/v1/session/route";
import { createLiveAdapter, type EventSourceLike } from "@/lib/data/live-adapter";
import { createMemoryStorage, createMockAdapter } from "@/lib/data/mock-adapter";
import {
  DataError,
  type SandboxAdapter,
  type SandboxSnapshot,
  type SyncStatus,
} from "@/lib/data/types";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

const ORIGIN = "http://localhost:3000";

/** Golden scores pinned by the engine (docs/04-TODO.md T13 follow-up). */
const GOLDEN_SCORES: Record<string, number> = {
  "CLM-2026-0104": 84,
  "CLM-2026-0109": 92,
  "CLM-2026-0115": 63,
  "CLM-2026-0121": 0,
  "CLM-2026-0124": 0,
};

// ---------------------------------------------------------------------------
// In-process browser: routes `/api/v1/*` to the real handlers with one cookie jar
// ---------------------------------------------------------------------------

type RouteHandler = (
  request: Request,
  context: { params: Promise<{ claimId: string }> }
) => Response | Promise<Response>;

const ROUTES: { pattern: RegExp; methods: Record<string, RouteHandler> }[] = [
  { pattern: /^\/api\/v1\/claims\/preview$/, methods: { POST: postPreview } },
  { pattern: /^\/api\/v1\/claims\/([^/]+)\/verdict$/, methods: { POST: postVerdict } },
  { pattern: /^\/api\/v1\/claims\/([^/]+)$/, methods: { GET: getClaim, PUT: putClaim } },
  { pattern: /^\/api\/v1\/claims$/, methods: { GET: getClaims } },
  { pattern: /^\/api\/v1\/audit-logs\.csv$/, methods: { GET: getAuditLogsCsv } },
  { pattern: /^\/api\/v1\/audit-logs$/, methods: { GET: getAuditLogs } },
  { pattern: /^\/api\/v1\/session\/role$/, methods: { POST: postRole } },
  { pattern: /^\/api\/v1\/session$/, methods: { GET: getSession } },
  { pattern: /^\/api\/v1\/demo\/reset$/, methods: { POST: postReset } },
];

interface Browser {
  fetch: typeof fetch;
  createEventSource: (url: string) => EventSourceLike;
}

function createBrowser(): Browser {
  const cookies = new Map<string, string>();

  const withCookies = (headers: Headers) => {
    if (cookies.size > 0) {
      headers.set("Cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    }
    return headers;
  };

  const browserFetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input), ORIGIN);
    const method = init?.method ?? "GET";
    const route = ROUTES.find((r) => r.pattern.test(url.pathname));
    const handler = route?.methods[method];
    if (!route || !handler) return new Response("Not found", { status: 404 });
    const claimId = decodeURIComponent(route.pattern.exec(url.pathname)?.[1] ?? "");
    const request = new Request(url, {
      method,
      headers: withCookies(new Headers(init?.headers)),
      body: init?.body,
      signal: init?.signal,
    });
    const response = await handler(request, { params: Promise.resolve({ claimId }) });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const [name, ...value] = (pair ?? "").split("=");
      if (name) cookies.set(name.trim(), value.join("="));
    }
    return response;
  };

  /** Reads the real SSE route body and dispatches `open` plus one listener call per named event. */
  const createEventSource = (url: string): EventSourceLike => {
    const listeners = new Map<string, Set<(event: { data?: unknown }) => void>>();
    const controller = new AbortController();
    const emit = (type: string, data?: string) =>
      listeners.get(type)?.forEach((listener) => listener({ data }));

    void (async () => {
      const response = await getEvents(
        new Request(new URL(url, ORIGIN), { headers: withCookies(new Headers()), signal: controller.signal })
      );
      if (!response.body) return;
      emit("open");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const chunk = await reader.read().catch(() => ({ done: true, value: undefined }));
        if (chunk.done) return;
        buffer += decoder.decode(chunk.value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const lines = frame.split("\n");
          const type = lines.find((line) => line.startsWith("event: "))?.slice("event: ".length);
          const data = lines.find((line) => line.startsWith("data: "))?.slice("data: ".length);
          if (type) emit(type, data);
          boundary = buffer.indexOf("\n\n");
        }
      }
    })();

    return {
      addEventListener(type, listener) {
        const set = listeners.get(type) ?? new Set();
        set.add(listener);
        listeners.set(type, set);
      },
      close: () => controller.abort(),
    };
  };

  return { fetch: browserFetch, createEventSource };
}

// ---------------------------------------------------------------------------
// Tab: what `SandboxProvider` does with an adapter (subscribe, then refetch on change)
// ---------------------------------------------------------------------------

interface Tab {
  adapter: SandboxAdapter;
  snapshot: () => SandboxSnapshot;
  waitFor: (predicate: (snapshot: SandboxSnapshot) => boolean) => Promise<SandboxSnapshot>;
  waitForStatus: (status: SyncStatus) => Promise<void>;
  close: () => void;
}

const openTabs: Tab[] = [];

afterEach(() => {
  for (const tab of openTabs.splice(0)) tab.close();
});

async function poll(check: () => boolean, label: string, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function openTab(adapter: SandboxAdapter): Promise<Tab> {
  let current: SandboxSnapshot | null = null;
  let status: SyncStatus | null = null;
  const refresh = async () => {
    current = await adapter.loadSnapshot();
  };
  await refresh();
  const unsubscribe = adapter.subscribe(
    () => void refresh(),
    (next) => {
      status = next;
    }
  );
  const snapshot = () => {
    if (!current) throw new Error("Tab has no snapshot");
    return current;
  };
  const tab: Tab = {
    adapter,
    snapshot,
    async waitFor(predicate) {
      await poll(() => current !== null && predicate(current), "tab snapshot");
      return snapshot();
    },
    waitForStatus: (expected) => poll(() => status === expected, `sync status ${expected}`),
    close: unsubscribe,
  };
  openTabs.push(tab);
  return tab;
}

function item(snapshot: SandboxSnapshot, claimId: string) {
  const found = snapshot.items.find((i) => i.bundle.claim.claimId === claimId);
  if (!found) throw new Error(`${claimId} missing from snapshot`);
  return found;
}

function scores(snapshot: SandboxSnapshot): Record<string, number> {
  return Object.fromEntries(snapshot.items.map((i) => [i.bundle.claim.claimId, i.report.totalScore]));
}

async function expectForbidden(work: Promise<unknown>, message: string): Promise<void> {
  const error: unknown = await work.then(
    () => null,
    (reason: unknown) => reason
  );
  expect(error).toBeInstanceOf(DataError);
  if (!(error instanceof DataError)) return;
  expect(error.code).toBe("FORBIDDEN");
  expect(error.status).toBe(403);
  expect(error.message).toBe(message);
}

// ---------------------------------------------------------------------------
// Golden Demo Script: identical steps and expectations in `api` and `mock` mode
// ---------------------------------------------------------------------------

interface Harness {
  label: string;
  /** Two tabs of one browser: they share the role cookie (api) or localStorage (mock). */
  openTwoTabs: () => [SandboxAdapter, SandboxAdapter];
  syncStatus: SyncStatus;
}

const HARNESSES: Harness[] = [
  {
    label: "api mode (/api/v1 + SQLite + SSE)",
    openTwoTabs: () => {
      const browser = createBrowser();
      return [createLiveAdapter(browser), createLiveAdapter(browser)];
    },
    syncStatus: "live",
  },
  {
    label: "mock mode (browser engine + localStorage)",
    openTwoTabs: () => {
      const storage = createMemoryStorage();
      return [createMockAdapter(storage), createMockAdapter(storage)];
    },
    syncStatus: "local",
  },
];

const CLAIM_0104 = "CLM-2026-0104";
const CLAIM_0109 = "CLM-2026-0109";

function goldenBundle(claimId: string): ClaimBundle {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`${claimId} is not a golden bundle`);
  return structuredClone(bundle);
}

describe.each(HARNESSES)("Golden Demo Script, $label", ({ openTwoTabs, syncStatus }) => {
  it("runs coder -> auditor -> reset with live two-tab sync", async () => {
    const [adapterA, adapterB] = openTwoTabs();

    // 1. Reset Seed restores the deterministic 5-claim Golden Seed.
    await adapterA.resetSandbox();
    const tabA = await openTab(adapterA);
    const seeded = tabA.snapshot();
    expect(scores(seeded)).toEqual(GOLDEN_SCORES);
    expect(seeded.metrics.byTier).toEqual({ FAST_TRACK: 2, TIER_1_CODER_WARNING: 0, TIER_2_AUDITOR_FLAG: 3 });
    expect(seeded.decisionLog.map((e) => [e.id, e.claimId, e.action])).toEqual([
      [2, "CLM-2026-0124", "AUTO_ROUTED"],
      [1, "CLM-2026-0121", "AUTO_ROUTED"],
    ]);

    // 2. Tab A (/coder) acts as HC and opens CLM-2026-0104: payer review at 84, $1,460 at risk.
    expect(await adapterA.setRole("HC")).toBe("HC");
    const flagged = item(seeded, CLAIM_0104);
    expect(flagged.report.tier.code).toBe("TIER_2_AUDITOR_FLAG");
    expect(flagged.verdict).toBe("PENDING_REVIEW");
    expect(flagged.report.tariffVarianceUsd).toBe(1460);
    expect(flagged.report.suggestedFix?.targetDrgCode).toBe(flagged.bundle.claim.baseDrgCode);

    // 3. Align to the base DRG: the stateless preview re-scores the draft to fast-track, writes nothing.
    if (!flagged.report.suggestedFix) throw new Error("0104 must carry a suggested fix");
    const aligned = applySuggestedClinicalFix(flagged.bundle, flagged.report.suggestedFix);
    const { report: preview, geminiModelUsed, fallbackReason } = await adapterA.previewClaim(aligned, false);
    expect(geminiModelUsed).toBeNull();
    expect(fallbackReason).toBeNull();
    expect(preview.totalScore).toBe(0);
    expect(preview.tier.code).toBe("FAST_TRACK");
    expect(preview.tariffVarianceUsd).toBe(0);
    expect((await adapterA.loadSnapshot()).decisionLog).toHaveLength(2);

    // 4. Tab B (/auditor) opens the queue and subscribes to live sync.
    const tabB = await openTab(adapterB);
    await tabB.waitForStatus(syncStatus);
    const before = tabB.snapshot();
    expect(before.metrics.byTier.TIER_2_AUDITOR_FLAG).toBe(3);
    expect(before.metrics.pendingReview).toBe(3);

    // 5. Tab A submits the aligned claim; the server re-audits and routes it to fast-track.
    const outcome = await adapterA.submitClaim(aligned, "Submitted at risk 0: fast-track.");
    expect(outcome.verdict).toBe("APPROVED_FAST_TRACK");
    expect(outcome.report.totalScore).toBe(0);

    // 6. Tab B updates without reload: queue row, KPI strip, and decision trail.
    const live = await tabB.waitFor((s) => item(s, CLAIM_0104).verdict === "APPROVED_FAST_TRACK");
    expect(item(live, CLAIM_0104).report.totalScore).toBe(0);
    expect(item(live, CLAIM_0104).bundle.claim.claimedTariffUsd).toBe(680);
    expect(live.metrics.byTier).toEqual({ FAST_TRACK: 3, TIER_1_CODER_WARNING: 0, TIER_2_AUDITOR_FLAG: 2 });
    expect(live.metrics.pendingReview).toBe(2);
    expect(before.metrics.totalTariffVarianceUsd - live.metrics.totalTariffVarianceUsd).toBe(1460);
    expect(live.decisionLog[0]).toMatchObject({
      id: 3,
      claimId: CLAIM_0104,
      action: "SUBMITTED",
      actorRole: "coder",
      actorName: "HC · Hospital Coder",
      verdict: "APPROVED_FAST_TRACK",
      riskScore: 0,
      tariffUsd: 680,
    });

    // 7. Tab B still acts as HC (one browser, one role): Tier 2 verdict and CSV export are refused.
    expect(await adapterB.loadRole()).toBe("HC");
    await expectForbidden(
      adapterB.recordVerdict(CLAIM_0109, "ADJUSTED_TO_BASE_DRG", "Overlap with paid Harbor stay."),
      "Only a payer verifier or sandbox administrator can record a Tier 2 verdict."
    );
    await expectForbidden(
      adapterB.exportAuditCsv(),
      "Only a payer verifier or sandbox administrator can export the audit trail."
    );
    expect((await adapterB.loadSnapshot()).decisionLog).toHaveLength(3);

    // 8. One-click switch to PA, then adjust CLM-2026-0109 to base DRG; Tab A sees it live.
    expect(await adapterB.setRole("PA")).toBe("PA");
    expect(await adapterA.loadRole()).toBe("PA");
    await adapterB.recordVerdict(CLAIM_0109, "ADJUSTED_TO_BASE_DRG", "Overlap with paid Harbor stay.");
    const adjusted = await tabA.waitFor((s) => item(s, CLAIM_0109).verdict === "ADJUSTED_TO_BASE_DRG");
    const claim0109 = item(adjusted, CLAIM_0109).bundle.claim;
    expect(claim0109.claimedTariffUsd).toBe(claim0109.baseTariffUsd);
    expect(claim0109.drgCode).toBe(claim0109.baseDrgCode);
    expect(adjusted.decisionLog[0]).toMatchObject({
      id: 4,
      claimId: CLAIM_0109,
      action: "ADJUDICATED",
      actorRole: "auditor",
      actorName: "PA · Payer Verifier",
      verdict: "ADJUSTED_TO_BASE_DRG",
      note: "Overlap with paid Harbor stay.",
      riskScore: GOLDEN_SCORES[CLAIM_0109],
    });

    // 9. Export Audit CSV: BOM, header, 4 rows oldest first.
    const csv = await adapterB.exportAuditCsv();
    expect(csv.filename).toMatch(/^claimsmart-audit-log-\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await csv.blob.text();
    const rows = text.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(rows[0]).toBe(
      "Log ID,Timestamp (UTC),Claim ID,Action,Verdict,Actor Role,Actor Name,Risk Score,Tariff USD,Note"
    );
    expect(rows.slice(1).map((row) => row.split(",").slice(0, 4).filter((_, i) => i !== 1))).toEqual([
      ["1", "CLM-2026-0121", "AUTO_ROUTED"],
      ["2", "CLM-2026-0124", "AUTO_ROUTED"],
      ["3", CLAIM_0104, "SUBMITTED"],
      ["4", CLAIM_0109, "ADJUDICATED"],
    ]);

    // 10. Reset Seed from Tab A: both tabs return to the Golden Seed without reload.
    await adapterA.resetSandbox();
    const restored = await tabB.waitFor((s) => s.decisionLog.length === 2);
    expect(scores(restored)).toEqual(GOLDEN_SCORES);
    expect(item(restored, CLAIM_0104).bundle).toEqual(goldenBundle(CLAIM_0104));
    expect(item(restored, CLAIM_0109).bundle).toEqual(goldenBundle(CLAIM_0109));
    expect(item(restored, CLAIM_0109).verdict).toBe("PENDING_REVIEW");
    expect(restored.metrics).toEqual(seeded.metrics);
    await tabA.waitFor((s) => s.decisionLog.length === 2 && item(s, CLAIM_0104).report.totalScore === 84);
  }, 20_000);
});

describe("mock and api parity", () => {
  it("serve the same Golden Seed snapshot", async () => {
    const [live] = HARNESSES[0]?.openTwoTabs() ?? [];
    const [mock] = HARNESSES[1]?.openTwoTabs() ?? [];
    if (!live || !mock) throw new Error("harness missing");
    await Promise.all([live.resetSandbox(), mock.resetSandbox()]);
    const [apiSnapshot, mockSnapshot] = await Promise.all([live.loadSnapshot(), mock.loadSnapshot()]);
    expect(mockSnapshot.metrics).toEqual(apiSnapshot.metrics);
    expect(mockSnapshot.decisionLog).toEqual(apiSnapshot.decisionLog);
    expect(mockSnapshot.items).toEqual(apiSnapshot.items);
  });
});
