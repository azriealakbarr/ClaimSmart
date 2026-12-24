# 04 - TODO: Build Progress & O2G Maturation Ledger

> Every status change must record concrete verification proof. Task IDs match `docs/03-ARCHITECTURE.md` and `PROMPT-KIRO.md`.

**Legend:** `⬜ Todo` · `🟦 In Progress` · `✅ Done` · `⛔ Blocked` · `✂️ Scope Cut`

**Deadline:** December 26, 2026 at 5:00 PM ET (December 27, 2026 at 05:00 WIB)

## Phase 1: Core Engine & Baseline MVP (`T1..T12`)
| ID | Task | Owner | Priority | Status | Verification Proof / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | O2G project specification & Kiro steering harness (`00`..`09`, `O2G-REFERENCES`, `AI-PRIMITIVES`, `AGENTS.md`, `PRODUCT.md`) | Antigravity | Must | ✅ | Complete in `docs/`, `AGENTS.md`, `PRODUCT.md`, `.kiro/steering/claimsmart.md`, `PROMPT-KIRO.md` |
| **T2** | Visual direction (`R-37`) & asset standards (`R-23`) in `docs/08-DESIGN.md` | Antigravity | Must | ✅ | Locked in `docs/08-DESIGN.md` |
| **T3** | Scaffold Next.js App Router + TS strict + Tailwind v4 + Vitest + Knip + GitHub Actions CI | Antigravity | Must | ✅ | `npm test`, `typecheck`, `lint`, `knip` (0 findings), `next build` all exit 0; `.github/workflows/ci.yml` added |
| **T4** | HL7 FHIR R4 Zod schemas + salted SHA-256 pseudonymization + unit tests | Antigravity | Must | ✅ | FIPS 180-4 SHA-256 verified bit-for-bit against Node `crypto` + 5 Golden FHIR bundles validated |
| **T5** | Deterministic Engines (Clinical Matcher, Cross-Claim Overlap, HIRA DUR) + 5 Golden Scenarios | Antigravity | Must | ✅ | 11/11 Vitest tests passing (`engine.test.ts` + `api-and-llm.test.ts`) |
| **T6** | `POST /api/audit` + optional Gemini structured clinical note extractor with fallback | Antigravity | Should | ✅ | Route, fallback, and mocked Gemini JSON verified in `api-and-llm.test.ts` |
| **T7** | Baseline shell, Light/Dark theme toggle, `Simulated FHIR Sandbox` badge, primitives | Antigravity | Must | ✅ | Built in `site-header.tsx`, `site-footer.tsx`, `risk-badge.tsx`, `globals.css` |
| **T8** | P1 (`/`) Baseline Overview & Live Pre-Audit Dossier | Antigravity | Must | ✅ | Verified on desktop `1440px` & mobile `375px` |
| **T9** | P2 (`/coder`) Baseline Tier 1 Hospital Coder & Real-Time DUR Workspace | Antigravity | Must | ✅ | Interactive ICD-10/Vital/Procedure/DUR workbench verified |
| **T10** | P3 (`/auditor`) Baseline Tier 2 Payer Audit Cockpit & Cross-Claim Timeline | Antigravity | Must | ✅ | Filter, empty state, overlap timeline, and verdict trail verified |
| **T11** | P4 (`/fhir-inspector`) HL7 FHIR R4 Schema Validator & Privacy Inspector | Antigravity | Must | ✅ | Valid, invalid, and empty states + live SHA-256 playground verified |
| **T12** | Baseline `README.md` & GitHub Repository Import | Antigravity | Must | ✅ | Imported to GitHub with CI workflow and Kiro handoff playbook |

## Phase 2: O2G-Grade Maturation Roadmap for Kiro (`T13..T18`)
> Reference benchmark: `docs/O2G-REFERENCES.md`. Copy-paste stage prompts live in `PROMPT-KIRO.md`.

| ID | Stage | Task | Owner | Priority | Status | Target O2G Reference & Done Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T13** | Stage 1 (FE Shell & Copy) | Split `(marketing)` vs `(workspace)` Soft Op / `21st.dev` collapsible sidebar `AppShell` (`264px -> 76px` icon rail) + strip all AI tutorial meta-copy into authentic clinical/audit workstation microcopy | Kiro | Must | ✅ | **Gates (2026-12-25 01:20 WIB, Node 22):** `npm test` 11/11 · `typecheck` exit 0 · `lint` exit 0, 0 warnings · `knip` 0 findings · `build` OK (`/`, `/coder`, `/auditor`, `/fhir-inspector` static). **Browser (Playwright, prod build):** 1440 sidebar 264 -> 76 rail, 44x44 circles, main reflows, 0px overflow; 768 rail by default, expand to 264 moves badge + context under the bar; 375 modal drawer (focus on Close, Tab wraps inside, Escape / scrim / route change close, focus returns to burger, scroll lock), 44px targets, 0px overflow at 375/768/1440. Role gate (HC submits, PA decides) with 1-click switch; align 0104 84 -> 0, submit, `/auditor?claim=` deep link, Reset seed restores queue. Dark + light AA: text 6.0-9.4:1, `--border-strong` re-tuned to 3.3/3.7 (light) and 4.1/3.7 (dark). Theme persists across reload, reduced motion disables the 200ms transition. **Copy:** 0 em/en dashes, 0 tutorial meta-copy, unverified figures removed (`< 5% sample`, `7 to 14+ day`, `100% checked`), OECD 2017 ~6% cited. Spec in `08-DESIGN.md` §6. **Follow-ups:** T14 verify `Lee et al. 2021, J. Med. Syst. 45:42` (unreachable here); T18 sync README/PRD/PITCH labels and scores (engine: 0104=84->0, 0109=92, 0115=63, 0121=0, 0124=0). |
| **T14** | Stage 2 (Landing & Brand Kit) | Upgrade `/` landing with O2G editorial motion choreography (`prefers-reduced-motion` safe) + generate complete SVG/PNG brand kit & favicons in `docs/brand/` (`GUIDELINES.md`) | Kiro | Must | ✅ | Brand kit: `docs/brand/` (16 single-path SVGs from `build.py`, `GUIDELINES.md`, `board.html`), `public/claimsmart-symbol.svg`, `public/claimsmart-horizontal.svg`, `public/favicon.svg`, `src/app/icon.svg` (emitted as `<link rel=icon type=image/svg+xml>`). Landing `/` rebuilt as server page + 2 client islands (`components/landing/pre-audit-dossier.tsx`, `fhir-pipeline.tsx`). Verified: `npm test` 11/11, `typecheck`, `lint`, `knip` all exit 0, `next build` green; Playwright on prod build: 0 contrast failures of 184 text nodes in Light and Dark, 0 px overflow at 375/768, 0 sub-44px targets in `main` (except 24px citation markers), reduced motion sets `animation: none`, all scenario/alignment/tab-keyboard controls exercised. PNG exports deferred (see `GUIDELINES.md` §8). |
| **T15** | Stage 3 (FE Workbench & Graph) | Replace stacked bordered divs in `/coder` & `/auditor` with clean `#F4F4F0` canvas sheets, `.data-table` (`data-label` mobile cards), 1 inverse incident banner, and interactive Cross-Claim & FHIR Evidence Graph | Kiro | Must | ⬜ | `Milkgraph` (`/trace` evidence graph + `.data-table` pattern) |
| **T16** | Stage 4 (Backend `/api/v1` & SSE) | Implement full `docs/09-API-CONTRACT.md` (`/api/v1/meta`, `session`, `claims`, `verdict`, `audit-logs`, `.csv`, `demo/reset`, and `/api/v1/events` SSE) with persistent SQLite/file store & role guard (`403` on unauthorized verdict) | Kiro | Must | ⬜ | `Milkgraph/docs/05-INTEGRASI-FE-BE.md`, `kapandok/api` |
| **T17** | Stage 5 (FE-BE Dual Mode & QA) | Wire `NEXT_PUBLIC_DATA_MODE=mock\|api` client + SSE two-tab live sync (Coder Tab A -> Auditor Tab B updates without reload) + golden contract tests + Playwright `@2x` screenshot script (`docs/mockup/*.png`) | Kiro | Must | ⬜ | `AquaSeq-front` (`mock`/`live`), `Progressio/docs/demo-runbook.md` |
| **T18** | Stage 6 (Repo Polish & Jury Kit) | Final O2G repository organization: `docs/demo-runbook.md`, `docs/JUDGE-QA-DEFENSE.md` (`AquaSeq-Explaination` style), zero `knip`/lint/type errors, clean conventional commits, green GitHub Actions CI | Kiro | Must | ⬜ | `AquaSeq-Explaination`, `kapandok/README.md` |

## Session Log
| Date (WIB) | Summary |
| :--- | :--- |
| 2026-12-24 22:15 | Initialized ClaimSmart specification suite (`00-BRIEF`..`07-RULES`, `AI-PRIMITIVES`, `AGENTS.md`). |
| 2026-12-24 22:45 | Completed Phase 1 baseline MVP (`T1..T12`) with 11/11 passing Vitest tests, 0 Knip dead-code findings, and clean Next.js build. |
| 2026-12-24 23:20 | Added `docs/O2G-REFERENCES.md`, `docs/09-API-CONTRACT.md`, `PRODUCT.md`, `.github/workflows/ci.yml`, and 6-Stage Kiro Maturation Playbook (`T13..T18`) for GitHub handoff. |
| 2026-12-25 01:20 | Kiro: T13 done on `feat/t13-workspace-shell`. Route groups `(marketing)` / `(workspace)`, collapsible AppShell (sidebar, top utility bar, mobile drawer), HC/PA role switcher with action gating, operational microcopy across all 4 routes, per-page titles, pre-paint theme, `--border-strong` contrast fix. Local builds need `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` only because this sandbox blocks Google Fonts; CI is unaffected. |
| 2026-12-25 (Kiro) | T14 done: FHIR cross-check brand kit in Clinical Deep Teal and editorial landing rebuild. Uncited figures removed from `/` (`6% to 10%`, `< 50 ms`, `< 5%`, `7 to 14+ day`); HIRA citation replaced with verifiable Kim, Je, Park & Lee 2021 (IJQHC, doi:10.1093/intqhc/mzab118). |
