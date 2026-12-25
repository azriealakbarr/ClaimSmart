import { describe, expect, it } from "vitest";
import type { VerdictStatus } from "@/lib/api/schemas";
import {
  ALL_CLAIMS_VIEW,
  computeTriageCounts,
  deriveClaimItem,
  deriveClaims,
  filterClaims,
  pickActiveClaimId,
  STATUS_COUNT_KEY,
  TIER_COUNT_KEY,
  type StatusFilter,
  type TierFilter,
  type TriageView,
} from "@/lib/data/triage-selectors";
import type { QueueItem } from "@/lib/data/types";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { getRiskTierMeta } from "@/lib/engine/risk-tiers";

const TIERS: TierFilter[] = ["all", "payer_review", "coder_hold", "fast_track"];
const STATUSES: StatusFilter[] = ["all", "needs_decision", "resolved"];

function seedItems(): QueueItem[] {
  return GOLDEN_CLAIM_BUNDLES.map((bundle) => {
    const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
    return {
      bundle,
      report,
      verdict: report.tier.code === "FAST_TRACK" ? "APPROVED_FAST_TRACK" : "PENDING_REVIEW",
      verdictNote: null,
    };
  });
}

function withVerdict(items: QueueItem[], claimId: string, verdict: VerdictStatus): QueueItem[] {
  return items.map((i) => (i.bundle.claim.claimId === claimId ? { ...i, verdict } : i));
}

function resolveAll(items: QueueItem[]): QueueItem[] {
  return items.map((i) => ({ ...i, verdict: i.verdict === "PENDING_REVIEW" ? "APPROVED_BY_AUDITOR" : i.verdict }));
}

/** States the queue goes through in the golden demo, plus a fully resolved queue. */
function scenarios(): [string, QueueItem[]][] {
  const seed = seedItems();
  const oneDecided = withVerdict(seed, "CLM-2026-0109", "ADJUSTED_TO_BASE_DRG");
  return [
    ["golden seed", seed],
    ["one payer decision", oneDecided],
    ["two payer decisions", withVerdict(oneDecided, "CLM-2026-0104", "ADDENDUM_REQUESTED")],
    ["everything resolved", resolveAll(seed)],
  ];
}

function assertInvariants(items: QueueItem[]) {
  const claims = deriveClaims(items);
  const counts = computeTriageCounts(claims, ALL_CLAIMS_VIEW);
  const filter = (tier: TierFilter, status: StatusFilter) => filterClaims(claims, { tier, status, query: "" });

  expect(counts.payerReview + counts.coderHold + counts.fastTrack).toBe(claims.length);
  expect(counts.needsDecision + counts.resolved).toBe(claims.length);
  expect(counts.allTiers).toBe(claims.length);
  expect(counts.allStatuses).toBe(claims.length);
  expect(filter("all", "needs_decision")).toHaveLength(counts.needsDecision);
  expect(filter("payer_review", "all")).toHaveLength(counts.payerReview);
  expect(filter("coder_hold", "all")).toHaveLength(counts.coderHold);
  expect(filter("fast_track", "all")).toHaveLength(counts.fastTrack);
  expect(filter("all", "resolved")).toHaveLength(counts.resolved);
  if (counts.needsDecision === 0) expect(filter("all", "needs_decision")).toHaveLength(0);
}

describe("deriveClaimItem", () => {
  it("derives the tier from the score, never from the stored tier string", () => {
    const [item] = seedItems();
    if (!item) throw new Error("seed is empty");
    const stale: QueueItem = { ...item, report: { ...item.report, totalScore: 12, tier: getRiskTierMeta(84) } };
    const derived = deriveClaimItem(stale);
    expect(derived.effectiveScore).toBe(12);
    expect(derived.effectiveTier).toBe("fast_track");
    expect(derived.tierMeta.code).toBe("FAST_TRACK");
  });

  it("maps every score band to one tier and clamps out-of-range scores", () => {
    const [item] = seedItems();
    if (!item) throw new Error("seed is empty");
    const tierAt = (score: number) => deriveClaimItem({ ...item, report: { ...item.report, totalScore: score } });
    expect(tierAt(0).effectiveTier).toBe("fast_track");
    expect(tierAt(19).effectiveTier).toBe("fast_track");
    expect(tierAt(20).effectiveTier).toBe("coder_hold");
    expect(tierAt(59).effectiveTier).toBe("coder_hold");
    expect(tierAt(60).effectiveTier).toBe("payer_review");
    expect(tierAt(100).effectiveTier).toBe("payer_review");
    expect(tierAt(140).effectiveScore).toBe(100);
    expect(tierAt(-5).effectiveScore).toBe(0);
    expect(tierAt(Number.NaN).effectiveTier).toBe("fast_track");
  });

  it("treats only PENDING_REVIEW as needing a decision", () => {
    const [item] = seedItems();
    if (!item) throw new Error("seed is empty");
    const statuses: [VerdictStatus, string][] = [
      ["PENDING_REVIEW", "needs_decision"],
      ["APPROVED_FAST_TRACK", "resolved"],
      ["APPROVED_BY_AUDITOR", "resolved"],
      ["ADJUSTED_TO_BASE_DRG", "resolved"],
      ["ADDENDUM_REQUESTED", "resolved"],
    ];
    for (const [verdict, expected] of statuses) {
      expect(deriveClaimItem({ ...item, verdict }).effectiveStatus).toBe(expected);
    }
  });
});

describe.each(scenarios())("triage invariants, %s", (_label, items) => {
  it("keeps tier and status counts in sync with the filtered rows", () => {
    assertInvariants(items);
  });

  it("gives every pill a count equal to the rows shown after clicking it, in every view", () => {
    const claims = deriveClaims(items);
    for (const tier of TIERS) {
      for (const status of STATUSES) {
        for (const query of ["", "metro", "N18"]) {
          const view: TriageView = { tier, status, query };
          const counts = computeTriageCounts(claims, view);
          for (const pill of TIERS) {
            expect(counts[TIER_COUNT_KEY[pill]]).toBe(filterClaims(claims, { ...view, tier: pill }).length);
          }
          for (const pill of STATUSES) {
            expect(counts[STATUS_COUNT_KEY[pill]]).toBe(filterClaims(claims, { ...view, status: pill }).length);
          }
          expect(counts[TIER_COUNT_KEY[tier]]).toBe(filterClaims(claims, view).length);
          expect(counts[STATUS_COUNT_KEY[status]]).toBe(filterClaims(claims, view).length);
        }
      }
    }
  });
});

describe("golden seed counts", () => {
  it("matches the seeded queue: 3 payer review, 2 fast-track, 3 pended", () => {
    const counts = computeTriageCounts(deriveClaims(seedItems()), ALL_CLAIMS_VIEW);
    expect(counts).toEqual({
      allTiers: 5,
      payerReview: 3,
      coderHold: 0,
      fastTrack: 2,
      allStatuses: 5,
      needsDecision: 3,
      resolved: 2,
    });
  });

  it("renders zero Needs decision rows once every claim is resolved", () => {
    const claims = deriveClaims(resolveAll(seedItems()));
    const counts = computeTriageCounts(claims, { ...ALL_CLAIMS_VIEW, status: "needs_decision" });
    expect(counts.needsDecision).toBe(0);
    expect(counts.resolved).toBe(5);
    expect(filterClaims(claims, { ...ALL_CLAIMS_VIEW, status: "needs_decision" })).toEqual([]);
  });
});

describe("pickActiveClaimId", () => {
  const order = ["A", "B", "C", "D"];

  it("keeps a visible selection", () => {
    expect(pickActiveClaimId(order, ["B", "C"], "C")).toBe("C");
  });

  it("moves to the next visible claim when the selection leaves the view", () => {
    expect(pickActiveClaimId(order, ["A", "D"], "B")).toBe("D");
  });

  it("falls back to the previous visible claim at the end of the queue", () => {
    expect(pickActiveClaimId(order, ["A", "B"], "D")).toBe("B");
  });

  it("clears the selection for an empty view and picks the first row for an unknown id", () => {
    expect(pickActiveClaimId(order, [], "B")).toBeNull();
    expect(pickActiveClaimId(order, ["C", "D"], "Z")).toBe("C");
    expect(pickActiveClaimId(order, ["C"], null)).toBe("C");
  });
});
