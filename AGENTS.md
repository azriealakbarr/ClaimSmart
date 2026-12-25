# ClaimSmart

> Instructions for all AI coding assistants (Antigravity, Kiro, Claude Code, Codex).
> Single source of truth lives in `docs/`. This file is the compact index loaded every session.

## Mandatory Onboarding (First Session Only)
If you have not worked on this repository before, read `docs/00-BRIEF.md` through `docs/07-RULES.md` and `docs/AI-PRIMITIVES.md` once in order (plus `docs/08-DESIGN.md` once UI direction is locked). In subsequent turns, rely on this index and load individual docs only when needed.

## Product Summary
**ClaimSmart** (*Knowledge-driven Learning & Anomaly Identification Model for Smart Healthcare Audit*) is an HL7 FHIR R4 pre-payment healthcare claim audit engine and real-time Drug Utilization Review (DUR) gatekeeper built for the **GenHacks 2026 (Healthcare & Environmental Track)** hackathon.

Instead of retrospective post-payment sampling, ClaimSmart sits between hospital Electronic Health Records (EHR / FHIR R4 bundles) and payer claim adjudication across three deterministic engines:
1. **Clinical-Code Evidence Matcher:** Extracts clinical findings from discharge summaries (`Composition`), cross-checks mandatory vital/lab evidence (`Observation`) and interventions (`Procedure`) against claimed `ICD-10` / DRG severity codes to catch **upcoding** and **unbundling** before claim submission.
2. **Cross-Claim Temporal & Graph Conflict Engine:** Detects **phantom billing**, **duplicate episodes**, and **impossible cross-facility inpatient overlaps** across pseudonymized patient histories.
3. **Real-Time Drug Utilization Review (DUR) Engine:** Inspired by South Korea's HIRA DUR benchmark, validates `MedicationRequest` items at prescription time for formulary compliance, 30-day chronic refill quota violations, duplicate active ingredients across facilities, and high-risk drug-drug interactions.

**Out of scope:** Real patient PII/PHI storage, live hospital database writes, training custom deep-learning weights from scratch, payment settlement rails.

## Tech Stack & Verification Commands
- **Stack:** Next.js (App Router) + TypeScript (`strict: true`) + Tailwind CSS v4 + Zod + Vitest + Knip (single-repository full-stack architecture; pure deterministic engines in `src/lib/engine/`, optional Gemini structured extraction adapter in `src/lib/engine/llm-extractor.ts`).
- **Test:** `npm test`
- **Typecheck:** `npm run typecheck`
- **Lint:** `npm run lint`
- **Dead code:** `npx knip`
- **Build:** `npm run build`

## Mandatory Rules Summary (Full details: `docs/07-RULES.md`)
- Finish every task end-to-end with verified evidence.
- Every code change must pass `test`, `typecheck`, `lint`, `knip`, `build`, and browser/UI checks.
- Fix root causes on failure and re-run all checks until green. Never weaken tests, add `any`, `@ts-ignore`, or `eslint-disable`.
- Zero dead code, zero commented-out blocks, zero debug `console.log`.
- Simplest correct solution first (YAGNI, built-in Web/Next/React primitives before new dependencies; ask permission before adding unapproved packages).
- Honest data rule: never fabricate real-world statistics, customer logos, or testimonials; never use em-dashes in UI or copy; label all synthetic patient/claim records with `Simulated FHIR Sandbox`.
- All UI work must follow `docs/08-DESIGN.md` and pass the full `antislop` Delivery Gate before delivery.

## Workflow & Autonomy Summary (Full details: `docs/06-WORKFLOW.md`)
- **Autonomous:** Implement tasks in `docs/04-TODO.md`, add deterministic engine unit tests, expand synthetic FHIR sandbox fixtures, fix verification errors.
- **Ask Permission First:** Adding new npm dependencies, changing core scoring thresholds or API contracts, adding pages outside `docs/01-PRD.md`, cutting scope, git push, or production deployment.

## Key Conventions (Full details: `docs/02-AGENT.md`)
- Pure deterministic scoring lives exclusively in `src/lib/engine/`. React components never compute risk scores inline.
- All FHIR R4 inputs and API payloads are validated via Zod schemas in `src/lib/fhir/schemas.ts` (never `as` type casts).
- Risk tiers (`FAST_TRACK` < 20, `TIER_1_CODER_WARNING` 20-59, `TIER_2_AUDITOR_FLAG` >= 60) map through a single helper `src/lib/engine/risk-tiers.ts`.
- Patient national IDs are pseudonymized via salted SHA-256 (`src/lib/privacy/pseudonymize.ts`) before cross-claim indexing.
- All UI copy, code identifiers, comments, and documentation are in **English**.

## Lazy-Load Guide ("When to Read Docs")
- **O2G-Main UI, Copywriting & Architecture Benchmark (MUST READ for UI/BE maturation)** -> `docs/O2G-REFERENCES.md`
- **Backend `/api/v1` Endpoints, Persistence & SSE Sync Contract** -> `docs/09-API-CONTRACT.md`
- Resuming across agents/sessions (Antigravity <-> Kiro) -> `docs/04-TODO.md` (and `docs/HANDOFF.md` if present)
- Original brief, constraints, open assumptions -> `docs/00-BRIEF.md`
- Scope, page map (`P1..P4`), golden scenario -> `docs/01-PRD.md`
- Starting a build task -> `docs/03-ARCHITECTURE.md`
- AI/LLM boundary & rubric pattern -> `docs/AI-PRIMITIVES.md`
- UI tokens, dials, anti-slop rules -> `docs/08-DESIGN.md`
- Demo video script, plain-language glossary & judge Q&A -> `docs/05-PITCH.md`
- Running, rehearsing, or resetting the live demo (`api` / `mock`) -> `docs/DEMO-RUNBOOK.md`
- Rule conflict priority -> `07-RULES > direct user instruction > 00-BRIEF > 01-PRD > 08-DESIGN (for UI) > 06-WORKFLOW > 03-ARCHITECTURE / 09-API-CONTRACT > 02-AGENT`
