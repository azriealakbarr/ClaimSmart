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
| `--border-strong` | `#8C96A0` | `#536779` | `>= 3.1:1` interactive input and button boundary meeting WCAG non-text contrast |
| `--accent-primary` | `#0B5D5B` | `#3CC2BE` | `>= 7.5:1` Clinical Deep Teal reserved strictly for primary CTA, active route, and verified FHIR links |
| `--accent-hover` | `#084947` | `#5CD1CD` | Distinct hover state paired with border/translate shift (`R-39`) |
| `--accent-on-primary` | `#FFFFFF` | `#072423` | `>= 7.7:1` foreground text on primary action buttons |
| `--accent-soft` | `#E1F1F0` | `#113536` | Active navigation pill and selected claim row highlight |
| `--accent-on-soft` | `#084543` | `#9CE7E4` | `>= 8.4:1` text inside active navigation and FHIR resource tags |
| `--tier-fast-bg` / `--tier-fast-fg` | `#E3F4EA` / `#115E38` | `#113322` / `#86EFAC` | `>= 6.9:1` Fast-Track (`< 20`) status paired with `CheckCircle2` icon + text |
| `--tier-warn-bg` / `--tier-warn-fg` | `#FCEFD9` / `#7C4305` | `#3A2509` / `#FCD34D` | `>= 6.8:1` Tier 1 Coder Warning (`20-59`) & Sandbox badge paired with `AlertTriangle` icon + text |
| `--tier-crit-bg` / `--tier-crit-fg` | `#FCE8E8` / `#991B1B` | `#3D1518` / `#FCA5A5` | `>= 7.3:1` Tier 2 High-Risk Flag (`>= 60`) paired with `OctagonAlert` icon + text |
| `--focus-ring` | `#0B5D5B` | `#5CD1CD` | `2px solid` with `2px` offset on `:focus-visible` across all interactive elements (`R-32`) |

---

## 3. Typography & Radius System (`R-06`, `R-11`, `R-31`)

All fonts are self-hosted via `next/font/google` (`R-40`), never render-blocking `<link>` stylesheets:

1. **`Newsreader` (`--font-serif`):** Used exclusivamente for editorial display headlines on `/` and formal dossier titles.
   - *Reason:* Evokes medical journal and regulatory adjudication authority, setting ClaimSmart apart from generic tech-startup sans-serif templates.
2. **`Plus Jakarta Sans` (`--font-sans`):** Primary UI body, form labels, tables, and large Risk Score numerals (`font-variant-numeric: tabular-nums`).
   - *Reason:* High x-height legibility for dense clinical descriptions and aligned tabular tariff/vital comparisons.
3. **`IBM Plex Mono` (`--font-mono`):** Restricted strictly to `12px-13px` structured codes (`ICD-10` codes, claim IDs, FHIR resource paths, `sha256:` tokens, and raw FHIR JSON).
   - *Reason:* Distinguishes machine-verifiable identifiers from clinical prose; never used for large headings (`R-06`).

### Deliberate Radius Hierarchy (`R-11`)
- `--radius-xs: 6px` -> Inline FHIR resource tags and code chips (sharp technical precision).
- `--radius-sm: 10px` -> Form inputs, buttons, and filter controls.
- `--radius-md: 14px` -> Workspace cards, dossier sheets, and modals.
- `--radius-pill: 9999px` -> Reserved ONLY for semantic risk tier badges and the `Simulated FHIR Sandbox` status pill (never applied globally to buttons/cards/inputs).

---

## 4. One-Line Decision Ledger & Purpose-Gate Reasons (`R-31`)

- **Why no gradients, glows, glassmorphism, or background grids?** Clinical coders and insurance auditors read dense text and numeric evidence; flat paper-and-ink contrast maximizes scan speed (`R-01`, `R-07`, `R-10`, `R-13`).
- **Why selective elevation shadow (`0 12px 32px -12px rgba(15, 20, 24, 0.14)`) only on modals and the Hero Dossier Sheet?** Marks true z-axis overlay hierarchy without making workspace panels float (`R-12`).
- **Why custom geometric FHIR cross-check mark SVG?** User-approved geometric emblem combining a medical cross and an audit checkmark at `24x24` viewBox (`R-23`).
- **Why domain-specific icons (`FileCheck2`, `Stethoscope`, `Pill`, `GitCompareArrows`, `ShieldCheck`, `AlertTriangle`, `OctagonAlert`, `CheckCircle2`, `RotateCcw`, `Sun`, `Moon`)?** Every glyph maps 1:1 to a concrete clinical, pharmacy, or audit status; zero sparkles, stars, lightning bolts, or robots (`R-04`).
- **Why asymmetric section rhythm (`RHYTHM 3`) on `/`?** Four structurally distinct sections (1: `7/5` Editorial Hero + Live Interactive Dossier; 2: Horizontal 5-Node FHIR-to-Engine Pipeline Strip; 3: `4/8` Sticky Benchmark Ledger comparing Post-Payment vs Field Scrubbers vs ClaimSmart; 4: Two-Zone Regulatory & Open-Source Attribution Colophon) avoid monotonous centered-heading card grids (`R-05`, `R-14`).
- **Why specific action CTAs?** Buttons state exact clinical actions: `Open Coder Workspace`, `Inspect Payer Queue`, `Apply Suggested Clinical Alignment`, `Submit Claim to Payer`, `Record Audit Verdict`, `Validate FHIR R4 Bundle` (`R-15`).
- **Why transition motion (`180ms cubic-bezier(0.2, 0.8, 0.2, 1)`) on `/` interactive dossier switching and `hover/active` states?** Guides the judge's eye directly to the Risk Score and Tariff Variance delta when toggling Before vs After Fix, and disables cleanly under `prefers-reduced-motion: reduce` (`R-19`, `R-39`).

---

## 5. Hard Anti-Slop Checklist for Implementation
- Zero em-dashes in any text (`R-02`).
- Responsive at `375px`, `768px`, and `1440px` with zero horizontal overflow; data tables stack or scroll inside bounded containers on mobile; touch targets `>= 44px` below `1200px` (`R-03`).
- Every data view in `/coder`, `/auditor`, and `/fhir-inspector` implements explicit **Loading**, **Empty**, and **Error** states (`R-27`).
- Every synthetic patient/claim view displays the **`Simulated FHIR Sandbox`** badge (`R-38`).
- Zero fake statistics, zero fake testimonials, zero dead links (`R-17`, `R-18`, `R-24`, `R-26`, `R-36`).
