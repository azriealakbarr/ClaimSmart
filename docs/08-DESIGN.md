---
version: "2.0"
name: "ClaimSmart"
description: "Editorial clinical print and kinetic paper-dossier storytelling on landing; calm, high-density audit ledger in workspaces. Warm paper canvas, deep clinical teal authority, and deterministic evidence clarity."
colors:
  canvas: "#F6F4EE"
  canvas-dark: "#0E1417"
  surface: "#FFFFFF"
  surface-dark: "#161E24"
  surface-muted: "#ECE9E1"
  surface-muted-dark: "#1F2A32"
  surface-mist: "#E6EFEA"
  surface-mist-dark: "#101B1D"
  on-surface: "#12181B"
  on-surface-dark: "#EEF2F5"
  on-surface-muted: "#4F5A62"
  on-surface-muted-dark: "#A0B0BC"
  border: "#D9D5CA"
  border-dark: "#2B3842"
  border-strong: "#7A848D"
  border-strong-dark: "#64798D"
  primary: "#0B5D5B"
  primary-dark: "#3CC2BE"
  primary-hover: "#084947"
  primary-hover-dark: "#5CD1CD"
  on-primary: "#FFFFFF"
  on-primary-dark: "#072423"
  accent-soft: "#E1F1F0"
  accent-soft-dark: "#113536"
  on-accent-soft: "#084543"
  on-accent-soft-dark: "#9CE7E4"
  surface-inverse: "#111A1D"
  on-inverse: "#F5F4F0"
  on-inverse-muted: "#A8B7BE"
  on-inverse-accent: "#5CD1CD"
  tier-fast-bg: "#D1FAE5"
  tier-fast-fg: "#065F46"
  tier-fast-solid: "#059669"
  tier-warn-bg: "#FEF3C7"
  tier-warn-fg: "#92400E"
  tier-warn-solid: "#D97706"
  tier-crit-bg: "#FFE4E6"
  tier-crit-fg: "#9F1239"
  tier-crit-solid: "#E11D48"
  focus: "#0B5D5B"
  focus-dark: "#5CD1CD"
typography:
  landing-editorial:
    fontFamily: "Instrument Serif"
    fontSize: "clamp(3rem, 7.6vw, 6.75rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.03em"
  landing-section-title:
    fontFamily: "Instrument Serif"
    fontSize: "clamp(2.1rem, 4.6vw, 4rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.025em"
  landing-lead:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "clamp(1rem, 1.35vw, 1.18rem)"
    fontWeight: 400
    lineHeight: 1.6
  display:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.3
  metric:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.05
  body:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: "IBM Plex Mono"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.45
rounded:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "24px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  landing-section-y: "112px"
  landing-section-y-mobile: "64px"
components:
  landing-navbar-top:
    position: "fixed"
    width: "100%"
    backgroundColor: "transparent"
    borderBottom: "1px solid {colors.border}"
  landing-navbar-floating:
    position: "fixed"
    width: "min(92vw, 760px)"
    rounded: "{rounded.pill}"
    backgroundColor: "rgba(255, 255, 255, 0.86)"
    backdropFilter: "blur(14px)"
    border: "1px solid {colors.border}"
  living-claim-folio:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    border: "1px solid {colors.border}"
    rounded: "{rounded.md}"
    shadow: "0 24px 60px -24px rgba(15, 23, 42, 0.22)"
  workspace-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    border: "1px solid {colors.border}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  workspace-focal-inverse:
    backgroundColor: "{colors.surface-inverse}"
    textColor: "{colors.on-inverse}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    border: "1px solid {colors.border-strong}"
    rounded: "{rounded.pill}"
    height: "44px"
---

# 08 - DESIGN: Visual System, Anti-AI-Slop Governance & Kinetic Landing Architecture

> Single source of truth for ClaimSmart's visual language, semantic tokens, typography, component governance, and scroll choreography.
> Format follows structured design-token frontmatter + separated area rules. Never invent ad-hoc colors, shadows, or generic SaaS card templates outside these tokens.

## 1. Area Map (Read First Before Any UI Work)

| Area | Applies To | Mode | Read Section |
| --- | --- | --- | --- |
| **Shared** | All routes and `src/components/ui/**`, `src/components/shell/**` | Shared tokens & accessibility | Sections 2 and 3 |
| **Area 1: Landing (`/`)** | `src/app/(marketing)/**`, `src/components/landing/**` | Persuade · Kinetic Editorial Print | Section 4 (ignore workspace card geometry) |
| **Area 2: Workspaces** | `src/app/(workspace)/**`, `src/components/coder/**`, `src/components/auditor/**`, `src/components/fhir/**` | Operate · Calm Audit Ledger | Section 5 |

**Hard separation rule:** Landing (`/`) must NEVER inherit dense operational form cards or boxed SaaS widgets from Area 2. Workspaces must NEVER inherit theatrical splash screens or pinned scroll hijacks from Area 1.

---

## 2. Anti-AI-Generated Component Governance Table

Every UI decision must pass the **Hand-Crafted Studio Test**. If a component resembles an auto-generated SaaS landing page, replace it with the governed pattern below:

| Pattern / Element | BANNED (AI-Generated Tell) | REQUIRED (Hand-Crafted ClaimSmart Pattern) |
| --- | --- | --- |
| **Landing Hero** | Generic 7/5 split with eyebrow pill + H1 + 2 buttons + dense 20-line HTML form card on the right, or a copied dark-chamber `( [card] )` frame | Editorial typography (`Instrument Serif` + `Plus Jakarta Sans`) on warm alabaster paper canvas paired with the **Living Claim Folio** entering continuously from the splash intro |
| **Landing Navbar** | Static bulky sticky header with a 4-column underlined mobile grid bar | Starts flush and anchored at top (`top: 0`, full width with hairline rule), then morphs smoothly into a **compact floating capsule navbar** (`border-radius: 9999px`) on scroll |
| **Card Surfaces on `/`** | Repetitive rounded white cards with `1px` borders, drop shadows, radial hover-glow (`SpotlightCard`), or 3-column icon feature grids | **Zero generic feature cards on `/`.** Use full-bleed color-tone bands (`#F6F4EE` Warm Paper -> `#E6EFEA` Clinical Mist -> `#0B5D5B` Deep Teal), `1px` editorial hairlines, open typographic spreads, and the single traveling **Living Claim Folio** |
| **Motion & Scroll** | One-shot `IntersectionObserver` fade-ins that freeze permanently, or infinite generic badge marquees (`FhirMarquee`) | **Continuous scroll-scrubbed choreography** (`--page-p` and per-section `--scene-p` from `0` to `1` via `requestAnimationFrame` + `Lenis` smooth scroll) where the Living Claim Folio, typography illumination, SVG routing paths, and numerals move continuously both down and up |
| **Typography** | Uniform sans-serif (`Plus Jakarta Sans` or `Inter`) across every heading and paragraph | High-contrast editorial pairing: **`Instrument Serif`** (normal + italic) for monumental display statements on `/`, **`Plus Jakarta Sans`** for crisp body/UI, and **`IBM Plex Mono`** strictly for claim IDs, ICD-10 codes, FHIR refs, hashes, and tabular scores |
| **Visuals & Proof** | Decorative purple/blue gradients, glassmorphism blur orbs, stock illustrations, fake testimonials, or fabricated stats | Tactile paper-insurance **Living Claim Folio** artifact, bespoke minimalist SVG clinical routing line-art, real deterministic `auditClaimBundle()` live values, and strictly cited WHO / OECD / HIRA figures |
| **Punctuation & Data** | Em-dashes, hype buzzwords ("revolutionary", "10x", "AI-powered magic"), or unlabelled synthetic data | Zero em-dashes anywhere in UI/docs; explicit `Simulated FHIR Sandbox` labeling; honest distinction between deterministic scoring (`0-100`) and optional Gemini narrative extraction |

---

## 3. Shared Tokens, Themes & Accessibility

- **Themes:** Both Light (Warm Clinical Paper `#F6F4EE`) and Dark (Deep Clinical Slate `#0E1417`) are first-class with a persistent toggle.
- **WCAG AA Contrast:** Primary text `>= 14:1`, muted labels `>= 5.9:1`, strong interactive borders `>= 3.0:1`, status tier badges (`Fast-track`, `Coder warning`, `Payer review`) `>= 6.8:1` paired with icon + text (never color alone).
- **Touch & Keyboard:** Minimum `44px` touch targets on mobile, visible `2px` `:focus-visible` ring in `--focus-ring`, zero horizontal overflow at `375x812` and `1440x900`.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Skip splash transition immediately, disable `Lenis` and scroll transforms, render the Living Claim Folio cleanly in its settled layout, and show all text at full opacity.

---

## 4. Area 1: Landing Page (`/`): Kinetic Paper-Dossier Choreography

### Core Signature Concept: The Living Claim Folio (Splash to Footer)
Because ClaimSmart audits healthcare insurance claims before payment, the landing page centers on **one continuous, tactile physical artifact**: **The Living Claim Folio** (a layered, paper-textured HL7 FHIR R4 healthcare insurance claim sheet carrying the **ClaimSmart FHIR Cross-Check Seal** and clean typographic metadata for `CLM-2026-0104`).

Instead of static disconnected sections, the **Living Claim Folio + ClaimSmart emblem & wordmark** opens in a crisp **Splash Sequence** and **travels continuously with the user across every scroll section from top to footer**, smoothly transforming its position (`translate3d`), subtle 3D paper tilt (`rotateX` / `rotateY`), scale, and active clinical audit stamp proportionally to scroll progress (`--page-p` and `--scene-p`) with zero per-frame React re-renders.

### Navbar Transformation (Anchored -> Floating Capsule)
- **At `scrollY < 48px` (Top of Overview):** Anchored flush to the top edge (`width: 100%`, subtle bottom hairline, transparent over the warm paper canvas), showing `ClaimSmart` mark on the left, concise section links in the center, and Theme Toggle + `Launch Sandbox` pill on the right.
- **At `scrollY >= 48px` (Scrolling Down):** Smoothly transitions (`320ms cubic-bezier(0.2, 0.8, 0.2, 1)`) into a **centered floating capsule navbar** (`top: 14px`, `border-radius: 9999px`, `backdrop-filter: blur(14px)`, crisp hairline border and subtle elevation shadow) with an integrated hairline scroll-progress indicator.

### Splash Intro -> Seamless Hero Handoff
- On initial landing load, the **ClaimSmart FHIR Cross-Check Seal**, typographic wordmark and sub-text assemble while the live **Living Claim Folio** is FLIP-mapped (prefix `translate3d` + `scale` + `rotate` on its own transform) onto a compact slot below them, showing only `CLM-2026-0104` on the paper. The beat holds for a readable `1500ms`.
- A `700ms` flight (`cubic-bezier(0.22, 1, 0.36, 1)`) follows, with no blank paper and no dwell at the destination:
  - The seal ring and circular legend dissolve (`opacity: 0`, `scale(1.16)`, first `220ms`) while only the bare FHIR cross-check mark flies onto the navbar `BrandMark` (`data-splash-brand-target`).
  - The wordmark wrapper flies onto the navbar wordmark with two stacked layers: the `Instrument Serif` splash layer fades out over the first `55%` of the move, and a `Plus Jakarta Sans` layer typeset from the live navbar style fades in from `25%` to `75%`, so it lands pixel-identical.
  - The sub-text fades out (`opacity: 0`, `translateY(-6px)`).
  - The folio expands into the hero slot (`data-splash-folio-target`) with `CLM-2026-0104` visible throughout; its two backing sheets fan out and its remaining rows (DRG, tariff, risk index, vitals, stamp) reveal from `20%` to `85%` of the move.
  - The live navbar brand shows and the overlay unmounts on the frame the flight lands.
- Skipped at once under `prefers-reduced-motion: reduce`, on a `#hash` landing, or when the visitor clicks, presses `Escape` / `Tab`, or scrolls. Without JavaScript a CSS failsafe lifts the overlay after `4s`.

### Exact 6-Section Landing Flow (`src/app/(marketing)/page.tsx`)

1. **`Overview` (Hero + Pre-Payment Gap Manifesto):**
   - **Hero opening (`#overview`):** Bright, luminous warm paper canvas (`#F6F4EE` light / `#0E1417` dark) with monumental `Instrument Serif` display headline (`"Clinical proof, verified *before* the claim leaves."`), concise subtitle, dual pill CTAs (`Open Coder Pre-Audit`, `Inspect Payer Queue`), and the **Living Claim Folio** positioned at right/center-right with subtle pointer-reactive paper tilt and live `84/100 · DRG-391-MCC · $2,140` stamp.
   - **Pre-Payment Gap (`#manifesto`):** Seamless scroll-scrubbed editorial manifesto directly below. As the user scrolls, the **Living Claim Folio** glides across to anchor beside the scrolling lines while each sentence illuminates smoothly (`--scene-p`) and the Folio's clinical stamp shifts from `SUBMITTED` to `AUDITING FHIR R4`.

2. **`Audit Specimen with Deterministic Routing Flow` (`#walkthrough`):**
   - Full-bleed **Soft Clinical Mist** band (`#E6EFEA` light / `#101B1D` dark).
   - Pinned scroll-choreographed stage (`useScrollScene(4, "pinned")`): the **Living Claim Folio** docks into the interactive **Audit Specimen** workbench, unfolding its real deterministic layers computed live via `auditClaimBundle()` on `CLM-2026-0104`:
     1. `01 · Privacy Gate` (Salted SHA-256 pseudonym token before cross-claim indexing),
     2. `02 · Clinical-Code Evidence Matcher` (`R57.1` vs `BP 118/76`, `Lactate 1.1`, discharge narrative negation),
     3. `03 · Cross-Facility & HIRA DUR Gate` (overlap timeline + duplicate active ingredient / 30-day refill / DDI checks),
     4. `04 · Deterministic Routing Flow` (`Fast-Track <20` / `Coder Warning 20-59` / `Payer Review 60-100`) with a tactile interactive **`Simulate FHIR Fix`** toggle that animates the Folio live from `84 -> 06` and `$2,140 -> $680`.
   - Paired with minimalist animated SVG routing paths (`stroke-dashoffset` scrubbed smoothly by `--scene-p`).

3. **`Published Context` (`#context`):**
   - Returns to the open **Warm Paper** canvas (`#F6F4EE` light / `#0E1417` dark).
   - The **Living Claim Folio** scales down cleanly to the margin as a compact clinical provenance stamp while three monumental print-magazine typographic spreads separated ONLY by `1px` hairlines present the cited baselines (zero boxed cards):
     - **`20 to 40%`** (WHO, 2010 `[1]`),
     - **`Up to 1/5`** (OECD, 2017 `[2]`),
     - **`Since 2010`** (HIRA DUR, 2021 `[3]`).
   - Scroll-scrubbed numeric and horizontal rule fills respond smoothly as the band moves through the viewport.

4. **`Architecture Comparison with Live Interactive Workspaces` (`#comparison`):**
   - Pure hairline typographic comparison ledger (`Claim Scrubber` vs `Post-Payment Sampling` vs `ClaimSmart Pre-Audit`) laid directly on the open paper canvas (zero outer box shadows or glow).
   - Flows directly into the **Live Interactive Workspaces** index (`01 /coder`, `02 /auditor`, `03 /fhir-inspector`) structured as generous hairline editorial rows where hovering or focusing a row updates the traveling **Living Claim Folio** preview with live scenario metrics from `auditClaimBundle()`.

5. **`References` (`#references`):**
   - Clean two-column academic colophon listing numbered references `[1]` to `[4]` (WHO 2010, OECD 2017, HIRA DUR 2021, HL7 FHIR R4) on the left and the explicit `Simulated FHIR Sandbox` scope notice on the right.

6. **`Footer` (Monumental Deep Clinical Teal Closing Band):**
   - Full-bleed Deep Clinical Teal (`#0B5D5B`) architectural footer where the **Living Claim Folio + ClaimSmart Seal** settles cleanly beside the `Instrument Serif` closing call to action (`"Verify clinical evidence before adjudication, not after denial."`), solid white primary CTA, structured workspace/section links (`Workspaces` 3 rows; `Sections` 6 links in 2 columns x 3 rows), and an oversized edge-to-edge **`CLAIMSMART`** wordmark centered on the band (flex centering, `letter-spacing: -0.01em`, kerning on, `0.025em` optical margin after `L`) whose scroll parallax settles at exactly `0` once the band is fully revealed.

### Module Structure for Landing (`src/lib/landing/` & `src/components/landing/`)
- `src/lib/landing/scroll.ts` (+ unit tests): pure scroll math (`clamp01`, `sceneProgress`, `stepIndex`, `lerp`, `stationProgress`, `folioPoseForProgress`).
- `src/components/landing/smooth-scroll.tsx`: `Lenis` smooth scroll (disabled on reduced motion).
- `src/components/landing/landing-splash.tsx`: `1500ms` splash hold plus `700ms` flight of the bare mark, dual-layer wordmark and live folio into the navbar brand and hero folio slot (FLIP math in `src/lib/landing/flip.ts` + unit tests).
- `src/components/landing/living-claim-folio.tsx`: the persistent, scroll-choreographed paper healthcare insurance dossier + ClaimSmart seal that travels from splash to footer.
- `src/components/landing/landing-header.tsx`: flush top navbar morphing into a centered floating capsule navbar on scroll.
- `src/components/landing/landing-overview.tsx`: Hero + scroll-scrubbed Pre-Payment Gap manifesto.
- `src/components/landing/landing-specimen.tsx`: Pinned Audit Specimen + Deterministic Routing Flow + interactive FHIR fix.
- `src/components/landing/landing-context.tsx`: Monumental hairline Published Context (WHO / OECD / HIRA).
- `src/components/landing/landing-comparison.tsx`: Pure hairline Architecture Comparison + Live Interactive Workspaces preview ledger.
- `src/components/landing/landing-references.tsx`: Numbered academic references + sandbox scope.
- `src/components/shell/site-footer.tsx`: Monumental Deep Clinical Teal closing band.

---

## 5. Area 2: Operational Workspaces (`/coder`, `/auditor`, `/fhir-inspector`)

Workspaces operate in **Calm Audit Ledger** mode (`ENERGY 1 / RHYTHM 2 / MOTION 1`):
- **Layout:** Collapsible `AppShell` sidebar on desktop (workspace content centered in `<main>` at `max-width: 80rem` with `16 / 24 / 32px` side padding, so left and right margins stay equal with the sidebar expanded or collapsed), clean drawer on mobile, crisp `.ws-sheet` sheets on `--bg-canvas`, and **one inverse focal card (`--bg-inverse`) per view** for the primary decision readout (risk score, tier, tariff variance).
- **Tables & Filters:** `.data-table` editorial tables with hairline dividers, `tabular-nums` alignment, segmented filter pills (`SlidingTabs`), and explicit separation between **Risk Tier (`Payer review 60-100`)** and **Workflow Status (`Needs decision` vs `Resolved`)**.
- **AI Status Clarity:** Gemini Flash narrative extraction and query drafting always display explicit live status (`Gemini Live`, `Gemini ready`, `Gemini fallback`, or `Lexicon only`) and never obscure deterministic risk scoring.
- **Evidence Visualization:** Interactive SVG `EvidenceGraph` with directional signal edges on flagged contradictions, keyboard-accessible node selection, and responsive mobile fallback.
