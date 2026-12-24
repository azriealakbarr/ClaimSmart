import { SessionSchema } from "@/lib/api/schemas";
import { handle, ok } from "@/lib/server/http";
import { resolveSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(() => ok(SessionSchema, resolveSession(request)));
}
