import type { EventsData } from "@/lib/api/schemas";
import { latestEventId, listEventsAfter } from "@/lib/server/db";

/**
 * One short-lived read of the persistent `events` table, safe for serverless hosts:
 * no stream, no timers, no open handles after the response is built.
 *
 * - No `since`: returns the current cursor and no events (a client baseline).
 * - `since` at or below the cursor: returns the events after it (at most 128 per call).
 * - `since` above the cursor (a different instance or a fresh store): returns no events;
 *   the client keeps its own higher cursor.
 */
export function pollEvents(since: number | undefined): EventsData {
  const cursor = latestEventId();
  const events = since === undefined || since >= cursor ? [] : listEventsAfter(since);
  return {
    cursor: events.at(-1)?.id ?? cursor,
    events,
    polledAt: new Date().toISOString(),
  };
}
