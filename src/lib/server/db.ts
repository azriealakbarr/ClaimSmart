import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  AuditDecisionLogEntrySchema,
  ServerEventSchema,
  VerdictStatusSchema,
  type AuditDecisionLogEntry,
  type ServerEvent,
  type ServerEventType,
  type VerdictStatus,
} from "@/lib/api/schemas";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import type { HistoricalClaimRecord } from "@/lib/engine/code-matcher";
import { ClaimBundleSchema, type ClaimBundle } from "@/lib/fhir/schemas";

/**
 * Sandbox persistence on the built-in `node:sqlite` driver (no native build step).
 * `CLAIMSMART_DB_PATH` selects the file; `:memory:` gives isolated test databases.
 * The audit log is append-only: SQLite triggers abort any UPDATE or DELETE, and only
 * `resetToGoldenSeed()` drops and recreates the table.
 */

const DEFAULT_DB_PATH = join(process.cwd(), ".data", "claimsmart.sqlite");

/** Snapshot time of the Simulated FHIR Sandbox seed, used for seeded rows. */
const SEED_SNAPSHOT_ISO = "2026-12-24T08:50:00.000Z";

const SEED_AUTO_ROUTE_NOTES: Record<string, { note: string; timestampIso: string }> = {
  "CLM-2026-0121": {
    note: "J18.9 supported: fever 38.9 C, WBC 14.8, chest radiograph.",
    timestampIso: "2026-12-24T08:15:00.000Z",
  },
  "CLM-2026-0124": {
    note: "E11.9 follow-up within 30-day metformin quota.",
    timestampIso: "2026-12-24T08:16:00.000Z",
  },
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS sandbox_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS claims (
  claim_id TEXT PRIMARY KEY,
  seed_order INTEGER NOT NULL,
  bundle_json TEXT NOT NULL,
  verdict TEXT NOT NULL,
  verdict_note TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS historical_claims (
  claim_id TEXT PRIMARY KEY,
  record_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  verdict TEXT NOT NULL,
  note TEXT NOT NULL,
  risk_score INTEGER NOT NULL,
  tariff_usd REAL NOT NULL,
  timestamp_iso TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_log_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  claim_id TEXT,
  at TEXT NOT NULL
);
`;

const HistoricalClaimRecordSchema = z.object({
  claimId: z.string(),
  patientNationalIdRaw: z.string(),
  facilityId: z.string(),
  facilityName: z.string(),
  classCode: z.enum(["IMP", "AMB"]),
  primaryIcd10: z.string(),
  organChapter: z.string(),
  period: z.object({ start: z.string(), end: z.string() }),
  dispensedMedications: z.array(
    z.object({
      genericIngredient: z.string(),
      display: z.string(),
      dispensedOn: z.string(),
      daysSupply: z.number(),
    })
  ),
});

const ClaimRowSchema = z.object({
  bundle_json: z.string(),
  verdict: VerdictStatusSchema,
  verdict_note: z.string().nullable(),
  updated_at: z.string(),
});

const AuditRowSchema = z
  .object({
    id: z.number(),
    claim_id: z.string(),
    action: z.string(),
    actor_role: z.string(),
    actor_name: z.string(),
    verdict: z.string(),
    note: z.string(),
    risk_score: z.number(),
    tariff_usd: z.number(),
    timestamp_iso: z.string(),
  })
  .transform((row) =>
    AuditDecisionLogEntrySchema.parse({
      id: row.id,
      claimId: row.claim_id,
      action: row.action,
      actorRole: row.actor_role,
      actorName: row.actor_name,
      verdict: row.verdict,
      note: row.note,
      riskScore: row.risk_score,
      tariffUsd: row.tariff_usd,
      timestampIso: row.timestamp_iso,
    })
  );

const EventRowSchema = z
  .object({ id: z.number(), type: z.string(), claim_id: z.string().nullable(), at: z.string() })
  .transform((row) =>
    ServerEventSchema.parse({ id: row.id, type: row.type, claimId: row.claim_id, at: row.at })
  );

const CountRowSchema = z.object({ n: z.number() });

export interface ClaimRecord {
  bundle: ClaimBundle;
  verdict: VerdictStatus;
  verdictNote: string | null;
  updatedAt: string;
}

type NewAuditLogEntry = Omit<AuditDecisionLogEntry, "id" | "timestampIso">;

let connection: DatabaseSync | null = null;

function db(): DatabaseSync {
  if (connection) return connection;

  const path = process.env.CLAIMSMART_DB_PATH || DEFAULT_DB_PATH;
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const handle = new DatabaseSync(path);
  handle.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  handle.exec(SCHEMA_SQL);
  connection = handle;

  if (!readMeta("seeded_at")) {
    inTransaction(() => seedGoldenClaims(new Date().toISOString()));
  }
  return handle;
}

function inTransaction<T>(work: () => T): T {
  const handle = connection;
  if (!handle) throw new Error("Database is not open");
  handle.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    handle.exec("COMMIT");
    return result;
  } catch (error) {
    handle.exec("ROLLBACK");
    throw error;
  }
}

function readMeta(key: string): string | null {
  const row = db().prepare("SELECT value FROM sandbox_meta WHERE key = ?").get(key);
  return row ? z.object({ value: z.string() }).parse(row).value : null;
}

function insertAuditLog(entry: NewAuditLogEntry, timestampIso: string): AuditDecisionLogEntry {
  const row = db()
    .prepare(
      `INSERT INTO audit_log
        (claim_id, action, actor_role, actor_name, verdict, note, risk_score, tariff_usd, timestamp_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .get(
      entry.claimId,
      entry.action,
      entry.actorRole,
      entry.actorName,
      entry.verdict,
      entry.note,
      entry.riskScore,
      entry.tariffUsd,
      timestampIso
    );
  return AuditRowSchema.parse(row);
}

function insertEvent(type: ServerEventType, claimId: string | null, at: string): void {
  db().prepare("INSERT INTO events (type, claim_id, at) VALUES (?, ?, ?)").run(type, claimId, at);
}

/** Writes the deterministic 5-claim Golden Seed plus the historical cross-claim ledger. */
function seedGoldenClaims(seededAt: string): void {
  const handle = db();
  const insertHistorical = handle.prepare(
    "INSERT INTO historical_claims (claim_id, record_json) VALUES (?, ?)"
  );
  for (const record of HISTORICAL_CLAIM_LEDGER) {
    insertHistorical.run(record.claimId, JSON.stringify(record));
  }

  const insertClaim = handle.prepare(
    `INSERT INTO claims (claim_id, seed_order, bundle_json, verdict, verdict_note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  GOLDEN_CLAIM_BUNDLES.forEach((bundle, index) => {
    const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
    const fastTrack = report.tier.code === "FAST_TRACK";
    const verdict: VerdictStatus = fastTrack ? "APPROVED_FAST_TRACK" : "PENDING_REVIEW";
    insertClaim.run(
      bundle.claim.claimId,
      index,
      JSON.stringify(bundle),
      verdict,
      fastTrack ? "Auto-approved on fast-track." : null,
      SEED_SNAPSHOT_ISO
    );
    if (fastTrack) {
      const autoRoute = SEED_AUTO_ROUTE_NOTES[bundle.claim.claimId] ?? {
        note: `Auto-approved at risk ${report.totalScore}.`,
        timestampIso: SEED_SNAPSHOT_ISO,
      };
      insertAuditLog(
        {
          claimId: bundle.claim.claimId,
          action: "AUTO_ROUTED",
          actorRole: "system",
          actorName: "Rules engine",
          verdict,
          note: autoRoute.note,
          riskScore: report.totalScore,
          tariffUsd: bundle.claim.claimedTariffUsd,
        },
        autoRoute.timestampIso
      );
    }
  });

  handle
    .prepare("INSERT OR REPLACE INTO sandbox_meta (key, value) VALUES ('seeded_at', ?)")
    .run(seededAt);
}

function toClaimRecord(row: unknown): ClaimRecord {
  const parsed = ClaimRowSchema.parse(row);
  return {
    bundle: ClaimBundleSchema.parse(JSON.parse(parsed.bundle_json)),
    verdict: parsed.verdict,
    verdictNote: parsed.verdict_note,
    updatedAt: parsed.updated_at,
  };
}

export function listClaimRecords(): ClaimRecord[] {
  return db()
    .prepare("SELECT bundle_json, verdict, verdict_note, updated_at FROM claims ORDER BY seed_order")
    .all()
    .map(toClaimRecord);
}

export function findClaimRecord(claimId: string): ClaimRecord | null {
  const row = db()
    .prepare("SELECT bundle_json, verdict, verdict_note, updated_at FROM claims WHERE claim_id = ?")
    .get(claimId);
  return row ? toClaimRecord(row) : null;
}

export function listHistoricalLedger(): HistoricalClaimRecord[] {
  return db()
    .prepare("SELECT record_json FROM historical_claims ORDER BY claim_id")
    .all()
    .map((row) =>
      HistoricalClaimRecordSchema.parse(JSON.parse(z.object({ record_json: z.string() }).parse(row).record_json))
    );
}

/**
 * Atomically stores the claim's new bundle and verdict, appends one audit log entry,
 * and queues the SSE event, so readers never see a state change without its trail.
 */
export function commitClaimChange(change: {
  bundle: ClaimBundle;
  verdict: VerdictStatus;
  verdictNote: string;
  logEntry: NewAuditLogEntry;
  event: ServerEventType;
}): AuditDecisionLogEntry {
  db();
  return inTransaction(() => {
    const now = new Date().toISOString();
    const claimId = change.bundle.claim.claimId;
    const result = db()
      .prepare(
        "UPDATE claims SET bundle_json = ?, verdict = ?, verdict_note = ?, updated_at = ? WHERE claim_id = ?"
      )
      .run(JSON.stringify(change.bundle), change.verdict, change.verdictNote, now, claimId);
    if (result.changes !== 1) {
      throw new Error(`Claim ${claimId} is not in the sandbox store`);
    }
    const logEntry = insertAuditLog(change.logEntry, now);
    insertEvent(change.event, claimId, now);
    return logEntry;
  });
}

/** Newest entry first, matching the decision trail order in the UI. */
export function listAuditLog(filter: {
  claimId?: string;
  actorRole?: AuditDecisionLogEntry["actorRole"];
}): AuditDecisionLogEntry[] {
  return db()
    .prepare(
      `SELECT * FROM audit_log
       WHERE (:claimId IS NULL OR claim_id = :claimId)
         AND (:actorRole IS NULL OR actor_role = :actorRole)
       ORDER BY id DESC`
    )
    .all({ claimId: filter.claimId ?? null, actorRole: filter.actorRole ?? null })
    .map((row) => AuditRowSchema.parse(row));
}

export function countAuditLog(): number {
  return CountRowSchema.parse(db().prepare("SELECT COUNT(*) AS n FROM audit_log").get()).n;
}

export function getSeededAt(): string {
  db();
  return readMeta("seeded_at") ?? SEED_SNAPSHOT_ISO;
}

/** Drops all sandbox state (including the audit log) and rewrites the Golden Seed. */
export function resetToGoldenSeed(): { resetAt: string; claimCount: number } {
  db();
  return inTransaction(() => {
    const resetAt = new Date().toISOString();
    const handle = db();
    handle.exec("DROP TABLE IF EXISTS audit_log; DELETE FROM claims; DELETE FROM historical_claims;");
    handle.exec(SCHEMA_SQL);
    seedGoldenClaims(resetAt);
    insertEvent("demo.reset", null, resetAt);
    const claimCount = CountRowSchema.parse(handle.prepare("SELECT COUNT(*) AS n FROM claims").get()).n;
    return { resetAt, claimCount };
  });
}

export function listEventsAfter(cursor: number): ServerEvent[] {
  return db()
    .prepare("SELECT id, type, claim_id, at FROM events WHERE id > ? ORDER BY id LIMIT 128")
    .all(cursor)
    .map((row) => EventRowSchema.parse(row));
}

export function latestEventId(): number {
  return CountRowSchema.parse(db().prepare("SELECT COALESCE(MAX(id), 0) AS n FROM events").get()).n;
}
