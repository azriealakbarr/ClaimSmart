# 06 - WORKFLOW: Execution Protocol & Multi-Agent Coordination

> Principle: The core Golden Demo Journey must remain runnable and verified at every checkpoint.

## 1. Task Lifecycle
1. Pick the next task in `docs/04-TODO.md` and mark it `🟦 In Progress`.
2. Read the relevant section in `docs/03-ARCHITECTURE.md` (and `docs/01-PRD.md` §5 + `docs/08-DESIGN.md` for UI tasks). Ask rather than guess when requirements conflict.
3. Implement the simplest complete solution that satisfies the task's Done Criteria.
4. Run all verification gates in `docs/07-RULES.md` §2.
5. Update `docs/04-TODO.md` to `✅ Done` with exact verification output and report results.

## 2. Agent Autonomy Boundaries
- **Allowed Autonomously:**
  - Executing tasks listed in `docs/04-TODO.md`.
  - Writing and expanding Vitest unit tests, FHIR R4 Zod schemas, and synthetic sandbox fixtures (`provenance: "simulated"`).
  - Running all local verification commands and fixing root-cause build/type/lint/dead-code issues.
- **Requires User Permission First:**
  - Installing any npm package outside `docs/02-AGENT.md` §4.
  - Modifying Risk Score tier boundaries (`< 20`, `20-59`, `>= 60`) or Golden Scenario numbers (`docs/01-PRD.md` §6).
  - Adding routes outside the 4-page map in `docs/01-PRD.md` §5, or cutting planned `Must` tasks.
  - Running `git push` or deploying to external hosting.

## 3. Coordinating Antigravity & Kiro (3,600 Token Budget Guide)
To maximize velocity without wasting Kiro credits:
- **Antigravity (Primary Builder):** Owns multi-file scaffolding, architecture, design token setup, core multi-component workspaces, and full browser/Delivery Gate audits.
- **Kiro (Targeted Module Accelerators):** If invoked by the user, feed Kiro `PROMPT-KIRO.md` and assign a single self-contained task (such as `T6` Gemini structured extractor route, adding extra ICD-10/DUR knowledge-base rules, or `T11` FHIR Inspector page). `.kiro/steering/claimsmart.md` keeps Kiro's per-turn context under 50 lines.
- Whenever switching between Antigravity and Kiro mid-stream, record current task status and any runtime caveats in `docs/04-TODO.md` (and `docs/HANDOFF.md` if mid-task).

## 4. Definition of Done (Per Task)
- [ ] Meets Done Criteria in `docs/03-ARCHITECTURE.md` §5.
- [ ] `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build` all exit 0.
- [ ] Zero dead code, zero unused exports, zero debug logs.
- [ ] For UI changes: verified across `375px`, `768px`, and `1440px` in both Light and Dark modes, compliant with `docs/08-DESIGN.md` and `antislop` rules.
- [ ] `docs/04-TODO.md` updated with verification proof.
