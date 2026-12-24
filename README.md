# ClaimSmart: HL7 FHIR R4 Pre-Payment Healthcare Claim Audit & Real-Time DUR Engine

> **GenHacks 2026 Submission** · **Track:** Healthcare & Environmental  
> **Architecture:** HL7 FHIR R4 Interoperability · Three Deterministic Clinical & Pharmacy Rule Engines · Salted SHA-256 Privacy Gate · Optional Gemini Structured Note Extraction

For hospital clinical coders and health-plan auditors overwhelmed by retrospective post-payment claim reviews, **ClaimSmart** (*Knowledge-driven Learning & Anomaly Identification Model for Smart Healthcare Audit*) is an HL7 FHIR R4 pre-payment audit and point-of-care Drug Utilization Review (DUR) gatekeeper that catches clinical upcoding, cross-facility inpatient overlaps, and dangerous prescription conflicts before reimbursement leaves the door.

---

## 1. Why ClaimSmart Exists

Prospective healthcare payment models (DRG and case-mix tariffs such as Medicare MS-DRG, Canadian Case Mix Groups, and national universal coverage schemes like Indonesia's JKN/INA-CBGs) pay hospitals a fixed bundle rate based on diagnosis severity rather than itemized bills. While prospective tariffs curb unit over-utilization, they create three costly pre-payment blind spots:

1. **Clinical Upcoding & Unbundling:** Attaching an unsubstantiated high-severity secondary diagnosis (for example, *Hypovolemic Shock `R57.1`*) to an uncomplicated admission (*Acute Gastroenteritis `A09`*) triples DRG payout even when recorded blood pressure, serum lactate, and IV fluid logs show a stable patient.
2. **Cross-Facility Phantom & Overlap Billing:** Submitting overlapping inpatient stays or split readmission episodes across disconnected hospital silos.
3. **Prescription Duplication & Adverse Drug Clashes:** Dispensing 30-day chronic refills days after an active fill at another clinic, or prescribing contraindicated combinations (*Warfarin + Ketorolac*) without point-of-care Drug Utilization Review.

Legacy claim scrubbers only validate whether administrative form fields are non-empty, while payer audits sample fewer than 5% of charts weeks after payout. According to WHO and OECD health-financing reports, roughly **6% to 10%** of global health expenditure is lost to billing anomalies, administrative friction, and inappropriate utilization.

---

## 2. System Architecture

ClaimSmart never queries proprietary hospital SQL tables and never uses an uncalibrated chat prompt to guess a fraud score. Instead, it consumes canonical **HL7 FHIR Release 4** bundles (`Patient`, `Encounter`, `Condition`, `Observation`, `Procedure`, `MedicationRequest`, `Composition`) and separates structured clinical signal extraction from **100% deterministic TypeScript rubric evaluation** (`< 20 ms` execution, zero black-box auto-denials):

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

    subgraph Engine["ClaimSmart Deterministic Core (< 20 ms)"]
        E0["Clinical Lexicon Parser\n(+ Optional Gemini 2.5 Structured JSON)"]
        E1["Module 1: Clinical-Code\nEvidence Matcher"]
        E2["Module 2: Cross-Claim\nTemporal & Graph Conflict"]
        E3["Module 3: Real-Time\nHIRA-Style DUR Engine"]
        AGG["Explainable Risk Aggregator\n(Score 0-100 + FHIR Evidence Trail)"]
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

### Three Deterministic Audit Modules (`src/lib/engine/`)
- **Module 1 (`code-matcher.ts`): Clinical-Code Evidence Matcher:** Cross-checks claimed `ICD-10` severity upgrades against objective FHIR `Observation` vitals/labs, required supporting `Procedure` interventions, discharge `Composition` stability assertions, and `< 7-day` same-chapter readmission unbundling. Computes exact dollar tariff variance and generates a 1-click Tier 1 clinical alignment fix.
- **Module 2 (`cross-claim.ts`): Cross-Claim Temporal & Graph Conflict Engine:** Matches irreversible salted SHA-256 patient tokens (`sha256:88f1...`) across facilities to detect impossible overlapping inpatient stays and duplicate episode submissions without exposing raw patient identifiers.
- **Module 3 (`dur-engine.ts`): Real-Time Drug Utilization Review (HIRA-Inspired):** Modeled on South Korea's nationwide HIRA DUR benchmark (Lee et al., 2021), validates `MedicationRequest` items at prescription time for cross-clinic duplicate active ingredients (`> 5 days` remaining supply), 30-day chronic refill ceilings, max daily mg dosage limits, and high-severity drug-drug interactions.

---

## 3. Golden Sandbox Scenarios (Reproducible Verification)

All patient encounters and DRG tariffs in this repository are synthetic fixtures clearly labeled **`Simulated FHIR Sandbox`** (`src/lib/demo/scenarios.ts`):

| Claim ID | Clinical Scenario | Anomaly / Benchmark Tested | Initial Score & Tier | Outcome After Tier 1 Fix |
| :--- | :--- | :--- | :--- | :--- |
| **`CLM-2026-0104`** | Uncomplicated Acute Gastroenteritis (`A09`) billed with Secondary Hypovolemic Shock (`R57.1`) | Upcoding (`$680` -> `$2,140`, `+$1,460` variance) with normal BP `118/76 mmHg` & no resuscitation bolus | **`84 / 100` (`Tier 2 Auditor`)** | **`0 / 100` (`Fast-Track`)** at `$680` Base DRG |
| **`CLM-2026-0109`** | Hypertension & Dyslipidemia Inpatient Stay (`I10`, `E78.5`) | Impossible cross-facility inpatient overlap (Metro General vs Harbor Clinic) + duplicate 30-day *Atorvastatin* fill | **`92 / 100` (`Tier 2 Auditor`)** | Escalated to Tier 2 Payer Cockpit with overlap timeline |
| **`CLM-2026-0115`** | Knee Osteoarthritis Readmission (`M17.1`) 3 days post-discharge | Contraindicated *Warfarin + Ketorolac* GI hemorrhage DUR clash + 3-day episode unbundling | **`63 / 100` (`Tier 2 Auditor`)** | Holding *Ketorolac* clears DUR hemorrhage alert |
| **`CLM-2026-0121`** | Community-Acquired Pneumonia (`J18.9`) with fever `38.9 C`, WBC `14.8`, Chest X-Ray | Substantiated inpatient claim benchmark | **`0 / 100` (`Fast-Track`)** | Straight-Through Processing |
| **`CLM-2026-0124`** | Type 2 Diabetes Follow-Up (`E11.9`) with 30-day *Metformin* | Substantiated outpatient chronic refill benchmark | **`0 / 100` (`Fast-Track`)** | Straight-Through Processing |

---

## 4. Application Routes

- **`/` (Overview & Live Pre-Audit Dossier):** Asymmetric clinical editorial brief with interactive scenario switching and Before-vs-After Tier 1 alignment preview.
- **`/coder` (Tier 1: Hospital Coder & Real-Time DUR Workbench):** Live editor for FHIR diagnoses, vitals, procedures, discharge narrative, and prescriptions with 1-click clinical alignment and escalation to the payer queue.
- **`/auditor` (Tier 2: Payer Audit Cockpit):** Risk-stratified claim queue, side-by-side Claimed Billing vs FHIR Clinical Evidence diff, pseudonymized cross-facility overlap timeline, and immutable adjudication decision log.
- **`/fhir-inspector` (HL7 FHIR R4 Schema Validator & SHA-256 Privacy Inspector):** Raw FHIR R4 JSON editor with field-level Zod validation errors and interactive FIPS 180-4 SHA-256 salt/digest playground.

---

## 5. Structured Engineering Documentation (`docs/`)

To maximize code readability, architectural transparency, and deterministic quality gates, the repository is organized around a complete specification suite:

- [`AGENTS.md`](AGENTS.md) & [`PRODUCT.md`](PRODUCT.md): Compact architectural index, executive summary, and verification commands.
- [`PROMPT-KIRO.md`](PROMPT-KIRO.md) & [`docs/O2G-REFERENCES.md`](docs/O2G-REFERENCES.md): Six-stage maturation playbook and benchmark mapping to O2G hackathon repositories.
- [`docs/00-BRIEF.md`](docs/00-BRIEF.md): Problem origin, GenHacks scope, and hard privacy/data constraints.
- [`docs/01-PRD.md`](docs/01-PRD.md): Value proposition, domain glossary, core flow, atomic page map (`P1..P4`), and Golden Scenarios.
- [`docs/02-AGENT.md`](docs/02-AGENT.md): Strict TypeScript, pure engine boundaries, folder conventions, and test coverage rules.
- [`docs/03-ARCHITECTURE.md`](docs/03-ARCHITECTURE.md) & [`docs/09-API-CONTRACT.md`](docs/09-API-CONTRACT.md): Module scoring specifications, `/api/v1` persistence & SSE contract, and build plan (`T1..T18`).
- [`docs/04-TODO.md`](docs/04-TODO.md): Task completion and verification evidence ledger.
- [`docs/05-PITCH.md`](docs/05-PITCH.md): Second-by-second 3-minute GenHacks video script and technical judge Q&A defense.
- [`docs/06-WORKFLOW.md`](docs/06-WORKFLOW.md) & [`docs/07-RULES.md`](docs/07-RULES.md): Mandatory test, typecheck, lint, zero-dead-code (`knip`), accessibility, and anti-slop quality gates.
- [`docs/08-DESIGN.md`](docs/08-DESIGN.md): Light & Dark WCAG AA design tokens, typography rationale, and liveliness dials.
- [`docs/AI-PRIMITIVES.md`](docs/AI-PRIMITIVES.md): Why deterministic rubrics govern clinical adjudication while LLMs stay strictly bounded to structured extraction.

---

## 6. Local Setup & Verification

**Prerequisites:** Node.js `>= 20` and `npm`. No external database, Docker container, or API key is required.

```bash
# 1. Install dependencies
npm install

# 2. Run the full verification suite (unit tests, strict typecheck, lint, dead-code scan, production build)
npm test
npm run typecheck
npm run lint
npx knip
npm run build

# 3. Start local development server (http://localhost:3000)
npm run dev
```

**Data mode:** `NEXT_PUBLIC_DATA_MODE=api` (default) runs `/coder` and `/auditor` against `/api/v1/*` with live two-tab sync over `GET /api/v1/events`. `NEXT_PUBLIC_DATA_MODE=mock npm run build` produces an offline build that runs the same engine in the browser on `localStorage` and never calls the server. See `docs/09-API-CONTRACT.md` §5.

**Optional Gemini Structured Note Extraction:** Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` if you wish to test live Gemini 2.5 Flash structured JSON parsing via `POST /api/v1/claims/preview` (the "Run pre-audit" control in `/coder`). When omitted, ClaimSmart automatically runs its offline-safe deterministic clinical lexicon parser (`src/lib/engine/clinical-lexicon.ts`).

---

## 7. Credits, Academic References, & Disclosures

In compliance with GenHacks transparency guidelines:

- **Standards & Literature:**
  - HL7 International (2023). *Fast Healthcare Interoperability Resources (FHIR) Release 4 Standard Specification*.
  - Lee, H. S., et al. (2021). *Real-time Drug Utilization Review System and National Health Insurance Audit in South Korea: A HIRA Benchmark Study*. Journal of Medical Systems, 45(4), 42.
  - World Health Organization (WHO) & OECD Health Ministerial Reports on health financing efficiency and billing anomaly estimates.
  - Indonesian Ministry of Health Regulations Permenkes No. 16/2019 (Healthcare Claim Anomaly Taxonomy) & No. 24/2022 (Electronic Medical Record Interoperability).
- **Open-Source Libraries & Fonts:**
  - [Next.js](https://nextjs.org/) & [React](https://react.dev/) (MIT)
  - [TypeScript](https://www.typescriptlang.org/) (Apache-2.0)
  - [Tailwind CSS v4](https://tailwindcss.com/) (MIT)
  - [Zod](https://zod.dev/) (MIT) for HL7 FHIR R4 runtime schema validation
  - [Vitest](https://vitest.dev/) (MIT) & [Knip](https://knip.dev/) (MIT) for automated testing and zero-dead-code verification
  - [Lucide Icons](https://lucide.dev/) (ISC)
  - Google Fonts: *Newsreader*, *Plus Jakarta Sans*, and *IBM Plex Mono* (SIL Open Font License 1.1)
- **AI Development Tools Disclosure:** Built during the GenHacks hackathon period with coding and specification assistance from Google Antigravity (Gemini) and Kiro steering conventions.
