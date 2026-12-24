import type { ServerEvent } from "@/lib/api/schemas";
import { latestEventId, listEventsAfter } from "@/lib/server/db";

const POLL_INTERVAL_MS = 500;
const HEARTBEAT_INTERVAL_MS = 15_000;
const CLIENT_RETRY_MS = 1500;

function formatEvent(event: ServerEvent): string {
  return `id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

/**
 * SSE stream fed from the persistent `events` table. Polling the table (instead of an
 * in-process emitter) keeps tabs in sync even when Next.js serves them from different
 * workers. Resumes after `Last-Event-ID` so a reconnecting tab misses nothing.
 */
export function createEventStream(request: Request): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const lastEventId = Number.parseInt(request.headers.get("last-event-id") ?? "", 10);
  let cursor = Number.isInteger(lastEventId) && lastEventId >= 0 ? lastEventId : latestEventId();
  let poller: ReturnType<typeof setInterval> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    clearInterval(poller);
    clearInterval(heartbeat);
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          stop();
        }
      };

      send(`retry: ${CLIENT_RETRY_MS}\n: connected\n\n`);

      poller = setInterval(() => {
        try {
          for (const event of listEventsAfter(cursor)) {
            cursor = event.id;
            send(formatEvent(event));
          }
        } catch (error) {
          stop();
          controller.error(error);
        }
      }, POLL_INTERVAL_MS);
      heartbeat = setInterval(() => send(": heartbeat\n\n"), HEARTBEAT_INTERVAL_MS);

      request.signal.addEventListener("abort", () => {
        stop();
        try {
          controller.close();
        } catch {
          // Stream already closed by the runtime.
        }
      });
    },
    cancel() {
      stop();
    },
  });
}
