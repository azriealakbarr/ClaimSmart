# 07 - RULES: Mandatory Quality & Anti-Slop Gates

> Highest law of the repository. Applies to every contributor and AI agent without exception.

## 1. Complete Execution
- Finish every assigned task end-to-end. Never hand over half-wired UI controls, mock buttons that do nothing, or untested rules as "done".

## 2. Mandatory Verification on Code Changes
Run every check below before reporting completion:

| Check | Command | Requirement |
| :--- | :--- | :--- |
| Unit & Golden Tests | `npm test` | All suites pass (`0` skipped/weakened tests) |
| Typecheck | `npm run typecheck` | `tsc --noEmit` exits `0` |
| Lint | `npm run lint` | ESLint exits `0` |
| Dead Code | `npx knip` | `0` unused files, dependencies, exports, or types |
| Production Build | `npm run build` | Next.js build succeeds cleanly (stop dev server before running `next build` if sharing `.next`) |
| Interactive & UI Audit | Live browser verification (`375px`, `768px`, `1440px`) | Every control clicked and recorded; Light & Dark themes both verified |

## 3. Root-Cause Error Loop
When any check fails:
1. Read the full error and identify the root cause.
2. Fix the cause in source code (never patch generated CSS/files via external string-replace scripts).
3. Re-run **all** mandatory checks from §2 until every gate is green.

## 4. Strictly Forbidden
- Skipping verification commands or claiming a check ran when it did not.
- Weakening tests, adding `any`, `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` to silence errors.
- Computing risk scores or hardcoding tier thresholds inside React UI components instead of `src/lib/engine/`.
- Using em-dashes in any copy, UI label, or documentation prose (`R-02`).
- Inventing statistics, compliance certifications ("HIPAA Certified", "SOC 2", "99.9% Accuracy"), customer logos, or fictional user testimonials (`R-17`, `R-18`, `R-36`, `R-38`).
- Shipping dead buttons, empty `href="#"` links, or navbar links to non-existent routes (`R-24`, `R-26`).
- Hiding or omitting the `Simulated FHIR Sandbox` badge on synthetic patient/claim data.

## 5. Zero Dead Code
- Delete unused imports, helper functions, props, types, files, and commented-out code immediately.
- Run `npx knip` on every task completion.

## 6. Simplest Correct Solution (YAGNI)
- Prefer standard TypeScript / Web Crypto / React / Next.js built-ins over third-party libraries.
- Do not build speculative abstractions, plugin registries, or unused configuration layers.

## 7. UI Craftsmanship & Antislop Delivery Gate (`during` mode active)
- All visual work must load and obey `docs/08-DESIGN.md` (colors, typography, spacing, radius, and declared `ENERGY / RHYTHM / MOTION` dials).
- Mandatory UI standards:
  - Perfect responsiveness at `375px`, `768px`, and `1440px` with zero horizontal overflow and `>= 44px` mobile touch targets (`R-03`).
  - WCAG AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text & UI borders/controls) verified in **both** Light and Dark modes (`R-25`, `R-34`).
  - Full keyboard accessibility (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` for modals) with visible custom `:focus-visible` ring and `cursor: pointer` on all enabled controls (`R-32`, `R-39`).
  - Complete data states on every workspace view: **Loading**, **Empty**, and **Error** (`R-27`).
  - Motion respects `prefers-reduced-motion: reduce` (`R-39`).
- Before final delivery, execute and output the full **4-Block Antislop Delivery Gate** (Hard Gate, Purpose-Gate, Liveliness, Craftsmanship & Quality Locks) backed by element-by-element click-through evidence (`R-35`).
