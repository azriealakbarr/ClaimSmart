<img src="public/claimsmart-symbol.svg" width="64" height="64" alt="ClaimSmart logo">

# ClaimSmart

**Check the clinical evidence behind a hospital claim before the money moves.**

ClaimSmart reads the HL7 FHIR R4 record behind each claim and tests the billed ICD-10 and DRG severity against recorded vitals, labs, procedures, and the discharge note. In the same pass it looks for the same patient billed at two hospitals at once and for conflicting or duplicate prescriptions. Clean claims go straight to payment. Weak claims go back to the hospital coder with the exact FHIR resource that failed, or to a payer reviewer with an evidence trail. No claim is denied automatically.

[![ClaimSmart CI](https://github.com/azriealakbarr/ClaimSmart/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/azriealakbarr/ClaimSmart/actions/workflows/ci.yml)

**[Live demo](https://claimsmart-drab.vercel.app/)** · [Quick start](#quick-start) · [Try the golden demo](#try-the-golden-demo) · [Demo runbook](docs/DEMO-RUNBOOK.md) · [Video script & judge Q&A](docs/05-PITCH.md) · [API contract](docs/09-API-CONTRACT.md)

> **GenHacks 2026**, Healthcare & Environmental track. Every patient, encounter, facility, DRG tariff, and national ID in this repository is synthetic and labeled `Simulated FHIR Sandbox` in the UI. No real patient data is stored or processed.

![Casemix Pre-Audit for CLM-2026-0104: risk 84 of 100, billed DRG-391-MCC $2,140 against base DRG-392 $680](docs/mockup/02-coder-0104-before-1440@2x.png)

## Quick start

Node.js `>= 22.13` and npm. No database server, Docker, or API key is needed.

```sh
git clone https://github.com/azriealakbarr/ClaimSmart.git
cd ClaimSmart
npm ci
npm run build
npm start
```

Open `http://localhost:3000`. The first request creates a disposable SQLite file at `.data/claimsmart.sqlite` and loads the 5-claim Golden Seed. `npm run dev` also works but compiles each route on first visit.

## Try the golden demo

Open Tab A at [`/coder?claim=CLM-2026-0104`](http://localhost:3000/coder?claim=CLM-2026-0104) and Tab B at [`/auditor`](http://localhost:3000/auditor) in the same browser window.

| Step | Where | What you see |
| :--- | :--- | :--- |
| 1 | Tab A | `CLM-2026-0104` scores `84 / 100` (`Payer review`). The claim bills `DRG-391-MCC $2,140` for hypovolemic shock (`R57.1`), but the chart has systolic `118 mmHg`, MAP `90 mmHg`, lactate `1.1 mmol/L`, and no fluid bolus. Base `DRG-392` is `$680`, so the variance is `+$1,460`. |
| 2 | Tab A | **Align to DRG-392 ($680)** re-scores to `0 / 100` (`Fast-track`). **Submit to payer** saves it. |
| 3 | Tab B | Without a reload, the queue moves to Fast-track `3 / 5`, Payer review `2`, Tariff variance at risk `$0`, and logs `HC · Hospital Coder · Auto-approved`. |
| 4 | Tab B | `CLM-2026-0109` scores `92`: the same pseudonymized patient is inpatient at Metro General Hospital (`2026-12-18 to 2026-12-21`) and Harbor Regional Clinic (`2026-12-19 to 2026-12-22`), plus an atorvastatin refill with `21 days` of an earlier fill left. |
| 5 | Tab B | **Record decision** as the hospital coder returns `403 FORBIDDEN`. **Switch to PA · Payer Verifier**, record again, then **Export audit CSV**. |
| 6 | Either | **Reset seed** returns both tabs to the start. |

The full rehearsal checklist, curl checks, offline fallback, and reset procedure are in [`docs/DEMO-RUNBOOK.md`](docs/DEMO-RUNBOOK.md).

## Screens

Captured on 2026-12-25 from the production build (`npm run build && npm start`, `api` mode, fresh Golden Seed) at 1440 x 900, device scale factor 2, Light theme, following the [`docs/DEMO-RUNBOOK.md`](docs/DEMO-RUNBOOK.md) rehearsal path.

| Route | Screen |
| :--- | :--- |
| `/` Overview: hero headline and the Living Claim Folio for `CLM-2026-0104` | [![Landing](docs/mockup/01-landing-1440@2x.png)](docs/mockup/01-landing-1440@2x.png) |
| `/coder` Casemix Pre-Audit after **Align to DRG-392 ($680)** | [![Coder aligned](docs/mockup/03-coder-0104-aligned-1440@2x.png)](docs/mockup/03-coder-0104-aligned-1440@2x.png) |
| `/auditor` Adjudication Queue KPIs and triage queue after the live update from Tab A | [![Auditor live update](docs/mockup/04-auditor-live-update-1440@2x.png)](docs/mockup/04-auditor-live-update-1440@2x.png) |
| `/auditor` role guard: `403 FORBIDDEN` with one-click role switch | [![Role guard](docs/mockup/05-auditor-403-role-guard-1440@2x.png)](docs/mockup/05-auditor-403-role-guard-1440@2x.png) |
| `/auditor` FHIR and cross-claim evidence graph for `CLM-2026-0109` | [![Evidence graph](docs/mockup/06-auditor-evidence-graph-1440@2x.png)](docs/mockup/06-auditor-evidence-graph-1440@2x.png) |
| `/fhir-inspector` schema validation and salted SHA-256 pseudonymization | [![FHIR Inspector](docs/mockup/07-fhir-inspector-1440@2x.png)](docs/mockup/07-fhir-inspector-1440@2x.png) |

## How it works

```mermaid
flowchart LR
    subgraph Input["HL7 FHIR R4 bundle"]
        F1["Composition<br/>discharge summary"]
        F2["Observation + Procedure<br/>vitals, labs, interventions"]
        F3["Condition + claim header<br/>ICD-10, DRG, tariff"]
        F4["MedicationRequest<br/>prescriptions"]
    end

    P["Privacy gate<br/>salted SHA-256 patient token"]

    subgraph Engine["Deterministic rules (src/lib/engine)"]
        E0["Clinical lexicon<br/>optional Gemini extraction"]
        E1["Module 1<br/>clinical-code evidence matcher"]
        E2["Module 2<br/>cross-claim overlap and duplicate episodes"]
        E3["Module 3<br/>HIRA-style DUR"]
        AGG["Risk index 0-100<br/>with FHIR evidence trail"]
    end

    subgraph Route["Two-tier human review"]
        G0["0-19 Fast-track"]
        G1["20-59 Coder hold (Tier 1)"]
        G2["60-100 Payer review (Tier 2)"]
    end

    F1 --> E0 --> E1
    F2 --> E1
    F3 --> E1
    F3 --> P --> E2
    F4 --> E3
    P --> E3
    E1 --> AGG
    E2 --> AGG
    E3 --> AGG
    AGG --> G0
    AGG --> G1
    AGG --> G2
```

- **Module 1, `code-matcher.ts`:** checks each high-severity diagnosis against its rubric in `src/lib/demo/knowledge-base.ts` (objective markers in `Observation`, a required `Procedure`, contradicting phrases in the `Composition`), flags readmissions within 7 days in the same organ chapter as possible unbundling, and computes the tariff variance and a one-click alignment.
- **Module 2, `cross-claim.ts`:** matches salted SHA-256 patient tokens against paid history to find inpatient stays at two facilities on overlapping dates and repeat billing of the same episode.
- **Module 3, `dur-engine.ts`:** checks each `MedicationRequest` for duplicate active supply across facilities (more than 5 days left), 30-day quotas, daily dose limits, and the interaction pairs in the sandbox formulary. Modeled on South Korea's nationwide HIRA DUR program (Kim et al., 2021).
- **Language models** are optional and bounded: a Gemini Flash model (`gemini-3.8-flash`, falling back to `gemini-3.5-flash-lite`; `GEMINI_MODEL` replaces the primary) may extract facts from the discharge note when `GEMINI_API_KEY` is set. Its output is Zod-validated, and scoring never depends on it. See [`docs/AI-PRIMITIVES.md`](docs/AI-PRIMITIVES.md).

The risk index is a sum of rule penalties capped at 100. It ranks claims for human review; it is not a fraud probability.

## Golden sandbox scenarios

Source: `src/lib/demo/scenarios.ts`. The scores are asserted by `npm test`.

| Claim | Scenario | Findings (penalty) | Seed score | After the suggested fix |
| :--- | :--- | :--- | :--- | :--- |
| `CLM-2026-0104` | Gastroenteritis (`A09`) billed with hypovolemic shock (`R57.1`), `DRG-391-MCC $2,140` vs `DRG-392 $680` | Unsubstantiated severity upgrade, 0 of 5 markers met (+84) | `84` Payer review | **Align to DRG-392 ($680)**: `0` Fast-track |
| `CLM-2026-0109` | Hypertension and dyslipidemia stay (`I10`, `E78.5`) at Metro General Hospital | Inpatient overlap with paid claim `CLM-2026-0088` at Harbor Regional Clinic (+60); atorvastatin duplicate with 21 days left (+32) | `92` Payer review | No automatic fix; stays with the payer reviewer |
| `CLM-2026-0115` | Knee osteoarthritis (`M17.1`) at St. Luke Orthopedic Center, readmitted 3 days after `CLM-2026-0094` | Warfarin + ketorolac interaction (+35); 3-day split readmission (+28) | `63` Payer review | **Hold ketorolac**: `28` Coder hold |
| `CLM-2026-0121` | Pneumonia (`J18.9`) with fever 38.9 C, WBC 14.8, chest radiograph | None | `0` Fast-track | Auto-approved |
| `CLM-2026-0124` | Type 2 diabetes follow-up (`E11.9`) within the 30-day metformin quota | None | `0` Fast-track | Auto-approved |

## Data modes

| Mode | When to use it | Where state lives | Tab sync |
| :--- | :--- | :--- | :--- |
| `api` (default) | The real demo: server scoring, role guard, CSV, live sync | SQLite via built-in `node:sqlite` (`CLAIMSMART_DB_PATH`, default `.data/claimsmart.sqlite`) | Short JSON polls of `GET /api/v1/events` |
| `mock` | Offline fallback or static hosting | Browser `localStorage` (`claimsmart_sandbox_v3`) | Browser `storage` event |

`NEXT_PUBLIC_DATA_MODE` is read at build time: `NEXT_PUBLIC_DATA_MODE=mock npm run build`. Both modes run the same engine, seed, log IDs, `403` messages, and CSV format, and a parity test checks that they serve identical seed snapshots. Copy `.env.example` to `.env.local` to set `GEMINI_API_KEY` or `CLAIMSMART_DB_PATH`.

## Verification

Every gate below runs in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on each push to `main` and `feat/**` and on pull requests to `main`, on Node 22.

| Gate | Command | Result on 2026-12-25 |
| :--- | :--- | :--- |
| Unit, contract, and golden demo tests | `npm test` | 165 of 165 passed in 14 files |
| Strict TypeScript | `npm run typecheck` | exit 0 |
| ESLint (`next/core-web-vitals`, `next/typescript`) | `npm run lint` | exit 0, 0 warnings |
| Unused files, exports, and dependencies | `npx knip` | 0 findings |
| Production build | `npm run build` | 4 pages (`/`, `/coder`, `/auditor`, `/fhir-inspector`), 13 `/api/v1` handlers, and `/api/audit` built |

What the tests cover: the three engines and the golden scores (`src/lib/engine/__tests__/`), every `/api/v1` route including the `403` guard, append-only log, CSV quoting, reset, and SSE replay (`src/lib/server/__tests__/api-v1.test.ts`), and the 10-step Golden Demo Script against both data modes (`src/lib/data/__tests__/golden-demo.test.ts`). Browser checks at 375, 768, and 1440 px in Light and Dark are recorded per task in [`docs/04-TODO.md`](docs/04-TODO.md); they are manual and are not part of CI.

## Repository map

| Path | Contents |
| :--- | :--- |
| [`src/app/(marketing)/`](src/app/(marketing)) | `/` landing page and its layout |
| [`src/app/(workspace)/`](src/app/(workspace)) | `/coder`, `/auditor`, `/fhir-inspector` inside the collapsible AppShell |
| [`src/app/api/v1/`](src/app/api/v1) | Route handlers for `meta`, `session`, `session/role`, `claims`, `claims/preview`, `claims/[claimId]`, `claims/[claimId]/verdict`, `claims/clarification`, `audit-logs`, `audit-logs.csv`, `events`, `snapshot`, `demo/reset` |
| [`src/app/api/audit/`](src/app/api/audit) | Stateless audit endpoint from T6 (`POST /api/audit`) |
| [`src/components/`](src/components) | UI by area: `landing/`, `coder/`, `auditor/` (incl. the SVG evidence graph), `fhir/`, `shell/`, `ui/` |
| [`src/lib/engine/`](src/lib/engine) | Pure scoring: `code-matcher`, `cross-claim`, `dur-engine`, `audit-claim`, `risk-tiers`, `evidence-graph`, `clinical-lexicon`, `llm-extractor` |
| [`src/lib/fhir/`](src/lib/fhir) | Zod schemas for the FHIR R4 claim bundle |
| [`src/lib/privacy/`](src/lib/privacy) | FIPS 180-4 SHA-256 and patient pseudonymization |
| [`src/lib/api/`](src/lib/api) | `/api/v1` request and response schemas, CSV writer, session profiles (shared by server and mock) |
| [`src/lib/server/`](src/lib/server) | SQLite store, claim service, envelopes, role resolution, event polling |
| [`src/lib/data/`](src/lib/data) | `SandboxAdapter` interface with `live-adapter` (`api`) and `mock-adapter` (`mock`) |
| [`src/lib/demo/`](src/lib/demo) | Golden scenarios, knowledge base (ICD-10 rubrics, formulary, interaction rules), operators, client store |
| [`docs/`](docs) | Product, architecture, rules, design, API contract, runbook, pitch, and task ledger (see below) |
| [`docs/brand/`](docs/brand) | Logo kit: 16 SVGs, `build.py`, `board.html`, `GUIDELINES.md`, Plus Jakarta Sans (OFL) |
| [`docs/mockup/`](docs/mockup) | `@2x` screenshots used in this README |
| [`public/`](public) | Favicon and logo SVGs served by Next.js |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | CI: test, typecheck, lint, knip, build |
| [`.kiro/steering/`](.kiro/steering) | Steering file for Kiro sessions |
| [`AGENTS.md`](AGENTS.md), [`PRODUCT.md`](PRODUCT.md) | Agent index, one-page product summary |

### Documentation

| File | Read it for |
| :--- | :--- |
| [`docs/00-BRIEF.md`](docs/00-BRIEF.md) | Problem, constraints, and scope |
| [`docs/01-PRD.md`](docs/01-PRD.md) | Users, page map (`P1..P4`), golden flow |
| [`docs/02-AGENT.md`](docs/02-AGENT.md) | Code conventions and folder rules |
| [`docs/03-ARCHITECTURE.md`](docs/03-ARCHITECTURE.md) | Engine scoring specification and build plan |
| [`docs/04-TODO.md`](docs/04-TODO.md) | Task ledger with verification evidence (`T1..T27`) |
| [`docs/05-PITCH.md`](docs/05-PITCH.md) | 180-second video script, plain-language glossary, judge Q&A with citations |
| [`docs/06-WORKFLOW.md`](docs/06-WORKFLOW.md), [`docs/07-RULES.md`](docs/07-RULES.md) | Workflow and mandatory quality gates |
| [`docs/08-DESIGN.md`](docs/08-DESIGN.md) | Design tokens, AppShell, tables, evidence graph |
| [`docs/09-API-CONTRACT.md`](docs/09-API-CONTRACT.md) | `/api/v1` contract, persistence, event polling, dual mode |
| [`docs/AI-PRIMITIVES.md`](docs/AI-PRIMITIVES.md) | Where a language model is allowed and where it is not |
| [`docs/DEMO-RUNBOOK.md`](docs/DEMO-RUNBOOK.md) | Cold start, rehearsal checklist, offline fallback, reset |

## Limits

- **Readiness:** TRL 3 to 4. The system works end to end on 5 synthetic claims. It has not been run on real claims, the rubrics have not been reviewed by a clinical coding committee, and no accuracy figures exist.
- **Knowledge base:** 9 ICD-10 codes, 10 formulary drugs, and 3 interaction pairs, written for the sandbox. Production would need a licensed, maintained drug and coding knowledge base.
- **FHIR:** the Zod schema validates a simplified ClaimSmart bundle built from seven R4 resource types. It is not full FHIR profile validation, and there is no connection to a real FHIR server.
- **Privacy:** the sandbox salt is a public constant and the synthetic bundle carries the raw national ID. Production needs a keyed HMAC with the key held in a key-management service, and pseudonymized data remains personal data.
- **Scale:** SQLite and a 4 s event poll suit a demo. Nothing here has been load-tested.

## Credits and references

### Standards and literature

1. HL7 International. *FHIR Release 4 (v4.0.1).* https://hl7.org/fhir/R4/
2. Kim DS, Je NK, Park J, Lee S. Effect of nationwide concurrent drug utilization review program on drug-drug interactions and related health outcome. *Int J Qual Health Care.* 2021;33(3):mzab118. doi:10.1093/intqhc/mzab118
3. World Health Organization. *The World Health Report 2010. Health systems financing: the path to universal coverage.* Geneva: WHO; 2010.
4. OECD. *Tackling Wasteful Spending on Health.* Paris: OECD Publishing; 2017. doi:10.1787/9789264266414-en
5. Singer M, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). *JAMA.* 2016;315(8):801-810. Source of the MAP and lactate thresholds borrowed by the `R57.1` rubric.
6. Evans L, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021. *Crit Care Med.* 2021;49(11):e1063-e1143. Source of the fluid-bolus requirement.
7. Battistella M, et al. Risk of upper gastrointestinal hemorrhage in warfarin users treated with nonselective NSAIDs or COX-2 inhibitors. *Arch Intern Med.* 2005;165(2):189-192. Basis for the warfarin and NSAID rule.
8. Silverman E, Skinner J. Medicare upcoding and hospital ownership. *J Health Econ.* 2004;23(2):369-389.
9. ENISA. *Pseudonymisation techniques and best practices.* 2019.
10. Republic of Indonesia, Ministry of Health. Permenkes No. 16/2019 (fraud prevention and handling in the national health insurance program) and Permenkes No. 24/2022 (medical records).

The full citation list with PubMed IDs is in [`docs/05-PITCH.md`](docs/05-PITCH.md) §5. ICD-10 codes are the WHO classification. DRG codes and tariffs in the sandbox are illustrative and are not an official grouper or price list.

### Open-source software

| Project | Use | License |
| :--- | :--- | :--- |
| [Next.js](https://nextjs.org/) 15 | App Router, route handlers, build | MIT |
| [React](https://react.dev/) 19 | UI | MIT |
| [TypeScript](https://www.typescriptlang.org/) 5 | Strict typing | Apache-2.0 |
| [Tailwind CSS](https://tailwindcss.com/) 4 and PostCSS | Styling | MIT |
| [Zod](https://zod.dev/) 3 | FHIR bundle and API validation | MIT |
| [Lucide](https://lucide.dev/) (`lucide-react`) | Icons | ISC |
| [Lenis](https://lenis.darkroom.engineering/) 1 | Smooth scroll on the landing page | MIT |
| [Vitest](https://vitest.dev/) 3 | Tests | MIT |
| [Knip](https://knip.dev/) 5 | Unused-code check | ISC |
| [ESLint](https://eslint.org/) 9 and `eslint-config-next` | Lint | MIT |
| [Playwright](https://playwright.dev/) | Screenshots and browser checks, run outside the project (not a dependency) | Apache-2.0 |
| Node.js `node:sqlite` | Sandbox persistence | MIT (Node.js) |

Fonts: Instrument Serif (editorial display), Plus Jakarta Sans (UI text), and IBM Plex Mono (codes and figures) via `next/font/google`, all under the SIL Open Font License 1.1. The Plus Jakarta Sans file used by the brand build is in `docs/brand/fonts/` with its `OFL.txt`.

### AI tools disclosure

Built during the GenHacks 2026 hackathon period. Specifications and the first scaffold (T1 to T12) were written with Google Antigravity (Gemini). Stages T13 onward in [`docs/04-TODO.md`](docs/04-TODO.md), from the workspace shell to the final landing page and this pre-submission polish, were built with Kiro.

At runtime, a Google Gemini Flash model is called only when an operator sets `GEMINI_API_KEY`. The server calls `POST /v1beta/models/{model}:generateContent` with `gemini-3.8-flash` (or `GEMINI_MODEL`), then `gemini-3.5-flash-lite` if the first model is not served or stays overloaded. The model only extracts facts from the discharge note, and its output must pass a Zod schema. On any failure, or with no key, the deterministic clinical lexicon in `src/lib/engine/clinical-lexicon.ts` extracts the same signals, and the coder screen labels which path ran (`gemini-structured` or `deterministic-lexicon`). Scores never depend on the model.
