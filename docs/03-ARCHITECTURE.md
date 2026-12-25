# 03 - ARCHITECTURE & Build Plan

> Technical blueprint derived from `docs/01-PRD.md` and `docs/AI-PRIMITIVES.md`.
> Task IDs (`T1..T12`) map 1:1 to `docs/04-TODO.md`.

## 1. Architecture Overview

```mermaid
flowchart LR
    subgraph Input["HL7 FHIR R4 Bundle"]
        F1["Composition\n(Discharge Narrative)"]
        F2["Observation & Procedure\n(Vitals, Labs, Interventions)"]
        F3["Condition & Claim\n(ICD-10 + DRG Tariff)"]
        F4["MedicationRequest\n(Prescriptions)"]
    end

    subgraph Privacy["Privacy Gate"]
        P["Salted SHA-256\nPseudonymizer"]
    end

    subgraph Engine["ClaimSmart Deterministic Core"]
        E0["Clinical Lexicon Parser\n(+ Optional Gemini Structured Extractor)"]
        E1["Module 1: Clinical-Code\nEvidence Matcher"]
        E2["Module 2: Cross-Claim\nTemporal & Graph Conflict"]
        E3["Module 3: Real-Time\nHIRA-Style DUR Engine"]
        AGG["Explainable Risk Aggregator\n(Score 0-100 + Evidence Trail)"]
    end

    subgraph Gatekeeper["Two-Tier Human-in-the-Loop"]
        G0["Score < 20:\nStraight-Through Fast-Track"]
        G1["Score 20-59:\nTier 1 Coder Pre-Submit Warning"]
        G2["Score >= 60:\nTier 2 Payer Audit Cockpit"]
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

## 2. Deterministic Scoring & Rule Engines

> Following `docs/AI-PRIMITIVES.md`: deterministic code owns every threshold, tariff calculation, and risk tier decision. Free-text extraction produces structured evidence objects; code computes the verdict.

### Module 1: Clinical-Code Evidence Matcher (`src/lib/engine/code-matcher.ts`)
- **Knowledge Base (`ICD10_AUDIT_RUBRICS`):** Maps high-variance ICD-10 diagnoses and DRG upgrades to required objective clinical criteria:
  - Example `R57.1` (*Hypovolemic Shock*, DRG Upgrade `\$2,140` vs Base `A09` `\$680`): requires at least 2 objective shock markers (`Systolic BP < 90 mmHg` or `MAP < 65 mmHg`, `Heart Rate > 110 bpm`, `Lactate >= 2.0 mmol/L`) AND a resuscitation `Procedure` (`Rapid IV crystalloid bolus >= 1,500 mL` or `Vasopressor infusion`; the bolus volume is a fixed sandbox stand-in for the weight-based 30 mL/kg starting dose in the Surviving Sepsis Campaign 2021 guideline). Stable discharge narrative phrases (*"hemodynamically stable"*, *"mild dehydration"*) raise the penalty from `+56` to `+84`.
  - Example `A41.9` (*Unspecified Sepsis*, DRG Upgrade `\$3,450`): requires systemic infection criteria (`Temp > 38.3 C` or `< 36.0 C`, `WBC > 12.0` or `< 4.0 x10^9/L`, `SOFA >= 2` or blood culture + IV broad-spectrum antibiotic `MedicationRequest`/`Procedure`).
- **Unbundling Rule:** Flags claims for the same pseudonymized patient returning within `< 7 days` under a related organ-system ICD-10 chapter billed as a fresh acute admission instead of a continuing episode.
- **Points (as implemented):** unsubstantiated high-severity upgrade `+56`, or `+84` when the discharge narrative also contradicts it; incomplete documentation for a non-upgrade code `+18`; `< 7-day` readmission unbundling `+28`. Module sub-score capped at `85`. Outputs the substantiation checklist, FHIR references, and `tariffVarianceUsd`.

### Module 2: Cross-Claim Temporal & Graph Conflict Engine (`src/lib/engine/cross-claim.ts`)
- Indexes historical and pending claims by `patientPseudonymId` (`sha256(salt + nationalId)`).
- **Checks:**
  1. **Impossible Inpatient Overlap (`+60` points):** Inpatient `[admitDate, dischargeDate]` intersects a paid inpatient stay at a *different* `facilityId`.
  2. **Exact Duplicate Episode (`+55` points):** Same `(patientPseudonymId, primaryIcd10, period.start, facilityId)` as a prior claim.
  3. Module sub-score capped at `65`. A provider outlier signal was specified in T1 and is **not implemented** (scope cut; it needs peer-rate data the sandbox does not have).

### Module 3: Real-Time Drug Utilization Review Engine (`src/lib/engine/dur-engine.ts`)
- Modeled on South Korea's HIRA point-of-care DUR architecture:
  1. **Cross-Facility Active Duplicate Ingredient (`+32` points):** New `MedicationRequest` active ingredient (`atcCode` / RxNorm generic) overlaps an existing dispense with `> 5 days` remaining supply across *any* facility.
  2. **Drug-Drug Interaction (per rule in `DUR_INTERACTION_RULES`):** `Warfarin + Ketorolac` contraindicated, GI hemorrhage risk (`+35`); `Atorvastatin + Clarithromycin` major, myopathy risk (`+28`); `Lisinopril + Spironolactone` moderate, hyperkalemia risk (`+18`).
  3. **30-Day Chronic Quota Breach (`+20` points):** days supply exceeds the formulary ceiling.
  4. **Daily Dose Ceiling (`+22` points):** `doseMg x dailyFrequency` exceeds `maxDailyDoseMg`.
  5. **Missing Indication (`+18` points):** a formulary-restricted drug has no matching ICD-10 prefix on the claim.
  6. Module sub-score capped at `60`.

### Risk Score Aggregation & Tiers (`src/lib/engine/risk-tiers.ts`)
- `totalScore = Math.min(100, clinicalCodeScore + crossClaimScore + durScore)`
- **Tiers:**
  - `0 - 19` -> `FAST_TRACK` (*Straight-Through Processing*)
  - `20 - 59` -> `TIER_1_CODER_WARNING` (*Pre-Submission Clarification Required*)
  - `60 - 100` -> `TIER_2_AUDITOR_FLAG` (*Flagged High-Risk for Payer Verifier*)
- Every audit result stamps `engineVersion: "claimsmart-rules-1.0.0"`, `extractionMode: "deterministic-lexicon" | "gemini-structured"` (the preview response names the Gemini model in `geminiModelUsed`), and `executionTimeMs`.

## 3. Optional Gemini Structured Clinical Extractor (`src/lib/engine/llm-extractor.ts`)
- Called **only** via `POST /api/audit` when `useLlmExtractor: true` AND `process.env.GEMINI_API_KEY` is configured.
- Sends **only** de-identified clinical narrative text (never patient names or raw IDs) using Gemini REST `responseSchema` JSON structured output to extract `{ mentionedDiagnoses, negatedFindings, stabilityAssertions, mentionedProcedures }`.
- If `GEMINI_API_KEY` is absent, network fails, or timeout (`3500 ms`) triggers, `audit-claim.ts` seamlessly uses `clinical-lexicon.ts` and surfaces `"Extraction mode: Deterministic Clinical Lexicon (Offline-Safe)"` in the UI.

## 4. Verification Commands
| Gate | Command | Passing Target |
| :--- | :--- | :--- |
| Unit & Contract Tests | `npm test` | 100% green across Modules 1-3, FHIR Zod schemas, SHA-256 privacy, and 5 Golden Scenarios |
| Typecheck | `npm run typecheck` | `tsc --noEmit` exits 0 |
| Lint | `npm run lint` | ESLint exits 0 with 0 warnings/errors |
| Dead Code | `npx knip` | 0 unused files, exports, or dependencies |
| Production Build | `npm run build` | Next.js production build exits 0 |
| UI & Antislop Gate | Browser check (`375px`, `768px`, `1440px`, Light & Dark themes) | Full PASS on `antislop` Delivery Gate (`docs/07-RULES.md` §7) |

## 5. Build Plan (`T1..T12`): Partitioned for Antigravity + Kiro Collaboration
Tasks marked **[Kiro-Friendly]** are modular and low-context if the user wants to spend part of their 3,600 Kiro tokens in parallel; otherwise Antigravity can execute the full sequence directly.

| ID | Phase | Task | Agent Fit | Done Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T1** | Foundation | Write O2G project specification (`00-BRIEF`..`07-RULES`, `AI-PRIMITIVES`, `AGENTS.md`, `.kiro/steering`, `PROMPT-KIRO.md`) | Antigravity | Docs complete and cross-referenced |
| **T2** | Design Lock | Confirm R-37 visual direction & R-23 assets with user, then author `docs/08-DESIGN.md` | Antigravity | `docs/08-DESIGN.md` locked with explicit tokens & ENERGY/RHYTHM/MOTION dials |
| **T3** | Scaffold | Initialize Next.js App Router + TS strict + Tailwind v4 + Vitest + Knip + CSS token theme in `e:\lomba\GenHacks` | Antigravity | `npm run build`, `typecheck`, `lint`, `test`, `knip` all green |
| **T4** | FHIR & Privacy | Build `src/lib/fhir/schemas.ts` (HL7 FHIR R4 Bundle Zod schemas) + `src/lib/privacy/pseudonymize.ts` (salted SHA-256) + tests | Antigravity | Schema & privacy unit tests pass |
| **T5** | Core Engines | Build `clinical-lexicon.ts`, `code-matcher.ts`, `cross-claim.ts`, `dur-engine.ts`, `risk-tiers.ts`, `audit-claim.ts` + Golden Scenarios & Knowledge Base | Antigravity | 20+ unit & golden scenario tests green (`< 50 ms` execution) |
| **T6** | API + Optional Gemini | Build `POST /api/audit` route handler + optional `llm-extractor.ts` (`GEMINI_API_KEY` structured JSON with deterministic fallback) | **[Kiro-Friendly]** or Antigravity | Route tests pass in both deterministic and mocked-Gemini modes |
| **T7** | App Shell & Primitives | Build responsive workspace shell, working Light/Dark theme toggle, `Simulated FHIR Sandbox` badge, accessible UI primitives | Antigravity | Keyboard focus, contrast AA, mobile nav verified |
| **T8** | P1 Landing & Quick Sandbox | Build `/` narrative overview + interactive 1-click Pre-Audit & DUR mini-sandbox with cited benchmarks | Antigravity | Matches declared landing dials, zero AI-slop patterns, all CTAs functional |
| **T9** | P2 Tier 1 Coder Workspace | Build `/coder` interactive claim & prescription editor, live Risk Score breakdown, 1-click `Apply Suggested Clinical Fix`, and `Submit to Payer` | Antigravity | Editing vitals/codes/drugs updates score live; fix drops `CLM-2026-0104` from `84` to `8` |
| **T10** | P3 Tier 2 Payer Cockpit | Build `/auditor` triage queue, side-by-side Clinical Narrative vs Claimed Code Evidence Diff, Cross-Claim Overlap Timeline, and Audit Verdict modal | **[Kiro-Friendly]** or Antigravity | Filter states, empty states, verdict logging, and sandbox reset all functional |
| **T11** | P4 FHIR & Privacy Inspector | Build `/fhir-inspector` raw FHIR R4 JSON validator (with field-level Zod errors) + live SHA-256 pseudonymizer tester | **[Kiro-Friendly]** or Antigravity | Valid & invalid JSON bundles tested interactively |
| **T12** | Final Gate & Pitch Kit | Full browser click-through (`375/768/1440`, Light/Dark), `knip` + `antislop` Delivery Gate report, `README.md` with architecture & open-source credits | Antigravity | Zero failures across all gates; ready for Vercel deploy & 3-min video recording |
