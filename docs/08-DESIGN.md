# 08 - DESIGN: Visual Identity, Tokens, & Anti-Slop System

> Single source of truth for ClaimSmart's visual language, tokens, typography, layout rhythm, and Purpose-Gate justifications.
> User-confirmed direction (2026-12-24): **Clinical Editorial & Calm Audit Ledger**, geometric FHIR cross-check mark + wordmark, role initial badges, cited WHO/OECD/HIRA benchmarks only, `Simulated FHIR Sandbox` badges, and 4 focused routes (`/`, `/coder`, `/auditor`, `/fhir-inspector`).

## 1. Design Read & Liveliness Dials

### Area 1: Product Overview & Quick Sandbox (`/`)
> **Reading this as:** Healthcare interoperability and clinical claim pre-audit overview for technical and enterprise healthcare judges, in a **Clinical Editorial & Evidence Dossier** visual language, dial **`ENERGY 2 / RHYTHM 3 / MOTION 2`**.

### Area 2: Operational Workspaces (`/coder`, `/auditor`, `/fhir-inspector`)
> **Reading this as:** High-stakes clinical coding, Drug Utilization Review (DUR), and payer adjudication workspace for hospital coders and insurance auditors, in a **Calm Audit Ledger** visual language, dial **`ENERGY 1 / RHYTHM 2 / MOTION 1`**.

### Identity Motif (Swap-the-Logo Test, `R-20`)
**The Clinical Dossier Margin & Provenance Stamp:** Major audit panels feature a structured left dossier index bar paired with a tabular **Evidence Ratio Stamp** (`EVIDENCE 0/3 · +$1,460 VARIANCE · SCORE 84`) and inline HL7 FHIR R4 resource provenance tags (`Observation/bp-systolic`, `MedicationRequest/rx-ketorolac`). Even if the logo were removed, the interface immediately reads as an evidence-driven clinical claim ledger rather than a generic SaaS template.

---

## 2. Token Specification (Light & Dark Themes, WCAG AA Verified)

Both themes are first-class (`R-21`, `R-34`) with a persistent keyboard-accessible Light/Dark toggle in the top header. Active palette uses **2 core neutrals + 1 clinical teal primary/accent + 3 semantic audit tier tokens** (`R-29`).

| CSS Variable | Light Mode (Warm Alabaster Ledger) | Dark Mode (Deep Slate Ledger) | Contrast Ratio & One-Line Purpose (`R-31`) |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F5F4F0` | `#0F1418` | Warm paper / deep slate reduces eye strain during prolonged clinical chart review |
| `--bg-surface` | `#FFFFFF` | `#171F25` | Crisp foreground clinical sheet separating active claim dossiers from canvas |
| `--bg-subtle` | `#ECEAE4` | `#202A32` | Inset ledger well for FHIR JSON blocks, table headers, and secondary controls |
| `--text-primary` | `#15191C` | `#EDF1F5` | `16.0:1` (Light) / `14.1:1` (Dark) primary body and numeric reading clarity |
| `--text-muted` | `#4E5861` | `#A3B1BD` | `>= 5.9:1` across canvas, surface, and subtle backgrounds for metadata labels |
| `--border-subtle` | `#D6D3CA` | `#2C3944` | Hairline structural rule dividing ledger rows without drop-shadow clutter |
| `--border-strong` | `#7D8790` | `#64798D` | `>= 3.0:1` on canvas, surface, and subtle in both themes (T13 re-measured: light 3.04-3.66, dark 3.24-4.11) for input and button boundaries (WCAG 1.4.11) |
| `--accent-primary` | `#0B5D5B` | `#3CC2BE` | `>= 7.5:1` Clinical Deep Teal reserved strictly for primary CTA, active route, and verified FHIR links |
| `--accent-hover` | `#084947` | `#5CD1CD` | Distinct hover state paired with border/translate shift (`R-39`) |
| `--accent-on-primary` | `#FFFFFF` | `#072423` | `>= 7.7:1` foreground text on primary action buttons |
| `--accent-soft` | `#E1F1F0` | `#113536` | Active navigation pill and selected claim row highlight |
| `--accent-on-soft` | `#084543` | `#9CE7E4` | `>= 8.4:1` text inside active navigation and FHIR resource tags |
| `--tier-fast-bg` / `--tier-fast-fg` | `#E3F4EA` / `#115E38` | `#113322` / `#86EFAC` | `>= 6.9:1` Fast-Track (`< 20`) status paired with `CheckCircle2` icon + text |
| `--tier-warn-bg` / `--tier-warn-fg` | `#FCEFD9` / `#7C4305` | `#3A2509` / `#FCD34D` | `>= 6.8:1` Tier 1 Coder Warning (`20-59`) & Sandbox badge paired with `AlertTriangle` icon + text |
| `--tier-crit-bg` / `--tier-crit-fg` | `#FCE8E8` / `#991B1B` | `#3D1518` / `#FCA5A5` | `>= 7.3:1` Tier 2 High-Risk Flag (`>= 60`) paired with `OctagonAlert` icon + text |
| `--focus-ring` | `#0B5D5B` | `#5CD1CD` | `2px solid` with `2px` offset on `:focus-visible` across all interactive elements (`R-32`) |
| `--bg-inverse` / `--text-on-inverse` | `#15191C` / `#F5F4F0` | `#EDF1F5` / `#0F1418` | T15: the one inverse focal card per workspace view (active claim verdict, risk score, tariff variance). Each theme borrows the other theme's ink, so the card reads as the inverse in both |
| `--text-on-inverse-muted` / `--rule-on-inverse` | `#B4BEC7` / `#3A444D` | `#4A545D` / `#C3CCD4` | Focal card metadata and hairline rules; muted text measured `>= 4.5:1` on `--bg-inverse` |
| `--tier-{crit,fast,warn}-on-inverse`, `--accent-on-inverse` | dark-theme tier/accent fg values | light-theme tier/accent fg values | Score, variance, and stamp rule colors inside the focal card |

---

## 3. Typography & Radius System (`R-06`, `R-11`, `R-31`)

All fonts are self-hosted via `next/font/google` (`R-40`), never render-blocking `<link>` stylesheets:

1. **Display (T22):** headlines on `/` and dossier titles use `Plus Jakarta Sans` 700 with tight tracking (`.display-editorial`, `.font-display`). Newsreader was removed in T22 at the user's request for a cleaner sans hierarchy.
2. **`Plus Jakarta Sans` (`--font-sans`):** Primary UI body, form labels, tables, and large Risk Score numerals (`font-variant-numeric: tabular-nums`).
   - *Reason:* High x-height legibility for dense clinical descriptions and aligned tabular tariff/vital comparisons.
3. **`IBM Plex Mono` (`--font-mono`):** Restricted strictly to `12px-13px` structured codes (`ICD-10` codes, claim IDs, FHIR resource paths, `sha256:` tokens, and raw FHIR JSON).
   - *Reason:* Distinguishes machine-verifiable identifiers from clinical prose; never used for large headings (`R-06`).

### Deliberate Radius Hierarchy (`R-11`)
- `--radius-xs: 6px` -> Inline FHIR resource tags and code chips (sharp technical precision).
- `--radius-sm: 10px` -> Form inputs, buttons, and filter controls.
- `--radius-md: 14px` -> Workspace cards, dossier sheets, and modals.
- `--radius-pill: 9999px` -> Reserved for semantic risk tier badges, the `Simulated FHIR Sandbox` status pill, and the Area Application shell chrome listed in §6 (sidebar nav pills and 44px rail circles, top-bar context pill, role pill, Reset seed pill, round icon buttons). Never applied to workspace cards, inputs, or in-page buttons, which keep `--radius-sm`.

---

## 4. One-Line Decision Ledger & Purpose-Gate Reasons (`R-31`)

- **Gradients (T22 exception):** only the ones the user requested: a faint clinical-teal radial ambience behind the landing hero (`.hero-light`, `--ambient-teal`), the AI loading shimmer (`.ai-shimmer`, `.mode-pill` sheen), and the `SpotlightCard` cursor highlight (`--spotlight-fill` / `--spotlight-ring`, teal at 12-14% Light, cyan at 14-22% Dark, fine pointers only). The dossier carries one teal elevation shadow that settles in with the hero scene. No glassmorphism, neon, purple, or background grids anywhere.
- **Why otherwise no gradients, glows, glassmorphism, or background grids?** Clinical coders and insurance auditors read dense text and numeric evidence; flat paper-and-ink contrast maximizes scan speed (`R-01`, `R-07`, `R-10`, `R-13`).
- **Why selective elevation shadow (`0 12px 32px -12px rgba(15, 20, 24, 0.14)`) only on modals and the Hero Dossier Sheet?** Marks true z-axis overlay hierarchy without making workspace panels float (`R-12`).
- **Why custom geometric FHIR cross-check mark SVG?** User-approved geometric emblem combining a medical cross and an audit checkmark at `24x24` viewBox (`R-23`).
- **Why domain-specific icons (`FileCheck2`, `Stethoscope`, `Pill`, `GitCompareArrows`, `ShieldCheck`, `AlertTriangle`, `OctagonAlert`, `CheckCircle2`, `RotateCcw`, `Sun`, `Moon`)?** Every glyph maps 1:1 to a concrete clinical, pharmacy, or audit status; zero sparkles, stars, wands, lightning bolts, or robots (`R-04`). Shell-only additions (T13): `PanelLeftClose`/`PanelLeftOpen` (sidebar toggle), `Menu`/`X` (drawer), `House` (Overview), `FileCode2` (FHIR Inspector), `Building2` (facility context), `ChevronDown`/`Check` (role switcher), `LockKeyhole` (role-restricted action).
- **Why asymmetric section rhythm (`RHYTHM 3`) on `/`?** Five structurally distinct sections (1: `7/5` Editorial Hero + Live Interactive Dossier with a `Simulate pre-audit fix` toggle; 2: `7/5` Sticky 4-Stage Audit Walkthrough, specimen card left and scroll-driven chapters right, step pills below `1024px`; 3: Cited Benchmark Band + `4/8` Comparison Ledger; 4: 3-Column Workspace Entry Strip; 5: Two-Zone References & Sandbox Scope Colophon) avoid monotonous centered-heading card grids (`R-05`, `R-14`).
- **Why specific action CTAs?** Buttons state the exact action and its consequence: `Open Casemix Pre-Audit`, `Open Adjudication Queue`, `Align to DRG-392 ($680)`, `Hold ketorolac`, `Submit to payer`, `Submit as coded (pends for payer review)`, `Record decision`, `Validate and audit` (`R-15`). Fix labels are generated from the engine's `suggestedFix` by `fixActionLabel()`, never hand-typed per claim.
- **Why transition motion (`180ms cubic-bezier(0.2, 0.8, 0.2, 1)`) on `/` interactive dossier switching and `hover/active` states?** Guides the judge's eye directly to the Risk Score and Tariff Variance delta when toggling Before vs After Fix, and disables cleanly under `prefers-reduced-motion: reduce` (`R-19`, `R-39`).

---

## 5. Hard Anti-Slop Checklist for Implementation
- Zero em-dashes in any text (`R-02`).
- Responsive at `375px`, `768px`, and `1440px` with zero horizontal overflow; data tables stack or scroll inside bounded containers on mobile; touch targets `>= 44px` below `1200px` (`R-03`).
- Every data view in `/coder`, `/auditor`, and `/fhir-inspector` implements explicit **Loading**, **Empty**, and **Error** states (`R-27`).
- Every synthetic patient/claim view displays the **`Simulated FHIR Sandbox`** badge (`R-38`).
- Zero fake statistics, zero fake testimonials, zero dead links (`R-17`, `R-18`, `R-24`, `R-26`, `R-36`).

---

## 6. Area Map & Application Shell (T13)

Pattern source: `AquaSeq-front/docs/08-DESIGN.md` (area map), `AquaSeq-front` and `PANTARA-v1` `components/shell/app-shell.tsx` (Soft Op shell), `kapandok/web/src/components/ui/sidebar.tsx` (21st.dev-style sidebar with an explicit toggle, never hover-to-open).

### Area map (read before touching UI)
| Area | Files | Chrome | Dials |
| :--- | :--- | :--- | :--- |
| Landing | `src/app/(marketing)/**`, `src/components/landing/**` (incl. `landing-header.tsx`), `src/components/shell/site-footer.tsx` | Editorial top header + colophon footer | `ENERGY 2 / RHYTHM 3 / MOTION 2` |
| Application | `src/app/(workspace)/**`, `src/components/{coder,auditor,fhir}/**`, `src/components/shell/app-shell.tsx`, `role-switcher.tsx` | Collapsible sidebar AppShell | `ENERGY 1 / RHYTHM 2 / MOTION 1` |
| Shared | `src/components/ui/**`, `brand-mark.tsx`, `sandbox-badge.tsx`, `theme-toggle.tsx`, `workspace-skeleton.tsx` | Tokens from §2 | - |

Route labels live in one place, `src/lib/nav.ts` (`WORKSPACE_NAV`): sidebar items, the top-bar title, and each page's `<title>` all read from it.

### AppShell spec
| Width | Sidebar | Top bar |
| :--- | :--- | :--- |
| `>= 1200px` | 264px expanded by default; toggle collapses to a 76px rail (width and flex-basis, 200ms `--ease-standard`); main area reflows | Toggle, page title (`h1`), facility/shift context pill, `Simulated FHIR Sandbox`, role pill, Reset seed, theme |
| `768-1199px` | 76px rail by default (`data-sidebar="auto"`); toggle expands to 264px | Same; controls grow to 44px; bar compacts by its own width (container queries) |
| `< 768px` | Hidden; burger opens a modal `<dialog>` drawer from the left (<= 85vw, scrim, Escape, scrim click, close button, route change, and resize to >= 768px all close it; Tab wraps inside; focus returns to the burger; page scroll locked) | Burger, page title, compact role pill, theme. Sandbox badge and context move to a strip under the bar; Reset seed moves into the drawer |

- **Rail:** nav items are 44px pills that shrink to 44px circles; icons never move during the transition. Labels fade and are clipped but stay in the accessibility tree. Group titles become 20px hairlines. Hover or keyboard focus shows a tooltip to the right (`aria-hidden`, so names are not read twice). The Adjudication Queue icon carries a dot when claims are pended.
- **Context pill:** static text, no hover or chevron: `{organization} · Morning Shift · Snapshot 08:50`. The organization follows the active role (`Metro General` for HC, `National Health Plan` for PA).
- **Role switcher:** disclosure button showing `HC · Hospital Coder` or `PA · Payer Verifier`; Escape, outside click, and focus leaving all close it. HC submits claims; PA records adjudication decisions. A blocked action shows an inline `LockKeyhole` notice with a one-click switch (server-side `403` enforcement arrives in T16/T17).
- **Footer:** `ClaimSmart / Pre-payment claim audit` and `Rules claimsmart-rules-1.0.0 · Risk index 0-100, not fraud probability`.
- **Theme:** an inline boot script applies a saved dark theme before first paint; both areas share one `ThemeToggle`. `color-scheme` follows the theme so native controls match.

### Operational voice (both areas)
- No tutorial or meta-instructions ("Edit X below to test...", "1. Pick a ...", "Select any resource below"). Labels name the object or the action: `Coded diagnoses`, `Clinical indicators`, `Substantiation checklist`, `Decision log`.
- Sentence case for labels and buttons; Title Case only for proper names.
- Buttons state the consequence (`Submit as coded (pends for payer review)`). Empty states give one short next step.
- Coding and payer terms: principal/secondary diagnosis, clinical indicators, base DRG, pended, adjudication, addendum request, therapeutic duplication.
- Tier labels come from `RISK_TIERS` in `src/lib/engine/risk-tiers.ts` (`Fast-track 0-19`, `Coder hold 20-59`, `Payer review 60-100`); components never type thresholds.

---

## 7. Workbench Hierarchy & Evidence Graph (T15)

Pattern sources: `Milkgraph` (`/trace` incident card + Evidence Graph, `components/trace/evidence-graph.tsx`), `AquaSeq-front` (`.data-table` with `data-label` stacked rows, `globals.css`).

- **Sheets, not boxes:** `/coder` and `/auditor` panels are borderless `.ws-sheet` (`--bg-surface`, `--radius-md`) on `--bg-canvas`. Inside a sheet, structure comes from hairline rules (`--border-subtle`), the `--bg-subtle` table header well, and `.ws-chip` status tags. Borders stay on inputs, buttons, and filter controls (`--border-strong`, WCAG 1.4.11).
- **One inverse focal card per view (`.focal-card`):** `/coder` shows the pre-submission result (route, score, billed vs base DRG, variance, sub-scores, Evidence Ratio Stamp, patient token). `/auditor` shows the active claim (verdict status, score, billed vs base, variance, stamp). It holds no interactive controls, so focus rings never need an inverse variant.
- **Clinical data tables (`.data-table`):** coded diagnoses, clinical indicators (inline value inputs), discharge prescriptions with DUR status, triage queue, claimed codes vs FHIR evidence, substantiation checklist, cross-facility encounters, DUR alerts, decision log. The row header is a `th scope="row"`; every other cell carries `data-label`. Below `768px` the header row is visually hidden and each row stacks into label/value pairs (`.cell-stack` for long prose, `.cell-action` for row buttons). Queue rows select through a real button in the claim cell (`aria-pressed`); the whole row is also clickable for pointer users.
- **FHIR & cross-claim evidence graph (`components/auditor/evidence-graph.tsx`):** plain SVG, no graph library. The pure projection lives in `src/lib/engine/evidence-graph.ts` (node ids are the same FHIR references the engines cite), with four layers: pseudonym token, facility encounters (this claim + paid history), claimed ICD-10 / DRG, FHIR evidence (Observation, Procedure, MedicationRequest, Composition, plus dashed `missing` placeholders). Status is never color only: nodes carry `MET`, `NOT MET`, `MISSING`, or `CONFLICT` tags. Layout is measured from the canvas width: four columns at `>= 660px`, stacked layers (2 or 3 per row) below. Clicking or focusing a finding in the Evidence trail sets it active (`aria-pressed`); its path renders at full opacity in `--accent-primary`, everything else drops to `opacity: 0.4`. `Show all paths` clears the focus. The SVG has a `title`/`desc` summary and a polite live region announces the active path.

---

## 8. Landing Motion System (T21, extended in T22)

Only one motion dependency: `lenis` for wheel inertia on `/` (`smooth-scroll.tsx`; touch stays native, anchors keep the native jump so focus moves, destroyed under reduced motion). Everything else is `requestAnimationFrame` plus CSS custom properties, so per-frame motion causes no React render.

- **`useScrollScene(stepCount, mode)`** (`use-scroll-scene.ts`): one rAF per scroll/resize burst writes `--scene-p` (0..1) on the element; `activeStep` re-renders only when the band changes. Modes (pure `scrollProgress()`, unit-tested): `midline` (walkthrough chapters), `pinned` (hero sticky run), `stage` (report: 0 at the midline, 1 when its bottom meets the viewport bottom, so the pin and the progress end together), `through` (any block: enters at the bottom, leaves at the top). Reduced motion pins `--scene-p` to 1.
- **`ScrollScene`** (`scroll-scene.tsx`): client wrapper that gives a server-rendered block its own `--scene-p`. Children use `.scene-rise` (lift and fade into place, keyed by `--i`) and `.scene-drift` (slow parallax after settling). CSS fallbacks show the settled layout without JS.
- **`usePointerDrift()`** (`use-pointer-drift.ts`): `--mx` / `--my` (-1..1) on fine pointers only, rAF-batched.
- **Scroll zones on `/`:** hero (155dvh pinned stage, sticky by its bottom edge when taller than the viewport via `--pin-gap`; six evidence chips at >= 1280px align from scattered diagonals, the dossier settles from `rotateX(6deg)`, the canvas curtain rises over the last 30%), report (300vh pinned split; manifesto lines light per band, progress rail, WHO / OECD / HIRA cards fill meters and tick readouts), walkthrough (beams on the signal rail, continuous chapter focus, vertical progress fill), FHIR marquee band (autoplay plus scroll offset), comparison (pipeline and row stagger, column highlight on hover), workspace ledger, references, closing wordmark slide.
- **Values come from the engine:** chip values (BP 118/76, lactate 1.1, R57.1 +84, ketorolac 5d, token, 0d overlap), workspace preview badges, and walkthrough data all read `auditClaimBundle()` on the golden fixtures (`golden-audits.ts`). Benchmark figures are quoted verbatim; meters and readouts restate the same figure.
- **Reduced motion:** no pin, no Lenis, no marquee loop or beam pulse, every transform removed and every line at full opacity.
- **Landing header** (`landing-header.tsx`): 4 anchors (`Overview`, `Walkthrough`, `Comparison`, `References`) inline at `>= 1024px`, a 4-column 44px row below; active anchor from an `IntersectionObserver` (`aria-current="location"`); a 2px `--accent-primary` hairline scaled by `--scroll-progress`.

### Shared primitives (`src/components/ui/`, sources in `docs/DESIGN-RESOURCES.md`)
| Primitive | Pattern source | Used in |
| :--- | :--- | :--- |
| `AnimatedNumber` | React Bits `CountUp`, NumberFlow | Dossier score and tariff, report readouts, `/coder` focal card and checklist count, `/auditor` KPI strip, `/fhir-inspector` rule count and ledger matches |
| `SlidingTabs` | 21st.dev / shadcn animated tab indicator | Walkthrough stages below 1024px, `/auditor` risk tier and workflow status filters, `/fhir-inspector` bundle presets. WAI-ARIA radio group (Arrow keys, Home, End) |
| `SpotlightCard` | 21st.dev / Aceternity spotlight card | Report cards, pipeline steps, comparison ledger, workspace ledger, `/coder` narrative and result sheets, `/fhir-inspector` panels |
| `FhirMarquee` | Magic UI `Marquee` | Divider between walkthrough and comparison |
| `SignalBeam` | Magic UI `AnimatedBeam` | Walkthrough signal rail, flagged edges in the `/auditor` evidence graph |

Walkthrough data is never typed by hand: every value in the specimen card (token, checklist, overlap dates, DUR results, sub-scores, tiers) comes from `auditClaimBundle()` on the golden fixtures and `RISK_TIERS`.

## 9. T22 Surface Polish

- **Canvas and cards:** light canvas `#F8FAFC`, subtle well `#F1F5F9`, text `#0F172A` / muted `#475569`, hairlines `rgb(226 232 240 / 0.8)`. `.ws-sheet` now carries a hairline border and `--shadow-card` (soft ambient `shadow-sm`). `--border-strong` is unchanged (>= 3:1 on the new canvas).
- **Tier tones:** Rose for Payer review 60-100 (`#9F1239` on `#FFE4E6`), Amber for Coder hold 20-59 (`#92400E` on `#FEF3C7`), Emerald for Fast-track 0-19 (`#065F46` on `#D1FAE5`), each >= 6.9:1. Solid tones (`--tier-*-solid`) fill the risk meter and filter dots only, never text.
- **Triage queue:** segmented filter bars (`.seg`, active segment lifts onto white with an inset `--border-strong` ring), faceted pill counts, compact risk meter (`RiskMeter`), selected-row 3px accent bar, hover inset bar (rows lift into cards below 768px), resolved-row flash and confirmation toast, empty state `All claims in this view have been resolved` with `Show resolved` / `All statuses`.
- **AI status (`GeminiStatus`):** `Gemini Live · model · ms` (emerald), `Gemini analyzing` (accent, pulsing dot, shimmer on the affected field), `Gemini fallback · HTTP status · model` (amber, reason in the tooltip and screen-reader text), `Gemini ready`, `Lexicon only`.
- **Landing:** sans display headline, hero ambience, and a 4-step triage pipeline preview (Ingest, Risk score, Tier routing, Human decision) computed from `auditClaimBundle()` on CLM-2026-0104. The step is labelled `Risk score`, not `AI risk score`: the score is the deterministic rules engine; Gemini only extracts narrative signals.
- **Mono:** IBM Plex Mono stays limited to claim IDs, ICD-10 codes, FHIR references, currency in tables, and scores.
