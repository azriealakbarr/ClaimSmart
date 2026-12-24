# 01 - PRD: ClaimSmart

> Derived from `docs/00-BRIEF.md`. Defines what we build, for whom, and why.

## 1. One-Sentence Pitch
For hospital clinical coders and health-plan auditors overwhelmed by manual post-payment claim reviews, **ClaimSmart** is an HL7 FHIR R4 pre-payment audit and real-time Drug Utilization Review (DUR) gatekeeper that catches clinical upcoding, cross-facility phantom billing, and prescription conflicts before reimbursement leaves the door, unlike legacy claim scrubbers that only check administrative field formats.

## 2. Problem, Users, and Value Proposition
- **Primary Users & Jobs-to-be-Done (JTBD):**
  1. **Hospital Clinical Coder & Pharmacist (Tier 1):** *"Verify that our ICD-10/DRG claim codes and outpatient/inpatient prescriptions are clinically substantiated by vitals, procedures, and formulary quotas before we submit and trigger a costly payer dispute."*
  2. **Payer / Public Health Insurance Auditor (Tier 2):** *"Automatically fast-track clean claims and surface only high-risk anomalies with an exact line-by-line clinical deviation trail so I stop reading compliant charts manually."*
- **Before vs How vs After:**
  - **Before:** Payers rely on retrospective post-payment manual sampling across millions of monthly claims, while administrative E-Claim validators only check whether required fields are non-empty. Published health-economics literature (OECD Health Ministerial reports; WHO health financing briefs) estimates **6% to 10%** of global health spending is lost to billing anomalies, upcoding, and administrative waste, while reimbursement disputes stall hospital cash flow for 7 to 14+ days.
  - **How:** ClaimSmart ingests standardized **HL7 FHIR R4** bundles (`Condition`, `Observation`, `Procedure`, `MedicationRequest`, `Composition`) and runs three deterministic checks in under 50 ms:
    1. **Clinical-Code Evidence Matcher** (vital/lab & procedure substantiation against claimed severity tier + clinical narrative findings),
    2. **Cross-Claim Conflict Engine** (overlapping inpatient dates, duplicate episode IDs, unbundled readmissions within 7 days),
    3. **Real-Time DUR Engine** (modeled on South Korea's HIRA DUR benchmark, Lee et al., 2021, *Journal of Medical Systems*, checking duplicate active ingredients across facilities, 30-day chronic quotas, and major drug-drug interactions).
  - **After (Sandbox Validation Targets):** Clean claims (`Risk Score < 20`) route via **Straight-Through Fast-Track** instantaneously; Tier 1 catches unsubstantiated severity upgrades before submission; Tier 2 gives auditors a structured **Evidence Trail** showing exact missing FHIR observations, tariff delta at risk, and DUR alerts.

## 3. Strategy & Domain Reference
| Dimension | Strategy |
| :--- | :--- |
| **Core Differentiator** | **Substantive Clinical-to-Code Matching + Point-of-Care DUR** over HL7 FHIR R4, combining hospital pre-submission prevention (Tier 1) with payer triage (Tier 2) in one deterministic loop. |
| **Benchmarks Cited** | 1. **South Korea HIRA Real-Time DUR** (Lee et al., 2021, *J. Med. Syst.* 45:42)<br>2. **HL7 FHIR Release 4** (`Claim`, `Condition`, `Observation`, `Procedure`, `MedicationRequest`, `Composition`)<br>3. **Prospective DRG Fraud Taxonomy** (Indonesia MoH Regulation Permenkes No. 16/2019 & No. 24/2022 EHR interoperability) |
| **Trade-offs (What We Do NOT Build)** | Not an EHR data-entry system, not a billing/clearinghouse payment processor, and not an opaque black-box deep learning classifier that denies claims without human review. |
| **Human-in-the-Loop Policy** | AI/Engine acts strictly as a **Clinical Decision & Audit Support System**. No claim is auto-rejected: `< 20` fast-tracks, `20-59` prompts Tier 1 coder clarification/amendment, `>= 60` escalates to Tier 2 human auditor with Hospital Right-of-Rebuttal attachment notes. |

### Domain Glossary (Judge Quick-Reference)
| Term | Plain-English Meaning |
| :--- | :--- |
| **DRG / Case-Mix Tariff** | Fixed prospective reimbursement paid per diagnosis/severity group rather than paying per individual syringe or test. |
| **Upcoding** | Attaching an unsubstantiated high-severity secondary diagnosis (e.g., *Severe Shock*) to jump into a 3x higher reimbursement tier. |
| **Unbundling** | Splitting one continuous clinical treatment episode into separate staggered claims to collect multiple base tariffs. |
| **Phantom / Overlap Billing** | Billing an inpatient stay or procedure that could not have occurred (e.g., same patient billed inpatient at two hospitals simultaneously). |
| **DUR (Drug Utilization Review)** | Real-time check at prescription time for duplicate active ingredients across clinics, dangerous drug interactions, and formulary quota limits. |
| **HL7 FHIR R4** | Global JSON/REST healthcare interoperability standard so ClaimSmart works across any hospital EHR vendor without custom SQL scraping. |

## 4. Core End-to-End Flow (Golden Demo Journey)
1. **Select or Author a FHIR Claim Bundle (Tier 1 Coder Workspace):** Hospital coder loads a discharge bundle (or edits clinical notes, vitals, ICD-10 codes, and prescriptions live).
2. **Real-Time Pre-Audit & DUR Check:** ClaimSmart runs the 3 engines immediately:
   - Flags **Upcoding** if `R57.1` (*Hypovolemic Shock*) is claimed alongside `A09` (*Acute Gastroenteritis*) when FHIR `Observation` shows normal blood pressure (`118/76 mmHg`), normal lactate, and no resuscitation `Procedure`, inflating tariff from **\$680** to **\$2,140** (+\$1,460 tariff variance at risk).
   - Flags **Real-Time DUR Alert** if a 30-day chronic prescription (e.g., *Atorvastatin 20mg x 30*) duplicates an active 30-day dispense filled 9 days ago at another clinic, or interacts dangerously (*Warfarin + Ketorolac*).
3. **Tier 1 Action (Fix at Source OR Escalate with Justification):**
   - If the coder downgrades/aligns the code to `A09` (Uncomplicated Gastroenteritis) and resolves the duplicate prescription, the Risk Score drops from **84 (High-Risk)** to **8 (Fast-Track)**, saving an audit dispute!
   - If the hospital overrides and submits anyway without supporting FHIR observations, ClaimSmart locks an immutable **Evidence Trail** and routes the claim to **Tier 2 Payer Audit Cockpit**.
4. **Tier 2 Payer Triage & Dispute Resolution:** Payer auditor filters the incoming queue (Fast-Track vs Flagged High-Risk), inspects the side-by-side **Claimed Code vs FHIR Clinical Evidence** diff and **Cross-Claim Facility Timeline** (catching an overlapping inpatient stay across Hospital A & Clinic B), and records an audit verdict (*Approve*, *Adjust to Base DRG*, or *Request Clinical Addendum*).
5. **FHIR R4 & Privacy Verification:** Judge opens the **FHIR & Privacy Inspector** to view the raw Zod-validated HL7 FHIR R4 JSON bundle and verify salted SHA-256 patient ID pseudonymization.

## 5. Atomic Page Map
> One page, one primary job. Every navigation link points to a real, working route (`R-24`).

| ID | Page | Route | Role | Primary Job | Primary Focal Element | Secondary / Supporting Info | Primary Action | Required UI States | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | **Overview & Quick Pre-Audit Sandbox** | `/` | Public / Judge | Understand the global problem, 3-engine FHIR architecture, and test a live claim scenario in 1 click | Interactive Pre-Audit Mini-Comparison (Before vs After Risk Score & Tariff Variance) | Cited HIRA/WHO/FHIR context, Two-Tier gatekeeper diagram, transparent sandbox disclaimer | `Open Coder Workspace` (`/coder`) | Normal, scenario switching, reduced-motion | Must |
| **P2** | **Tier 1: Hospital Coder & DUR Workspace** | `/coder` | Hospital Coder / Pharmacist | Validate ICD-10/DRG codes and prescriptions against FHIR vitals, procedures, and clinical summary prior to submission | Live Explainable Risk Score (`0-100`) + Pre-Submission Clinical Deviation & DUR Cards | Editable Discharge Summary, Vitals (`Observation`), Procedures, ICD-10 Picker, Prescription (`MedicationRequest`) list, Optional Gemini Parse toggle | `Apply Suggested Fix` or `Submit Claim to Payer` | Loading/evaluating, Clean (`<20`), Warning (`20-59`), High-Risk (`>=60`), Empty prescription list, Validation error | Must |
| **P3** | **Tier 2: Payer Audit Cockpit** | `/auditor` | Payer Verifier / Medical Audit Committee | Triage claim queue, inspect evidence trail & cross-facility overlap timeline, and record adjudication decision | Side-by-Side Evidence Diff (Claimed DRG Requirements vs Present/Missing FHIR Evidence) + Cross-Claim Timeline | Queue summary metrics (Fast-Track %, Flagged Tariff Variance at Risk), filter pills (`All`, `Flagged >=60`, `Coder Warning`, `Fast-Track <20`), Audit Decision Log | `Record Audit Decision` (*Approve / Adjust DRG / Request Addendum*) | Empty filter state, Loading state, Error state, Reset Sandbox button | Must |
| **P4** | **FHIR R4 & Privacy Inspector** | `/fhir-inspector` | Technical Judge / Interoperability Architect | Inspect raw HL7 FHIR R4 Bundle JSON, run live Zod schema validation, and verify SHA-256 PII pseudonymization | Interactive FHIR R4 Resource Tree & Live Schema Validator (`Condition`, `Observation`, `Procedure`, `MedicationRequest`, `Composition`) | Live Salted SHA-256 Pseudonymizer test box (raw national ID -> irreversible cross-claim token), engine latency benchmark (`ms`) | `Validate Custom FHIR Bundle` | Valid bundle, Schema validation error (`fields` breakdown), Empty input | Must |

## 6. Golden Sandbox Scenarios (`src/lib/demo/scenarios.ts`)
All numbers across `/`, `/coder`, `/auditor`, `/fhir-inspector`, `README.md`, and `docs/05-PITCH.md` must match these deterministic fixtures:

1. **`CLM-2026-0104` (Upcoding + Missing Vital/Procedure Evidence):**
   - **Clinical Reality:** 34yo patient admitted with *Acute Gastroenteritis (`A09`)*, mild dehydration; BP `118/76 mmHg`, HR `84 bpm`, oral/routine IV maintenance saline (`500 mL`), discharged stable in 2 days. Base DRG Tariff: **\$680**.
   - **Claimed Anomaly:** Secondary diagnosis `R57.1` (*Hypovolemic Shock*) + complex resuscitation tier billed at **\$2,140** (**+\$1,460 variance**).
   - **Engine Output:** Risk Score **84 / 100 (`TIER_2_AUDITOR_FLAG`)**; missing mandatory shock evidence (`Systolic BP < 90 mmHg`, `MAP < 65 mmHg`, `Serum Lactate >= 2.0 mmol/L`, `Vasopressor or Bolus Resuscitation >= 30 mL/kg`).
2. **`CLM-2026-0109` (Cross-Claim Inpatient Overlap + Chronic DUR Duplication):**
   - **Clinical Reality:** Chronic hypertension & dyslipidemia follow-up (`I10`, `E78.5`).
   - **Claimed Anomaly:** Inpatient admission dates `2026-12-18` to `2026-12-21` at *Metro General Hospital* overlap with an active paid inpatient claim for the exact same pseudonymized patient token (`sha256:9f4c...e21a`) at *Harbor Regional Clinic* (`2026-12-19` to `2026-12-22`), PLUS a 30-day *Atorvastatin 20mg* prescription duplicating a 30-day dispense filled 9 days earlier (`21 days remaining supply`).
   - **Engine Output:** Risk Score **91 / 100 (`TIER_2_AUDITOR_FLAG`)**; Cross-Claim Temporal Conflict + HIRA DUR Duplicate Refill Violation.
3. **`CLM-2026-0115` (High-Severity Drug-Drug Interaction + Unbundling Alert):**
   - **Clinical Reality:** Orthopedic post-op pain management (`M17.1`) readmitted 3 days after discharge under a separate acute base claim, prescribed *Ketorolac 10mg* while patient has active chronic *Warfarin 5mg* therapy.
   - **Engine Output:** Risk Score **68 / 100 (`TIER_2_AUDITOR_FLAG`)**; Major GI Bleeding Drug-Drug Interaction (`Warfarin + Ketorolac`) + `< 7-day` Same-DRG Readmission Unbundling Warning.
4. **`CLM-2026-0121` & `CLM-2026-0124` (Clean Fast-Track Benchmarks):**
   - **Clinical Reality:** Community-acquired pneumonia (`J18.9`) with documented fever `38.9 C`, WBC `14.8 x10^9/L`, chest X-ray `Procedure`, and guideline-concordant `Ceftriaxone + Azithromycin`; and routine Type 2 Diabetes checkup (`E11.9`) within 30-day Metformin quota.
   - **Engine Output:** Risk Scores **6 / 100** and **4 / 100 (`FAST_TRACK`)** -> Straight-Through Processing in `< 15 ms`.
