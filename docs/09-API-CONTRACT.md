# 09 - API CONTRACT: Frontend <-> Backend (`/api/v1`)

> Canonical contract for maturing ClaimSmart from client-only state into a full dual-mode (`NEXT_PUBLIC_DATA_MODE=mock|api`) persistent application modeled on `Milkgraph/docs/04-API-CONTRACT.md` and `AquaSeq-front/docs/09-API-KONTRAK.md`.

## 1. General Conventions
- **Base Path:** `/api/v1`
- **Response Envelope:**
  - Success: `{ "success": true, "data": { ... }, "error": null }`
  - Failure: `{ "success": false, "data": null, "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { ... } } }`
- **Error Codes:** `BAD_REQUEST`, `VALIDATION_ERROR`, `UNAUTHORIZED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `UNPROCESSABLE` (`422`), `INTERNAL` (`500`).
- **Role Enforcement:** Active role (`coder` | `auditor` | `admin`) is stored in an `httpOnly; SameSite=Lax` session cookie (with `X-Demo-Role` header support in local demo tests). Tier 2 adjudication endpoints require `auditor` or `admin` (`403 FORBIDDEN` for `coder`).
- **Validation:** Every request and response payload is parsed through Zod schemas in `src/lib/fhir/schemas.ts` and `src/lib/api/schemas.ts`.

## 2. Endpoints

| Method | Path | Role | Purpose | Request / Query | Response `data` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/meta` | all | Engine version, active snapshot timestamp, Gemini availability, queue counts | `?facilityId=` | `{ engineVersion, snapshotLabel, geminiConfigured, counts }` |
| `GET` | `/api/v1/session` | all | Current active operator profile & role | - | `{ actorName, role, facilityId, facilityName }` |
| `POST` | `/api/v1/session/role` | all | Switch demo operator role (`coder` / `auditor`) | `{ role }` | `{ actorName, role, facilityId, facilityName }` |
| `GET` | `/api/v1/claims` | all | List audited claim bundles with server-computed risk scores & verdicts | `?tier=&status=&q=` | `{ items: AuditedClaimSummary[], metrics: QueueMetrics }` |
| `GET` | `/api/v1/claims/[claimId]` | all | Full FHIR R4 bundle + `ExplainableAuditReport` + claim audit history | - | `{ bundle, report, verdict, history }` |
| `POST` | `/api/v1/claims/preview` | all | Stateless real-time pre-audit & DUR evaluation (< 50 ms, writes nothing) | `{ bundle, useGeminiExtractor? }` | `{ report }` |
| `PUT` | `/api/v1/claims/[claimId]` | `coder`, `admin` | Save edited FHIR R4 bundle & submit to payer queue (appends audit log + emits SSE `claim.submitted`) | `{ bundle, coderNote? }` | `{ bundle, report, verdict, logEntry }` |
| `POST` | `/api/v1/claims/[claimId]/verdict` | `auditor`, `admin` | Record Tier 2 adjudication decision (`APPROVED_BY_AUDITOR`, `ADJUSTED_TO_BASE_DRG`, `ADDENDUM_REQUESTED`) + emit SSE `claim.adjudicated` | `{ verdict, note }` | `{ claimId, verdict, updatedTariffUsd, logEntry }` |
| `GET` | `/api/v1/audit-logs` | all | Append-only immutable decision & submission trail | `?claimId=&actorRole=` | `{ items: AuditDecisionLogEntry[] }` |
| `GET` | `/api/v1/audit-logs.csv` | `auditor`, `admin` | Downloadable CSV export of adjudication trail | - | `text/csv` attachment |
| `GET` | `/api/v1/events` | all | Server-Sent Events (SSE) stream for live two-tab synchronization (`claim.submitted`, `claim.adjudicated`, `demo.reset`) | - | `text/event-stream` |
| `POST` | `/api/v1/demo/reset` | all | Reset persistent sandbox DB back to deterministic 5-claim Golden Seed | - | `{ resetAt, claimCount: 5 }` |

## 3. Invariants & Contract Testing
- **Server Authority:** In `api` mode, UI components display scores, tariff variance, DUR alerts, and pseudonym tokens strictly from `/api/v1/*` responses.
- **Append-Only Audit Trail:** Verdict corrections append a new `AuditDecisionLogEntry` with monotonically increasing IDs; existing entries are never mutated or deleted (except via `/api/v1/demo/reset`).
- **Two-Tab Real-Time Sync:** When Tab A (`/coder`) submits or aligns `CLM-2026-0104`, Tab B (`/auditor`) receives `event: claim.submitted` over SSE and refreshes `/api/v1/claims` automatically without browser reload.

## 4. Implementation Notes (T16)
- **Code map:** Zod request/response schemas in `src/lib/api/schemas.ts`; persistence in `src/lib/server/db.ts`; engine-backed claim service in `src/lib/server/claims.ts`; envelopes and error mapping in `src/lib/server/http.ts`; role resolution in `src/lib/server/session.ts`; CSV in `src/lib/server/csv.ts`; SSE in `src/lib/server/events.ts`; routes in `src/app/api/v1/**/route.ts`. Contract tests: `src/lib/server/__tests__/api-v1.test.ts`.
- **Store:** built-in `node:sqlite` (Node >= 22.13, no native build). File path from `CLAIMSMART_DB_PATH` (default `.data/claimsmart.sqlite`, git-ignored); Vitest runs on `:memory:`. First open seeds the 5 Golden bundles and `HISTORICAL_CLAIM_LEDGER`. Serverless hosts with a read-only filesystem need `CLAIMSMART_DB_PATH` pointed at a writable path (for example `/tmp/claimsmart.sqlite`), and that state is per instance.
- **Append-only:** SQLite triggers abort any `UPDATE` or `DELETE` on `audit_log`. Only `POST /api/v1/demo/reset` drops and recreates the table, so log IDs restart at `1` after a reset. Every write runs in one transaction: claim row, audit entry, and SSE event.
- **Roles:** cookie `claimsmart_role` (`httpOnly`, `SameSite=Lax`, `Secure` on HTTPS, 12 h) wins over the `X-Demo-Role` header. No role means `coder` (least privilege). An unknown role value returns `401 UNAUTHORIZED`. `POST /session/role` accepts `coder`, `auditor`, or `admin`.
- **Status codes:** malformed JSON `400 BAD_REQUEST`; schema failures `400 VALIDATION_ERROR` with `fields` keyed by dotted path; path/body `claimId` mismatch on `PUT` is `422 UNPROCESSABLE`; unknown claim `404 NOT_FOUND`. Unexpected errors return `500 INTERNAL` without internals.
- **Shapes:** `AuditDecisionLogEntry = { id: number, claimId, action: AUTO_ROUTED | SUBMITTED | ADJUDICATED, actorRole: coder | auditor | admin | system, actorName, verdict, note, riskScore, tariffUsd, timestampIso }`. `GET /meta` also returns `seededAt`. `GET /claims` `metrics` always cover the whole queue; `items` honor `tier`, `status`, and `q` (claim ID, facility, ICD-10 code or display). `GET /audit-logs` is newest first.
- **Verdicts:** `PUT /claims/[claimId]` re-audits the bundle and routes it to `APPROVED_FAST_TRACK` (score < 20) or `PENDING_REVIEW`. `ADJUSTED_TO_BASE_DRG` rewrites the claim header to `baseDrgCode` / `baseTariffUsd`. An empty `note` defaults to the verdict label. Repeat verdicts are allowed and append corrections.
- **CSV:** UTF-8 BOM, CRLF rows, header row, RFC 4180 quoting, oldest first. Cells starting with `=`, `+`, `-`, `@`, tab, or CR get a leading apostrophe (CSV injection guard).
- **SSE:** events persist in an `events` table that survives resets; the stream polls it every 500 ms, so tabs served by different workers stay in sync. Frames are `id:` / `event:` / `data: { id, type, claimId, at }`, with `retry: 1500` and a 15 s heartbeat comment. Send `Last-Event-ID` to replay missed events.
