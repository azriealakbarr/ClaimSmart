import { AuditLogListDataSchema, AuditLogQuerySchema } from "@/lib/api/schemas";
import { listAuditLog } from "@/lib/server/db";
import { handle, ok, readQuery } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(() => {
    const filter = readQuery(request, AuditLogQuerySchema);
    return ok(AuditLogListDataSchema, { items: listAuditLog(filter) });
  });
}
