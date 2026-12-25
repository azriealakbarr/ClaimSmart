# Step-by-Step Kiro Maturation Playbook (`T13` to `T18`)

> Run these 6 prompts **sequentially** in **Kiro** after opening the `ClaimSmart` repository.
> Because `.kiro/steering/claimsmart.md` is already pre-loaded, each prompt is tightly scoped so Kiro produces O2G-grade craft without wasting your 3,600 token budget.
> **Rule:** Let Kiro finish, run all 5 verification commands (`npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, `npm run build`), and commit cleanly before pasting the next stage prompt.

---

## Stage 1 (`T13`): De-Slop UI Copywriting & Build O2G Collapsible AppShell (`Area Landing` vs `Area Application`)

```text
Read AGENTS.md, docs/O2G-REFERENCES.md, docs/08-DESIGN.md, and docs/04-TODO.md (Task T13).
Inspect how O2G-Main structures operational web apps in https://github.com/O2G-Main/PANTARA-v1, https://github.com/O2G-Main/AquaSeq-front, and https://github.com/O2G-Main/kapandok.

Execute Task T13 end-to-end:
1. Eliminate the "AI-generated" feel in layout structure by strictly separating Area Landing (`/`) from Area Application (`/coder`, `/auditor`, `/fhir-inspector`):
   - Keep `/` in its own clean editorial layout (`src/app/(marketing)/page.tsx` or conditional shell).
   - Move `/coder`, `/auditor`, and `/fhir-inspector` into an operational Soft Op / 21st.dev-style collapsible left sidebar AppShell:
     * Desktop (>= 1200px): 264px expanded sidebar collapsing smoothly (200ms) into a 76px circular icon rail, with workspace main area reflowing cleanly.
     * Tablet (768-1199px): collapsed icon rail by default.
     * Mobile (< 768px): focus-trapped slide-over drawer with scrim, Escape key close, and 44px touch targets.
     * Top operational utility bar: concise page title + facility/shift context pill ("Metro General · Morning Shift · Snapshot 08:50"), Role Switcher pill ("HC · Hospital Coder" vs "PA · Payer Verifier"), Reset Seed action, Light/Dark toggle, and "Simulated FHIR Sandbox" badge.
2. Rewrite ALL UI microcopy across `/`, `/coder`, `/auditor`, and `/fhir-inspector` to eliminate "AI tutorial/explainer prose":
   - Delete meta-instructions like "Edit ICD-10 diagnoses below to test..." or "1. Pick a simulated claim bundle:".
   - Replace with terse, authentic clinical casemix & health-plan adjudication terminology (e.g., "Casemix Pre-Audit", "Substantiation Checklist", "Align to DRG-392 ($680)", "Risk index 0-100, not fraud probability").
   - Zero em-dashes, zero marketing buzzwords, zero dead buttons.
3. Verify `npm test`, `npm run typecheck`, `npm run lint`, `npx knip` (0 findings), and `npm run build`, then mark T13 ✅ Done in `docs/04-TODO.md` with proof.
```

---

## Stage 2 (`T14`): Crafted Editorial Landing (`/`) & O2G Brand Kit (`docs/brand/`)

```text
Read AGENTS.md, docs/O2G-REFERENCES.md (§1-2), docs/08-DESIGN.md, and docs/04-TODO.md (Task T14).
Reference the brand kit and landing craft of https://github.com/O2G-Main/kapandok (`docs/brand/PANDUAN-LOGO.md`), https://github.com/O2G-Main/Milkgraph (`docs/brand/final/`), and https://github.com/O2G-Main/PANTARA-v1 (`docs/DESIGN-RESOURCES.md`).

Execute Task T14 end-to-end:
1. Author a complete SVG brand & icon kit in `docs/brand/` and `public/` (`claimsmart-symbol.svg`, `claimsmart-horizontal.svg`, `favicon.svg`, `docs/brand/GUIDELINES.md`) using our geometric FHIR cross-check emblem in Clinical Deep Teal (`#0B5D5B`), never a red cross (Geneva/Red Cross legal protection). Wire `src/app/icon.svg` / metadata icons cleanly.
2. Elevate `/` (Area Landing, dial ENERGY 2 / RHYTHM 3 / MOTION 2) so it feels authored by a human design studio, not an AI template:
   - Refine typography hierarchy (Newsreader editorial display + Plus Jakarta Sans tabular figures + IBM Plex Mono FHIR tags), structural whitespace, and tactile interactive transitions on the Live Pre-Audit Dossier and 5-Resource FHIR R4 Pipeline strip.
   - Ensure `prefers-reduced-motion: reduce` disables non-essential motion cleanly and both Light and Dark modes pass WCAG AA contrast.
   - Keep only cited real-world benchmarks (HL7 FHIR R4, Kim, Je, Park & Lee 2021 South Korea HIRA DUR (Int J Qual Health Care 33(3):mzab118), WHO/OECD health-financing reports).
3. Run `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build`, then mark T14 ✅ Done in `docs/04-TODO.md`.
```

---

## Stage 3 (`T15`): Clinical Tables, Inverse Focal Banner & Interactive Evidence/Cross-Claim Graph

```text
Read AGENTS.md, docs/O2G-REFERENCES.md (§2.3), docs/01-PRD.md (§4-6), and docs/04-TODO.md (Task T15).
Reference how https://github.com/O2G-Main/Milkgraph (`/trace` & `/rencana`) and https://github.com/O2G-Main/AquaSeq-front (`.data-table` with mobile `data-label` cards) present dense operational evidence without repetitive boxy borders.

Execute Task T15 end-to-end:
1. Refactor `/coder` and `/auditor` visual hierarchy:
   - Place clean white clinical sheets (`--bg-surface`) over the warm stone canvas (`--bg-canvas`) instead of nesting heavy borders inside heavy borders.
   - Use exactly ONE high-contrast inverse focal summary card per workspace view for the active claim verdict & tariff variance.
   - Convert diagnosis lists, vital observations, DUR prescriptions, and the payer triage queue into structured responsive clinical data tables (`.data-table` that cleanly transforms into stacked `data-label` rows below `768px` with zero horizontal page overflow).
2. Build an interactive SVG **FHIR & Cross-Claim Evidence Graph** component in `/auditor` (modeled on MilkGraph's Evidence Graph, zero heavy unapproved dependencies unless needed):
   - Visually links `Pseudonym Token (sha256:...)` -> `Facility Encounters (Metro General vs Harbor Clinic overlap)` -> `Claimed ICD-10 / DRG` -> `FHIR Observations / Procedures / MedicationRequests`.
   - Clicking or focusing (`Tab`/`Enter`) an audit finding highlights its exact connected FHIR evidence nodes and edges (`opacity: 100%` accent vs `40%` background nodes).
3. Verify keyboard navigation, Light/Dark contrast, `375px / 768px / 1440px` layout, `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build`, then mark T15 ✅ Done in `docs/04-TODO.md`.
```

---

## Stage 4 (`T16`): Full Persistent Backend (`/api/v1/*`), Role Guard, CSV Export & Real-Time SSE

```text
Read AGENTS.md, docs/09-API-CONTRACT.md, docs/03-ARCHITECTURE.md, and docs/04-TODO.md (Task T16).
Reference the backend contract & SSE architecture in https://github.com/O2G-Main/Milkgraph (`docs/04-API-CONTRACT.md`, `docs/05-INTEGRASI-FE-BE.md`), https://github.com/O2G-Main/kapandok (`api/app/`), and https://github.com/O2G-Main/AquaSeq-back.

Execute Task T16 end-to-end (using built-in Node.js modules; note Node v22+/v26 includes built-in `node:sqlite` or deterministic atomic JSON/file-backed repository with in-memory test isolation, requiring zero native C++ build friction):
1. Implement a clean server persistence & repository layer (`src/lib/server/db.ts` + deterministic seed from `GOLDEN_CLAIM_BUNDLES` and `HISTORICAL_CLAIM_LEDGER`) with append-only audit logging.
2. Implement all `/api/v1/*` Route Handlers specified in `docs/09-API-CONTRACT.md` with strict Zod request/response validation and standard `{ success, data, error }` envelopes:
   - `GET /api/v1/meta`
   - `GET /api/v1/session` & `POST /api/v1/session/role` (`httpOnly` cookie + `X-Demo-Role` header fallback)
   - `GET /api/v1/claims` (filtering by `tier`, `status`, `q` + computed queue metrics)
   - `GET /api/v1/claims/[claimId]` & `PUT /api/v1/claims/[claimId]` (role-checked: `coder` or `admin`)
   - `POST /api/v1/claims/preview` (stateless evaluation + optional Gemini structured extractor fallback)
   - `POST /api/v1/claims/[claimId]/verdict` (role-checked: returns `403 FORBIDDEN` if active role is `coder`!)
   - `GET /api/v1/audit-logs` & `GET /api/v1/audit-logs.csv` (RFC-compliant CSV download)
   - `POST /api/v1/demo/reset` (restores deterministic 5-claim Golden Seed)
   - `GET /api/v1/events` (Server-Sent Events broadcasting `claim.submitted`, `claim.adjudicated`, `demo.reset`)
3. Write comprehensive Vitest backend & contract tests (`src/lib/server/__tests__/api-v1.test.ts`) covering CRUD flow, `403` role enforcement, append-only audit trail, CSV export, and golden scenario score invariance.
4. Run `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build`, then mark T16 ✅ Done in `docs/04-TODO.md`.
```

---

## Stage 5 (`T17`): Frontend <-> Backend Dual-Mode (`mock|api`) Integration & Live Two-Tab SSE Sync

```text
Read AGENTS.md, docs/09-API-CONTRACT.md, docs/O2G-REFERENCES.md (§2.4), and docs/04-TODO.md (Task T17).
Reference https://github.com/O2G-Main/Milkgraph (`docs/05-INTEGRASI-FE-BE.md` §4-7) and https://github.com/O2G-Main/AquaSeq-front (`mock` vs `live` adapter pattern).

Execute Task T17 end-to-end:
1. Refactor `src/lib/demo/store.tsx` / data hooks to support `NEXT_PUBLIC_DATA_MODE=api|mock` (defaulting to `api` against `/api/v1/*`, while keeping `mock` 100% functional for static/offline fallback):
   - Subscribe to `EventSource("/api/v1/events")` in `api` mode so when Tab A (`/coder`) aligns or submits `CLM-2026-0104`, Tab B (`/auditor`) updates its queue, metrics, and decision trail live without browser reload.
   - Wire Role Switcher in the AppShell top bar to `/api/v1/session/role` (and surface clear `403` permission notice if a user in `HC · Coder` role attempts to submit a Tier 2 Payer Verdict in `/auditor`, with 1-click role switch).
   - Wire the `Export Audit CSV` button in `/auditor` to `/api/v1/audit-logs.csv` and `Reset Seed` to `POST /api/v1/demo/reset`.
   - Ensure complete Loading, Empty, and Error states across every view.
2. Add end-to-end integration tests verifying the 10-step Golden Demo Script across `coder` -> `auditor` -> `reset`.
3. Run `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build`, then mark T17 ✅ Done in `docs/04-TODO.md`.
```

---

## Stage 6 (`T18`): Final O2G Repository Organization, Runbook, Jury Defense Kit & Release Polish

```text
Read AGENTS.md, docs/O2G-REFERENCES.md, docs/05-PITCH.md, README.md, and docs/04-TODO.md (Task T18).
Reference the final repository presentation of https://github.com/O2G-Main/kapandok, https://github.com/O2G-Main/Progressio (`docs/demo-runbook.md`), and https://github.com/O2G-Main/AquaSeq-Explaination (`docs/05_KILLER_QA_DEFENSE_JURI.md`).

Execute Task T18 end-to-end to make the GitHub repository look indistinguishable in structure and rigor from a national champion O2G repository:
1. Create `docs/DEMO-RUNBOOK.md` (modeled on `Progressio/docs/demo-runbook.md`): clean cold-start setup, two-tab live SSE demo rehearsal checklist, role-guard test step, offline `mock` fallback instructions, and reset procedure.
2. Expand `docs/05-PITCH.md` (or `docs/JUDGE-QA-DEFENSE.md` modeled on `AquaSeq-Explaination`) with:
   - Exact 180-second GenHacks video script synced 1:1 with the final UI labels and numbers.
   - Zero-jargon clinical & FHIR glossary for non-medical judges.
   - 8 Tough Judge Q&A defenses (Clinical Medical Director, Enterprise Architect, Healthcare Privacy Counsel, Venture/Impact Judge) with honest TRL boundaries and academic citations.
3. Audit the entire repository tree for cleanliness:
   - Verify `.github/workflows/ci.yml` matches all scripts in `package.json`.
   - Update `README.md` and `PRODUCT.md` with final route screenshots/diagrams, exact verification badge table, complete directory map, and full open-source/academic credits required by GenHacks.
   - Scan every file in `src/` and `docs/` to guarantee 0 em-dashes, 0 fabricated claims, 0 `console.log`, 0 `any`, and 0 unused files (`npx knip`).
4. Run the full verification gate (`npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, `npm run build`), mark T18 ✅ Done in `docs/04-TODO.md`, and prepare clean Conventional Commits ready for `git push`.
```
