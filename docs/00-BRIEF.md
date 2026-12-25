# 00 - BRIEF: ClaimSmart

> Source of truth for origin, goals, and hard constraints.
> Priority: `07-RULES > user instruction > 00-BRIEF > other docs`.

## 1. Origin & Core Idea
ClaimSmart originates from an unsubmitted, never-implemented healthcare deeptech concept (*KLAIM-SMART: AI Pre-Audit Engine & Real-Time Prescription Verification via Clinical-NLP and HL7 FHIR Interoperability*), redesigned from scratch in English as a working prototype for **GenHacks 2026 (Healthcare & Environmental Track)**.

- **Core Problem:** Prospective healthcare payment systems (DRG / case-based groups such as Medicare MS-DRG, Canadian Case Mix Groups, and Indonesia's INA-CBGs) reimburse hospitals by diagnosis and procedure severity tiers rather than itemized bills. While prospective payment controls unit costs, it creates severe pre-payment blind spots:
  1. **Upcoding & Unbundling:** Claiming high-severity complications (for example, *Severe Hypovolemic Shock*) when clinical vitals and nursing/procedure logs only reflect uncomplicated illness (*Acute Gastroenteritis*), or splitting a single episode into multiple claims.
  2. **Phantom & Repeat Billing:** Submitting duplicate claims or impossible overlapping inpatient stays across facilities on the same dates.
  3. **Prescription & Consumable Manipulation:** Dispensing chronic medications beyond 30-day formulary quotas, duplicating active ingredients across clinics, or prescribing contraindicated combinations due to lack of point-of-care Drug Utilization Review (DUR).
- **Target Users:**
  - **Hospital Clinical Coders & Pharmacists (Tier 1):** Need real-time pre-submission validation against HL7 FHIR clinical evidence and formulary DUR rules before claims leave the hospital.
  - **Health Payer / Insurance Auditors (Tier 2):** Need straight-through processing for clean low-risk claims (`score < 20`) and explainable clinical deviation evidence trails for high-risk claims (`score >= 60`).
- **Expected Deliverable:** A fully functional, tested, live-deployable web application + HL7 FHIR R4 deterministic audit & DUR engine + clean GitHub repository + 3-minute demo video before **December 26, 2026 at 5:00 PM ET (December 27, 2026 at 05:00 WIB)**.

## 2. Project Metadata
| Item | Value |
| :--- | :--- |
| Competition | GenHacks (`https://genhacks-open.devpost.com/`) |
| Track | Healthcare & Environmental |
| Judging Criteria | Impact, Technical Execution, Creativity, Presentation, Readability |
| Team Mode | Solo student builder (assisted by Antigravity + Kiro coding agents) |
| Language | 100% English (UI, documentation, code, demo video) |
| Runtime Available Locally | Node.js v26.13.1, npm 11.20.0, Git 2.56.1 (Windows) |
| Hosting Target | Vercel (zero-config Next.js full-stack deployment) |

## 3. Hard Constraints & Assumptions
- **Constraints:**
  - **100% Single-Repo Node/TypeScript Stack:** Python, Go, and Docker are not installed on the development machine. All audit, graph-conflict, and DUR engines run as pure, unit-tested TypeScript modules inside Next.js (`src/lib/engine/`).
  - **Deterministic Engine First:** The system must operate deterministically at `< 50 ms` latency offline without requiring paid external API keys. An optional Gemini API adapter (`GEMINI_API_KEY`) can parse free-text clinical notes into structured clinical findings, automatically falling back to the deterministic clinical lexicon extractor when unset.
  - **Strict Data Honesty & Privacy:** Zero real patient data. All synthetic patient bundles are clearly badged `Simulated FHIR Sandbox`. National IDs undergo salted SHA-256 pseudonymization (`pseudonym_id`) to demonstrate privacy-by-design (HIPAA / GDPR / Indonesia PDP Law principles).
  - **Anti-Slop UI Filter (`during` mode):** Every UI decision must follow `docs/08-DESIGN.md`, avoid em-dashes, avoid fabricated metrics/testimonials, maintain WCAG AA contrast, and pass the `antislop` Delivery Gate.
- **Assumptions:**
  - Hospital EHR data arrives normalized as **HL7 FHIR R4** Bundles containing `Patient` (pseudonymized), `Encounter`, `Condition`, `Observation`, `Procedure`, `MedicationRequest`, and `Composition` (discharge summary).
  - Tariff values in the sandbox are clearly labeled synthetic USD/DRG reference figures modeled on real severity-tier jumps (such as uncomplicated gastroenteritis vs severe shock resuscitation).

## 4. Open Questions & Current Decisions
| # | Question | Working Decision | Status |
| :--- | :--- | :--- | :--- |
| Q1 | Product name for international judges | **ClaimSmart** | Locked |
| Q2 | Core engine vs LLM usage | Deterministic FHIR/Clinical/DUR engine first; optional Gemini structured note extractor if time permits | Locked |
| Q3 | How to split work between Antigravity & Kiro (3,600 tokens) | Antigravity handles heavy docs, architecture, scaffolding, and multi-file builds; `.kiro/steering` and `docs/04-TODO.md` allow Kiro to pick up isolated tasks with minimal token burn | Locked |
| Q4 | UI visual direction & asset confirmation (`R-37` & `R-23`) | Confirm with user before creating `docs/08-DESIGN.md` and UI components | Pending user choice |
