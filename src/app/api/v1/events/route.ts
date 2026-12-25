import { EventsDataSchema, EventsQuerySchema } from "@/lib/api/schemas";
import { pollEvents } from "@/lib/server/events";
import { handle, ok, readQuery } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Short-lived JSON poll (`?since=<event id>`). It answers from one SQLite read and never
 * holds the connection open, so a serverless function ends in milliseconds instead of
 * running into the platform timeout.
 */
export function GET(request: Request) {
  return handle(() => {
    const { since } = readQuery(request, EventsQuerySchema);
    return ok(EventsDataSchema, pollEvents(since));
  });
}
