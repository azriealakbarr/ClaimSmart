import { describe, expect, it } from "vitest";
import { createLiveAdapter, type VisibilitySource } from "@/lib/data/live-adapter";
import type { SyncStatus } from "@/lib/data/types";

const ORIGIN = "http://localhost:3000";

function fakeVisibility() {
  let hidden = false;
  const listeners = new Set<() => void>();
  const source: VisibilitySource = {
    isHidden: () => hidden,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    source,
    listenerCount: () => listeners.size,
    set(next: boolean) {
      hidden = next;
      for (const listener of listeners) listener();
    },
  };
}

/** Serves `/api/v1/events` from a growing event list and counts the polls. */
function fakeEventsApi() {
  const urls: string[] = [];
  let nextId = 1;
  const events: { id: number; type: "claim.submitted"; claimId: string; at: string }[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input), ORIGIN);
    urls.push(url.pathname + url.search);
    const since = Number(url.searchParams.get("since") ?? Number.NaN);
    const latest = events.at(-1)?.id ?? 0;
    const after = Number.isNaN(since) ? [] : events.filter((e) => e.id > since);
    return Response.json({
      success: true,
      data: { cursor: after.at(-1)?.id ?? latest, events: after, polledAt: new Date().toISOString() },
      error: null,
    });
  };
  return {
    fetch: fetchImpl,
    urls,
    push() {
      events.push({ id: nextId++, type: "claim.submitted", claimId: "CLM-2026-0104", at: new Date().toISOString() });
    },
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(check: () => boolean, label: string) {
  const deadline = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`);
    await wait(5);
  }
}

describe("live adapter event polling", () => {
  it("takes a baseline, refetches only when events arrive, and advances the cursor", async () => {
    const api = fakeEventsApi();
    const adapter = createLiveAdapter({ fetch: api.fetch, pollIntervalMs: 10, visibility: fakeVisibility().source });
    let changes = 0;
    const statuses: SyncStatus[] = [];
    const stop = adapter.subscribe(
      () => {
        changes += 1;
      },
      (status) => statuses.push(status)
    );

    await until(() => changes === 1, "baseline refetch");
    expect(api.urls[0]).toBe("/api/v1/events");
    expect(statuses.slice(0, 2)).toEqual(["connecting", "live"]);
    await until(() => api.urls.length >= 3, "idle polls");
    expect(changes).toBe(1);

    api.push();
    await until(() => changes === 2, "refetch after an event");
    await until(() => api.urls.some((u) => u === "/api/v1/events?since=1"), "cursor advance");
    stop();
  });

  it("stops polling while the tab is hidden and refreshes as soon as it is visible again", async () => {
    const api = fakeEventsApi();
    const visibility = fakeVisibility();
    const adapter = createLiveAdapter({ fetch: api.fetch, pollIntervalMs: 10, visibility: visibility.source });
    let changes = 0;
    const statuses: SyncStatus[] = [];
    const stop = adapter.subscribe(
      () => {
        changes += 1;
      },
      (status) => statuses.push(status)
    );
    await until(() => changes === 1, "baseline");

    visibility.set(true);
    expect(statuses.at(-1)).toBe("paused");
    await wait(30);
    const pollsWhileHidden = api.urls.length;
    await wait(60);
    expect(api.urls.length).toBe(pollsWhileHidden);

    visibility.set(false);
    expect(changes).toBe(2);
    await until(() => api.urls.length > pollsWhileHidden, "poll on return");
    await until(() => statuses.at(-1) === "live", "live again");
    stop();
  });

  it("leaves no timer or listener behind after unsubscribe", async () => {
    const api = fakeEventsApi();
    const visibility = fakeVisibility();
    const adapter = createLiveAdapter({ fetch: api.fetch, pollIntervalMs: 10, visibility: visibility.source });
    const stop = adapter.subscribe(
      () => undefined,
      () => undefined
    );
    await until(() => api.urls.length >= 2, "two polls");
    stop();
    const count = api.urls.length;
    await wait(60);
    expect(api.urls.length).toBeLessThanOrEqual(count + 1);
    const settled = api.urls.length;
    await wait(60);
    expect(api.urls.length).toBe(settled);
    expect(visibility.listenerCount()).toBe(0);
  });

  it("reports connecting when a poll fails and recovers on the next one", async () => {
    let fail = true;
    const api = fakeEventsApi();
    const flaky: typeof fetch = async (input, init) => {
      if (fail) {
        fail = false;
        throw new TypeError("offline");
      }
      return api.fetch(input, init);
    };
    const statuses: SyncStatus[] = [];
    const stop = createLiveAdapter({ fetch: flaky, pollIntervalMs: 10, visibility: fakeVisibility().source }).subscribe(
      () => undefined,
      (status) => statuses.push(status)
    );
    await until(() => statuses.includes("live"), "recovery");
    expect(statuses[0]).toBe("connecting");
    stop();
  });
});
