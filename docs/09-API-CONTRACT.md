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
