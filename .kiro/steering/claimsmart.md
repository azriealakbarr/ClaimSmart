# ClaimSmart (Kiro Steering)

Keep token usage low: read `AGENTS.md` and `docs/04-TODO.md` first, then load ONLY the specific docs required for your active task (`docs/O2G-REFERENCES.md`, `docs/08-DESIGN.md`, `docs/09-API-CONTRACT.md`).

## Benchmark Standard (`O2G-Main`)
Every UI, copy, backend, and repo decision must match the craft standard of the O2G hackathon repositories documented in `docs/O2G-REFERENCES.md` (`kapandok`, `PANTARA-v1`, `Milkgraph`, `AquaSeq-front`, `AquaSeq-back`, `AquaSeq-Explaination`, `Progressio`).

## Core Invariants
1. **Operational Software Voice (Zero AI Slop / Zero Meta-Copy):**
   - Never write tutorial/demo explainer sentences inside workspace UI (e.g., *"Edit diagnoses below to test..."*). Write concise clinical & audit workstation labels (`Casemix Pre-Audit`, `Metro General · Morning Shift`, `Align to DRG-392 ($680)`, `"Risk index 0-100, not fraud probability"`).
   - Separate `Area Landing` (`/`) from `Area Application` (`/coder`, `/auditor`, `/fhir-inspector` inside a collapsible Soft Op / `21st.dev`-style sidebar `AppShell`).
   - Never output em-dashes, fake statistics, fictional testimonials, or dead controls. Keep `Simulated FHIR Sandbox` visible on synthetic data.
2. **Deterministic-First & FHIR R4 Native:**
   - Risk scoring (`0-100`), clinical substantiation, cross-claim overlap, and HIRA DUR live exclusively in pure TypeScript modules under `src/lib/engine/` tested with Vitest.
   - All HL7 FHIR R4 bundles and `/api/v1/*` payloads validate via Zod (`no any`, `no @ts-ignore`, `no unchecked as`).
3. **Verification Gate:**
   - Every task must pass `npm test`, `npm run typecheck`, `npm run lint`, `npx knip` (0 unused exports/files), and `npm run build`, then record verification proof in `docs/04-TODO.md`.
