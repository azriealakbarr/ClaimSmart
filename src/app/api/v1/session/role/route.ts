import { SessionSchema, SetRoleRequestSchema } from "@/lib/api/schemas";
import { handle, ok, readJsonBody } from "@/lib/server/http";
import { sessionFor, setRoleCookie } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    const { role } = await readJsonBody(request, SetRoleRequestSchema);
    const response = ok(SessionSchema, sessionFor(role));
    setRoleCookie(response, request, role);
    return response;
  });
}
