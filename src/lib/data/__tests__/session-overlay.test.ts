import { beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveAdapter, type EventSourceLike } from "@/lib/data/live-adapter";
import type { SandboxAdapter, SandboxSnapshot } from "@/lib/data/types";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix, auditClaimBundle } from "@/lib/engine/audit-claim";

const ORIGIN = "http://localhost:3000";

type RouteHandler = (
  request: Request,
  context: { params: Promise<{ claimId: string }> }
) => Response | Promise<Response>;

interface Instance {
  name: string;
  handle: (request: Request) => Promise<Response>;
}

/**
 * One simulated serverless instance: a fresh module graph, so it gets its own `:memory:`
 * SQLite store exactly like a separate Vercel container with its own `/tmp/claimsmart.sqlite`.
 */
async function bootInstance(name: string): Promise<Instance> {
  vi.resetModules();
  const claimRoute = await import("@/app/api/v1/claims/[claimId]/route");
  const verdictRoute = await import("@/app/api/v1/claims/[claimId]/verdict/route");
  const claimsRoute = await import("@/app/api/v1/claims/route");
  const logsRoute = await import("@/app/api/v1/audit-logs/route");
  const resetRoute = await import("@/app/api/v1/demo/reset/route");
  const routes: { pattern: RegExp; methods: Record<string, RouteHandler> }[] = [
    { pattern: /^\/api\/v1\/claims\/([^/]+)\/verdict$/, methods: { POST: verdictRoute.POST } },
    { pattern: /^\/api\/v1\/claims\/([^/]+)$/, methods: { GET: claimRoute.GET, PUT: claimRoute.PUT } },
    { pattern: /^\/api\/v1\/claims$/, methods: { GET: claimsRoute.GET } },
    { pattern: /^\/api\/v1\/audit-logs$/, methods: { GET: logsRoute.GET } },
    { pattern: /^\/api\/v1\/demo\/reset$/, methods: { POST: resetRoute.POST } },
  ];
  return {
    name,
    async handle(request) {
      const url = new URL(request.url);
      const route = routes.find((r) => r.pattern.test(url.pathname));
      const handler = route?.methods[request.method];
      if (!route || !handler) return new Response("Not found", { status: 404 });
      const claimId = decodeURIComponent(route.pattern.exec(url.pathname)?.[1] ?? "");
      return handler(request, { params: Promise.resolve({ claimId }) });
    },
  };
}

interface Harness {
  adapter: SandboxAdapter;
  /** Every following request lands on this instance, like a load balancer picking a container. */
  routeTo: (instance: Instance) => void;
  emit: (type: string, data?: string) => void;
}

function createHarness(initial: Instance): Harness {
  let target = initial;
  const listeners = new Map<string, ((event: { data?: unknown }) => void)[]>();
  const browserFetch: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("X-Demo-Role", "admin");
    return target.handle(
      new Request(new URL(String(input), ORIGIN), { method: init?.method ?? "GET", headers, body: init?.body })
    );
  };
  const createEventSource = (): EventSourceLike => ({
    addEventListener(type, listener) {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    close() {},
  });
  const adapter = createLiveAdapter({ fetch: browserFetch, createEventSource });
  return {
    adapter,
    routeTo: (instance) => {
      target = instance;
    },
    emit: (type, data) => listeners.get(type)?.forEach((listener) => listener({ data })),
  };
}

function bundleFor(claimId: string) {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  return bundle;
}

function itemFor(snapshot: SandboxSnapshot, claimId: string) {
  const item = snapshot.items.find((i) => i.bundle.claim.claimId === claimId);
  if (!item) throw new Error(`Missing ${claimId} in snapshot`);
  return item;
}

/** What a page shows: verdicts, scores, tariffs per claim, plus the KPI metrics. */
function visibleState(snapshot: SandboxSnapshot) {
  return {
    metrics: snapshot.metrics,
    claims: snapshot.items.map((i) => ({
      claimId: i.bundle.claim.claimId,
      verdict: i.verdict,
      verdictNote: i.verdictNote,
      score: i.report.totalScore,
      tier: i.report.tier.code,
      tariff: i.bundle.claim.claimedTariffUsd,
    })),
  };
}

describe("Live adapter session overlay across serverless instances", () => {
  let warm: Instance;
  let cold: Instance;

  beforeEach(async () => {
    warm = await bootInstance("warm");
    cold = await bootInstance("cold");
  });

  it("keeps a recorded verdict and its KPI counts when a stale instance serves the next snapshot", async () => {
    const tab = createHarness(warm);
    const seed = await tab.adapter.loadSnapshot();
    expect(seed.metrics.byTier.TIER_2_AUDITOR_FLAG).toBe(3);
    expect(seed.metrics.pendingReview).toBe(3);

    await tab.adapter.recordVerdict("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "Overlap confirmed.");
    const fresh = await tab.adapter.loadSnapshot();

    tab.routeTo(cold);
    const stale = await tab.adapter.loadSnapshot();

    expect(visibleState(stale)).toEqual(visibleState(fresh));
    const adjusted = itemFor(stale, "CLM-2026-0109");
    expect(adjusted.verdict).toBe("ADJUSTED_TO_BASE_DRG");
    expect(adjusted.bundle.claim.claimedTariffUsd).toBe(adjusted.bundle.claim.baseTariffUsd);
    expect(adjusted.report).toEqual(auditClaimBundle(adjusted.bundle, HISTORICAL_CLAIM_LEDGER));
    expect(stale.metrics.pendingReview).toBe(2);
    expect(stale.decisionLog[0]).toMatchObject({
      claimId: "CLM-2026-0109",
      action: "ADJUDICATED",
      verdict: "ADJUSTED_TO_BASE_DRG",
    });
    expect(stale.decisionLog).toHaveLength(fresh.decisionLog.length);

    // Flip back and forth between containers: the view stays put on every click.
    for (const instance of [warm, cold, cold, warm]) {
      tab.routeTo(instance);
      expect(visibleState(await tab.adapter.loadSnapshot())).toEqual(visibleState(fresh));
    }
  });

  it("applies a coder submission over the stale instance's pristine seed row", async () => {
    const tab = createHarness(warm);
    const seed = await tab.adapter.loadSnapshot();
    const flagged = itemFor(seed, "CLM-2026-0104");
    if (!flagged.report.suggestedFix) throw new Error("0104 must carry a suggested fix");

    const outcome = await tab.adapter.submitClaim(
      applySuggestedClinicalFix(flagged.bundle, flagged.report.suggestedFix),
      "Aligned to base DRG."
    );
    expect(outcome.verdict).toBe("APPROVED_FAST_TRACK");

    tab.routeTo(cold);
    const stale = await tab.adapter.loadSnapshot();
    expect(itemFor(stale, "CLM-2026-0104")).toMatchObject({
      verdict: "APPROVED_FAST_TRACK",
      verdictNote: "Aligned to base DRG.",
    });
    expect(stale.metrics.byTier.FAST_TRACK).toBe(3);
    expect(stale.metrics.byTier.TIER_2_AUDITOR_FLAG).toBe(2);
    expect(stale.metrics.totalTariffVarianceUsd).toBe(seed.metrics.totalTariffVarianceUsd - 1460);
  });

  it("lets a newer server row win over an older session write", async () => {
    const tab = createHarness(warm);
    await tab.adapter.recordVerdict("CLM-2026-0109", "ADDENDUM_REQUESTED", "Need dates.");

    // Another operator later decides the same claim on the cold instance.
    const other = createHarness(cold);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await other.adapter.recordVerdict("CLM-2026-0109", "APPROVED_BY_AUDITOR", "Dates confirmed.");

    tab.routeTo(cold);
    const snapshot = await tab.adapter.loadSnapshot();
    expect(itemFor(snapshot, "CLM-2026-0109")).toMatchObject({
      verdict: "APPROVED_BY_AUDITOR",
      verdictNote: "Dates confirmed.",
    });
  });

  it("clears every session write on resetSandbox()", async () => {
    const tab = createHarness(warm);
    await tab.adapter.recordVerdict("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "");
    await tab.adapter.resetSandbox();

    tab.routeTo(cold);
    const snapshot = await tab.adapter.loadSnapshot();
    const seedClaim = itemFor(snapshot, "CLM-2026-0109");
    expect(seedClaim.verdict).toBe("PENDING_REVIEW");
    expect(seedClaim.bundle).toEqual(bundleFor("CLM-2026-0109"));
    expect(snapshot.metrics.pendingReview).toBe(3);
    expect(snapshot.decisionLog.some((e) => e.action === "ADJUDICATED")).toBe(false);
  });

  it("clears on a demo.reset event newer than the write, but ignores a replayed older reset", async () => {
    const tab = createHarness(warm);
    tab.adapter.subscribe(
      () => undefined,
      () => undefined
    );
    const before = new Date(Date.now() - 60_000).toISOString();
    await tab.adapter.recordVerdict("CLM-2026-0109", "ADDENDUM_REQUESTED", "");
    tab.routeTo(cold);

    tab.emit("demo.reset", JSON.stringify({ id: 1, type: "demo.reset", claimId: null, at: before }));
    expect(itemFor(await tab.adapter.loadSnapshot(), "CLM-2026-0109").verdict).toBe("ADDENDUM_REQUESTED");

    const after = new Date(Date.now() + 1000).toISOString();
    tab.emit("demo.reset", JSON.stringify({ id: 2, type: "demo.reset", claimId: null, at: after }));
    expect(itemFor(await tab.adapter.loadSnapshot(), "CLM-2026-0109").verdict).toBe("PENDING_REVIEW");
  });
});
