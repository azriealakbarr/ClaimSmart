# ClaimSmart

**Track:** GenHacks 2026, Healthcare & Environmental
**Category:** HL7 FHIR R4 pre-payment claim audit and point-of-care Drug Utilization Review (DUR)
**Readiness:** TRL 3 to 4, synthetic data only (`Simulated FHIR Sandbox`)

## One-sentence summary
ClaimSmart sits between hospital records (HL7 FHIR R4 bundles) and health-plan claim review, and checks each claim's diagnoses, cross-facility stays, and prescriptions against the recorded evidence before the claim is paid.

## Users
| Operator | Role in the app | Main screen | Can do |
| :--- | :--- | :--- | :--- |
| `HC · Hospital Coder` (Metro General, casemix desk) | `coder` | `/coder` Casemix Pre-Audit | Edit codes, vitals, prescriptions; preview the score; apply the suggested alignment; submit to the payer |
| `PA · Payer Verifier` (National Health Plan, prepayment review) | `auditor` | `/auditor` Adjudication Queue | Triage the queue; inspect the evidence graph; record a Tier 2 decision; export the audit CSV |

The server enforces the split: a coder who tries a Tier 2 decision or the CSV export gets `403 FORBIDDEN`.

## Three rule engines
1. **Clinical-code evidence matcher:** checks claimed ICD-10 and DRG severity against `Observation` vitals and labs, required `Procedure` interventions, and the discharge `Composition`; flags readmissions within 7 days as possible unbundling.
2. **Cross-claim conflict check:** matches salted SHA-256 patient tokens to find inpatient stays at two facilities on overlapping dates and repeat billing of one episode, without exposing raw IDs.
3. **Real-time DUR (modeled on South Korea's HIRA program):** checks each `MedicationRequest` for duplicate active supply across facilities, 30-day quotas, daily dose limits, and interaction pairs.

## Routing
| Risk index | Route | Action |
| :--- | :--- | :--- |
| `0-19` | Fast-track | Straight-through to payment |
| `20-59` | Coder hold (Tier 1) | Hold at the casemix desk for a clinical query |
| `60-100` | Payer review (Tier 2) | Pend for payer DRG validation with FHIR evidence |

The risk index is a sum of rule penalties capped at 100. It ranks claims for human review and is not a fraud probability. No claim is denied automatically.

## Golden demo in numbers
- `CLM-2026-0104`: `84` (billed `DRG-391-MCC $2,140`, base `DRG-392 $680`, `+$1,460`). **Align to DRG-392 ($680)** gives `0`, fast-track.
- `CLM-2026-0109`: `92`. Inpatient overlap with Harbor Regional Clinic (+60) and an atorvastatin duplicate with 21 days left (+32).
- `CLM-2026-0115`: `63`. Warfarin + ketorolac (+35) and a 3-day split readmission (+28). **Hold ketorolac** gives `28`, coder hold.
- `CLM-2026-0121`, `CLM-2026-0124`: `0`, fast-track.
- Submitting the aligned `CLM-2026-0104` in one tab updated the payer queue in another tab in 381 ms (recorded run, production build).

## Screens
| `/coder` before alignment | `/auditor` after the live update |
| :--- | :--- |
| ![Casemix Pre-Audit, CLM-2026-0104 at 84](docs/mockup/02-coder-0104-before-1440@2x.png) | ![Adjudication Queue with Fast-track 3 of 5](docs/mockup/04-auditor-live-update-1440@2x.png) |

All screenshots: [`docs/mockup/`](docs/mockup). Architecture diagram, verification table, repository map, and credits: [`README.md`](README.md). Demo procedure: [`docs/DEMO-RUNBOOK.md`](docs/DEMO-RUNBOOK.md). Video script and judge Q&A: [`docs/05-PITCH.md`](docs/05-PITCH.md).

## What is not built
Real patient data, a connection to a live FHIR server or payer system, payment settlement, full FHIR profile validation, a licensed drug or coding knowledge base, production key management for pseudonymization, and any accuracy study on real claims.
