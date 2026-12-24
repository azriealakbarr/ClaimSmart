import type { AuditDecisionLogEntry } from "@/lib/api/schemas";

const CSV_COLUMNS: readonly { header: string; value: (e: AuditDecisionLogEntry) => string }[] = [
  { header: "Log ID", value: (e) => String(e.id) },
  { header: "Timestamp (UTC)", value: (e) => e.timestampIso },
  { header: "Claim ID", value: (e) => e.claimId },
  { header: "Action", value: (e) => e.action },
  { header: "Verdict", value: (e) => e.verdict },
  { header: "Actor Role", value: (e) => e.actorRole },
  { header: "Actor Name", value: (e) => e.actorName },
  { header: "Risk Score", value: (e) => String(e.riskScore) },
  { header: "Tariff USD", value: (e) => e.tariffUsd.toFixed(2) },
  { header: "Note", value: (e) => e.note },
];

/**
 * RFC 4180 field: quoted when it holds a comma, quote, CR or LF, with quotes doubled.
 * Free-text cells that start with a spreadsheet formula trigger get a leading apostrophe
 * (OWASP CSV injection guidance).
 */
function csvField(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CRLF-delimited CSV with a header row, prefixed by a UTF-8 BOM for spreadsheet apps. */
export function auditLogToCsv(entries: readonly AuditDecisionLogEntry[]): string {
  const rows = [
    CSV_COLUMNS.map((c) => csvField(c.header)).join(","),
    ...entries.map((entry) => CSV_COLUMNS.map((c) => csvField(c.value(entry))).join(",")),
  ];
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
