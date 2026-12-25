# ClaimSmart Local Demo Runbook

This runbook drives the GenHacks demo on synthetic data only. Every patient, encounter, facility, DRG tariff, and national ID comes from `src/lib/demo/scenarios.ts` and is labeled `Simulated FHIR Sandbox` in the UI. Nothing here calls a paid service: Gemini stays off unless you set `GEMINI_API_KEY`, and the default build never contacts it.

In `api` mode (the default), the server keeps state in a disposable SQLite file (`.data/claimsmart.sqlite`, git-ignored). In `mock` mode, the browser keeps state in `localStorage` and the server is only a static file host. Both modes start from the same 5-claim Golden Seed.

## Prerequisites

- Node.js `>= 22.13` (the `api` mode uses the built-in `node:sqlite` module). CI runs Node 22.
- npm, a Chromium-based browser or Firefox, and `curl` for the optional checks.
- Network access for `npm ci` and for the first `npm run build`. `next/font` downloads Newsreader, Plus Jakarta Sans, and IBM Plex Mono from Google Fonts at build time. After a successful build, the demo itself runs without network.

Run every command from the repository root.

## Clean start (`api` mode, two-tab live sync)

1. Install the locked dependencies and remove any earlier sandbox state:

   ```sh
   npm ci
   rm -rf .data .next
   ```

2. Build and start the production server. Use the production server for the demo; `npm run dev` compiles each route on first visit and makes the first click slow.

   ```sh
   npm run build
   npm start
   ```

   Wait for `Ready` on `http://localhost:3000`. The first request creates `.data/claimsmart.sqlite` and writes the Golden Seed.

3. Confirm the seed before you open the browser:

   ```sh
   curl -s http://localhost:3000/api/v1/meta
   ```

   Expected: `"claims":5`, `"byTier":{"FAST_TRACK":2,"TIER_1_CODER_WARNING":0,"TIER_2_AUDITOR_FLAG":3}`, `"pendingReview":3`, `"auditLogEntries":2`, and `"geminiConfigured":false` when no key is set.

4. Open two tabs in the **same browser window** (they must share one role cookie):
   - Tab A: `http://localhost:3000/coder?claim=CLM-2026-0104`
   - Tab B: `http://localhost:3000/auditor`

   Both top bars show `Metro General · Morning Shift · Snapshot 08:50`, `Simulated FHIR Sandbox`, `Live` (connected to `/api/v1/events`), and the role pill `HC · Hospital Coder`.

## Rehearsal checklist

Tick each line during the rehearsal. The numbers come from a recorded run of this exact path on the production build (`next start`, Chromium, 1440 px, 2026-12-25).

| # | Tab | Action | Expected result |
| :--- | :--- | :--- | :--- |
| 1 | A | Read the inverse result card for `CLM-2026-0104`. | `84 / 100`, `Payer review`, `Scored by /api/v1`. Billed `DRG-391-MCC $2,140`, Base `DRG-392 $680`, Variance `+$1,460`. Sub-scores Clinical code `84`, Cross-claim `0`, DUR `0`. |
| 2 | A | Scroll to **Substantiation checklist**. | Five `R57.1` lines marked `MISSING`: systolic `118 mmHg`, MAP `90 mmHg`, heart rate `84 bpm`, lactate `1.1 mmol/L`, and no IV bolus or vasopressor `Procedure`. |
| 3 | B | Read the queue header before any change. | Claims in queue `5`, Fast-track `2 / 5`, Payer review `3`, Tariff variance at risk `$1,460`. Decision log `2 of 2 · append-only`. |
| 4 | A | Click **Align to DRG-392 ($680)**. | The server preview re-scores to `0 / 100`, `Fast-track`, Variance `$0`, `Findings (0)`. No write happens yet: Tab B does not change. |
| 5 | A | Click **Submit to payer**. | The claim is routed to fast-track. |
| 6 | B | Watch Tab B without reloading. | Within about half a second (381 ms click-to-DOM in the recorded run): Fast-track `3 / 5`, Payer review `2`, Tariff variance at risk `$0`, row `CLM-2026-0104` shows `Auto-approved`, and a new log entry `HC · Hospital Coder · Auto-approved · Submitted at risk 0: fast-track.` (`3 of 3`). |
| 7 | B | Select row `CLM-2026-0109`. | `92 / 100 RISK`, `Payer review`. Cross-facility encounters on token `sha256:f3c6906e...28cd6e`: Metro General Hospital `2026-12-18 to 2026-12-21` and Harbor Regional Clinic (`CLM-2026-0088`, paid history) `2026-12-19 to 2026-12-22`, both `Inpatient overlap`. DUR alert: Atorvastatin 20 mg, `Therapeutic duplication`, `21 days of active remaining supply`. Evidence trail `+60` overlap and `+32` duplicate. |
| 8 | B | In the evidence graph, Tab onto the overlap finding. | The token, both facility encounters, and their 2 edges stay lit; other nodes dim. **Show all paths** restores the full graph. |

### Role-guard step

| # | Tab | Action | Expected result |
| :--- | :--- | :--- | :--- |
| 9 | B | Still as `HC · Hospital Coder`, choose Decision **Request clinical addendum**, enter a rationale (for example `Overlap with CLM-2026-0088 at Harbor Regional Clinic. Request admission and discharge notes.`), and click **Record decision**. | The server answers `403`. The form shows `403 FORBIDDEN · Only a payer verifier or sandbox administrator can record a Tier 2 verdict.` and nothing is logged. |
| 10 | B | Click **Switch to PA · Payer Verifier**, then **Record decision** again. | Log entry `PA · Payer Verifier · Addendum requested` with your rationale (`4 of 4`). |
| 11 | A | Focus Tab A. | The role pill reads `PA · Payer Verifier` (the cookie is shared; tabs reload the session on focus). |
| 12 | B | Click **Export audit CSV**. | Downloads `claimsmart-audit-log-<date>.csv` with a header and 4 rows, oldest first: 2 `AUTO_ROUTED` seed rows, the `SUBMITTED` row for `CLM-2026-0104` at `680.00`, and the `ADJUDICATED` / `ADDENDUM_REQUESTED` row for `CLM-2026-0109`. As `HC`, the export returns the same `403` notice with a switch button. |

The same guard holds without the UI:

```sh
curl -s -X POST http://localhost:3000/api/v1/claims/CLM-2026-0109/verdict \
  -H 'Content-Type: application/json' -H 'X-Demo-Role: coder' \
  -d '{"verdict":"APPROVED_BY_AUDITOR","note":"rehearsal"}'
# {"success":false,"data":null,"error":{"code":"FORBIDDEN","message":"Only a payer verifier or sandbox administrator can record a Tier 2 verdict."}}

curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/api/v1/audit-logs.csv
# 403 (no cookie means coder, the least-privileged role)
```

### Optional extra paths

- `/coder?claim=CLM-2026-0115`: `63 / 100`, DUR `+35` for `WARFARIN + KETOROLAC` and `+28` for a 3-day split readmission. **Hold ketorolac** re-scores to `28 / 100`, `Coder hold`, because the readmission finding remains.
- `/fhir-inspector`: the `0104` sample reports `Schema valid · 8 rules evaluated` and `Payer review · 84/100`. **Malformed sample** then **Validate and audit** reports `Schema rejected · 8 issues` with one line per field path. The pseudonymization panel shows the token `sha256:f3c6906e...28cd6e` and `Paid-history matches 1` for the sample ID.

## Offline `mock` fallback

Use this when the venue network or the server process is unreliable. The engine runs in the browser, so scores, findings, the 403 guard, CSV export, and reset behave the same, and the page makes no `/api` requests.

```sh
NEXT_PUBLIC_DATA_MODE=mock npm run build
npm start
```

`NEXT_PUBLIC_DATA_MODE` is read at build time, so rebuild to switch modes. In `mock` mode:

- State lives in `localStorage` under `claimsmart_sandbox_v3`. Tabs sync through the browser `storage` event instead of the event poll. Open both tabs in the same browser profile.
- The role also lives in `localStorage` and survives reloads.
- The top bar shows `Offline mock` instead of `Live`, and the result card says `Scored by the local engine` instead of `Scored by /api/v1`. Do not narrate "the server re-scored it" in this mode.
- Any static host can serve this build; `npm start` is the simplest.

Rebuild without the variable (or with `NEXT_PUBLIC_DATA_MODE=api`) to return to the server-backed demo.

## Shutdown and reset

- **Between rehearsals:** click **Reset seed** in the top bar of either tab. Both tabs return to the seed (`CLM-2026-0104` at `84`, Fast-track `2 / 5`, Tariff variance at risk `$1,460`, log `2 of 2`). From a terminal: `curl -s -X POST http://localhost:3000/api/v1/demo/reset` returns `{"resetAt":"...","claimCount":5}`.
- **Log IDs restart at 1 after a reset.** The append-only triggers block `UPDATE` and `DELETE` on `audit_log`; only the reset endpoint drops and recreates the table.
- **Full wipe (`api`):** stop the server with `Ctrl+C`, run `rm -rf .data`, and start again. The next request re-seeds.
- **Full wipe (`mock`):** click **Reset seed**, or clear site data for `localhost:3000` in the browser.
- **Role:** after a reset the role cookie stays as it was. Switch back to `HC · Hospital Coder` before the next take so step 9 shows the `403`.
- **Throwaway database:** `CLAIMSMART_DB_PATH=:memory: npm start` keeps everything in process memory and loses it on exit. Use `/tmp/claimsmart.sqlite` on hosts with a read-only project directory.

## Test evidence boundaries

- `npm test` runs 124 Vitest tests. `src/lib/data/__tests__/golden-demo.test.ts` runs the 10-step Golden Demo Script against both adapters; the `api` run calls the real route handlers, SQLite, and the event poll with two simulated tabs on one cookie jar. These tests prove the contract and the numbers above. They do not render the UI.
- Browser behavior (live update timing, the 403 notice, the evidence graph, responsive layouts, contrast) was checked by hand and by throwaway Playwright scripts against the production build. Those results are recorded in `docs/04-TODO.md` (T13 to T18). Playwright is not a project dependency, so CI does not repeat them.
- The screenshots in `docs/mockup/` come from the recorded run of this checklist at 1440 px with device scale factor 2.
- Engine timing quoted in docs comes from one machine (Intel Xeon Platinum 8488C, Node 24): median 0.015 ms per golden claim in a 2,000-iteration loop, and a 3.4 ms median `POST /api/v1/claims/preview` round trip on loopback. These are not throughput or production latency figures.
- Scores and thresholds are sandbox rules for synthetic claims. They have not been validated on real claims or by a clinical coding committee. See `docs/05-PITCH.md` §4 for the TRL boundary.
