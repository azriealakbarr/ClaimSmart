# ClaimSmart

**Track:** GenHacks 2026 - Healthcare & Environmental  
**Category:** HL7 FHIR R4 Pre-Payment Healthcare Claim Audit & Point-of-Care Drug Utilization Review (DUR)

## One-Sentence Summary
ClaimSmart sits between hospital Electronic Health Records (HL7 FHIR R4 bundles) and health-plan claim adjudication to catch clinical upcoding, cross-facility inpatient overlaps, and prescription conflicts before reimbursement payout.

## Three Core Capabilities
1. **Substantive Clinical-Code Evidence Matcher:** Cross-checks claimed `ICD-10` / DRG severity upgrades against objective FHIR `Observation` vitals/labs, `Procedure` interventions, and discharge `Composition` clinical narratives.
2. **Privacy-Preserving Cross-Claim Conflict Graph:** Uses salted SHA-256 patient pseudonymization (`sha256:...`) to detect impossible cross-facility overlapping inpatient stays and `< 7-day` split-episode unbundling without exposing raw patient identities.
3. **Real-Time Drug Utilization Review (HIRA Benchmark):** Validates `MedicationRequest` prescriptions at point-of-care for active cross-clinic duplicate refills, 30-day chronic quotas, max daily doses, and contraindicated drug-drug interactions.

## Human-in-the-Loop Gatekeeper Routing
- **`0 - 19` (`FAST_TRACK`):** Straight-through processing to payment queue.
- **`20 - 59` (`TIER_1_CODER_WARNING`):** Held at hospital casemix desk for pre-submission clinical clarification or alignment.
- **`60 - 100` (`TIER_2_AUDITOR_FLAG`):** Escalated to payer audit cockpit with a structured FHIR resource evidence trail and hospital right-of-rebuttal note.

Full engineering specification lives in [`docs/`](docs/00-BRIEF.md) and [`AGENTS.md`](AGENTS.md).
