# 02 - AGENT: Engineering Conventions

> Coding, folder, testing, and Git standards for all human and AI contributors.

## 1. Directory Structure
```text
docs/                         Single source of truth (00-BRIEF .. 08-DESIGN, AI-PRIMITIVES)
.kiro/steering/               Compact steering context for Kiro CLI/IDE
src/
  app/
    layout.tsx                Root html/body, self-hosted fonts, pre-paint theme script
    (marketing)/              Area Landing (docs/08-DESIGN.md §6)
      layout.tsx              Editorial header + colophon footer
      page.tsx                P1: Product Overview & Quick Pre-Audit Sandbox
    (workspace)/              Area Application
      layout.tsx              SandboxProvider + collapsible sidebar AppShell
      coder/page.tsx          P2: Casemix Pre-Audit (Tier 1 coder & DUR), thin server page with metadata
      auditor/page.tsx        P3: Adjudication Queue (Tier 2 payer review & cross-claim timeline)
      fhir-inspector/page.tsx P4: FHIR Inspector (R4 validator & SHA-256 pseudonymization)
    api/
      audit/route.ts          POST endpoint executing deterministic engines (+ optional Gemini note extraction)
  components/
    shell/                    AppShell, RoleSwitcher, ThemeToggle, SandboxBadge, BrandMark, site header/footer
    ui/                       Token-driven primitives (RiskTierBadge, DossierStamp, FhirRefTag)
    coder/                    Casemix Pre-Audit workspace (client)
    auditor/                  Adjudication Queue workspace + SVG evidence graph (client)
    fhir/                     FHIR Inspector and pseudonymizer (client)
  lib/
    nav.ts                    Workspace route map: sidebar labels, top-bar title, page titles
    theme.ts                  Theme storage key + pre-paint boot script
    fhir/
      schemas.ts              Zod schemas for HL7 FHIR R4 Bundle & ClaimSmart extensions
      types.ts                Inferred TypeScript types from Zod schemas
    engine/
      clinical-lexicon.ts     Deterministic clinical entity & vital normalizer from free text
      code-matcher.ts         Module 1: ICD-10/DRG clinical substantiation & unbundling matcher
      cross-claim.ts          Module 2: Temporal overlap & duplicate billing graph detector
      dur-engine.ts           Module 3: HIRA-style Drug Utilization Review rule engine
      risk-tiers.ts           Single source of Risk Score (0-100) aggregation & tier mapping
      evidence-graph.ts       Pure FHIR & cross-claim evidence graph projection + finding-to-path lookup
      audit-claim.ts          Orchestrator combining Modules 1-3 into ExplainableAuditReport
      llm-extractor.ts        Optional Gemini structured clinical note extractor with deterministic fallback
      __tests__/              Vitest unit & golden-scenario contract tests
    privacy/
      pseudonymize.ts         Salted SHA-256 patient identifier pseudonymization (Web Crypto / Node crypto)
    demo/
      scenarios.ts            Golden FHIR R4 claim bundles & historical claim ledger
      knowledge-base.ts       ICD-10 DRG substantiation rubrics & DUR formulary/interaction catalog
      operators.ts            Sandbox operator roles (HC, PA) and shift context
      store.tsx               Client sandbox state, active operator role, one-click Reset to Golden Seed
```

## 2. Coding Standards
- **Naming:** `camelCase` variables/functions, `PascalCase` React components/types, `kebab-case` filenames, `UPPER_SNAKE_CASE` constants.
- **Strict Typing:** `strict: true` in `tsconfig.json`. Zero `any`, zero `@ts-ignore`, zero unchecked `as` casts on external inputs (parse with Zod).
- **Engine Purity:** Functions inside `src/lib/engine/` (except `llm-extractor.ts`) must be **100% pure and synchronous/deterministic** with zero React or DOM imports so they run identically in Vitest, Server Components, Route Handlers, and client interactive sandboxes.
- **Single Risk Tier Mapping:** Never write `if (score >= 60)` inside UI components. Always call `getRiskTierMeta(score)` from `src/lib/engine/risk-tiers.ts`.
- **Accessibility & States:** Every data view handles `loading`, `empty`, and `error` states. Every status badge displays **icon/label text + semantic color** (never color alone). Every interactive element is keyboard operable (`Tab`, `Enter`, `Escape`) with visible `:focus-visible` outlines and `cursor: pointer`.
- **Copywriting Hygiene:** English throughout. Never use the em-dash character in UI copy, error messages, or comments; use colons, commas, parentheses, or standard hyphens.

## 3. Testing Requirements (Vitest)
- Place unit tests in `__tests__/*.test.ts` adjacent to the module under test.
- Follow `Arrange -> Act -> Assert` with behavior-descriptive test names (`it("flags R57.1 hypovolemic shock upcoding when systolic BP is normal and resuscitation procedure is absent")`).
- **Mandatory Test Coverage:**
  1. Module 1 (`code-matcher.test.ts`): Upcoding detection, missing vital/procedure evidence, `< 7-day` readmission unbundling, clean claim pass.
  2. Module 2 (`cross-claim.test.ts`): Overlapping inpatient dates across two hospitals, exact duplicate claim submission, non-overlapping sequential visits.
  3. Module 3 (`dur-engine.test.ts`): Duplicate active ingredient within 30-day window across facilities, formulary max-dose quota breach, major drug-drug interaction (`Warfarin + Ketorolac`), clean prescription pass.
  4. Privacy & FHIR (`schemas-and-privacy.test.ts`): Zod validation of all Golden FHIR bundles, rejection of malformed FHIR resources with field-level errors, deterministic salted SHA-256 pseudonymization without leaking raw national IDs.
  5. Golden Scenarios (`golden-scenarios.test.ts`): Asserts exact expected Risk Scores and tiers for `CLM-2026-0104`..`CLM-2026-0124`.

## 4. Approved Dependencies
- **Runtime:** `next`, `react`, `react-dom`, `zod`, `lucide-react` (used strictly with written content-specific icon mapping per `08-DESIGN.md`).
- **Dev / Verification:** `typescript`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `eslint`, `eslint-config-next`, `knip`.
- Any additional package requires explicit user approval with a one-line justification.

## 5. Git Conventions
- Conventional Commits in English (`feat(engine): add HIRA-style DUR duplicate and interaction rules`, `docs: initialize O2G project specification`).
- Commit only clean, verified states; never commit `.env.local` or secrets.
