import { auditLogToCsv } from "@/lib/api/audit-csv";
import { listAuditLog } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Chronological (oldest first) adjudication trail as an RFC 4180 CSV attachment. */
export function GET(request: Request) {
  return handle(() => {
    requireRole(
      request,
      ["auditor", "admin"],
      "Only a payer verifier or sandbox administrator can export the audit trail."
    );
    const csv = auditLogToCsv(listAuditLog({}).reverse());
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8; header=present",
        "Content-Disposition": `attachment; filename="claimsmart-audit-log-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
