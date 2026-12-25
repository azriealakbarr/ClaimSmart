# ClaimSmart Design Resources

Curated frontend reference catalog for ClaimSmart, maintained alongside `docs/08-DESIGN.md`. The product principle is **clinical clarity on the surface, deterministic verification in the engine**. Prefer functional, low-noise components for hospital coder and payer auditor workflows, paired with purposeful scroll-linked and state-transition motion that helps operators read evidence changes immediately.

## Curated Component & Motion Catalog

All links below point to official registries and documentation. Select free/open-source tiers when a catalog offers Pro bundles. Before adopting any external source snippet, inspect its license and dependency tree, preserve required copyright notices, and adapt all styling to ClaimSmart's semantic CSS tokens (`--bg-canvas`, `--accent-primary`, `--tier-*`).

| Resource | Role in ClaimSmart | Adoption Method |
| --- | --- | --- |
| [21st.dev](https://21st.dev/) | Editorial hero frames, structured clinical tables, triage badges, alert panels | Search official component catalog and inspect registry metadata. Follow each author's component license. |
| [React Bits](https://reactbits.dev/) | Count-up numeric transitions, text reveal choreography, subtle interactive landing micro-motion | Copy TS-TW source from the official `@react-bits` registry or Code tab. Verify [repository license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) (MIT + Commons Clause). |
| [shadcn/ui](https://ui.shadcn.com/) | Accessible button, dialog, drawer, table, tab, and form control patterns | Copy source from official docs or CLI and remap to ClaimSmart semantic tokens. |
| [Magic UI](https://magicui.design/) | Animated number tickers, SVG signal paths, structured landing diagrams | Use free component source from official docs with zero heavy runtime overhead. |
| [Aceternity UI](https://ui.aceternity.com/) | Architectural stage lighting, scroll-linked narrative reveals, interactive specimen framing | Select free components only; strip neon/glassmorphism defaults to match the Clinical Editorial palette. |
| [Kibo UI](https://www.kibo-ui.com/) | Structured queue tables, status pills, document dropzones | Inspect keyboard focus behavior, dependency versions, and accessibility before adoption. |
| [coss ui](https://coss.com/ui) | Accessible form inputs, comboboxes, and structured select controls | Reference interaction patterns and prefer existing native/ClaimSmart primitives first. |
| [ReUI](https://reui.io/) | High-density clinical workspace layouts, KPI strips, and ledger tables | Adapt free structural patterns to `.data-table` and semantic surface tokens. |
| [Tailark](https://tailark.com/) | Editorial hero framing, structured comparison ledgers, architectural footers | Use free structural layouts and replace generic SaaS copy with cited clinical content. |
| [Cult UI](https://www.cult-ui.com/) | Streaming AI extraction feedback and structured draft-composer interactions | Reference free core patterns for optional Gemini Flash narrative extraction and query drafting. |

Component counts, free quotas, and repository maintenance status may change over time. Always verify the upstream license and dependency footprint before adding external source code.

## Optional Specialized Packages

Evaluate native Web, React 19, and CSS primitives before installing any package below (and obtain approval per `docs/06-WORKFLOW.md` before adding new dependencies to `package.json`):

| Package | Use Case | Source |
| --- | --- | --- |
| Sonner | Accessible status toasts for claim submission and adjudication confirmation | https://sonner.emilkowal.ski/ |
| Vaul | Mobile bottom-sheet drawer for clinical evidence inspection | https://vaul.emilkowal.ski/ |
| cmdk | Keyboard command palette for jumping across claims, ICD-10 rules, and workspaces | https://cmdk.paco.me/ |
| NumberFlow | Smooth tabular-num transitions for risk scores and DRG tariff deltas | https://number-flow.barvian.me/ |
| Lenis | Optional smooth scroll smoothing on the marketing landing route (`/`) | https://lenis.darkroom.engineering/ |

## Adopted in ClaimSmart (T22)

The registries could not be reached from the build sandbox, so each primitive was rewritten from the documented public pattern with no runtime dependency, and every color maps to ClaimSmart tokens:

- `src/components/ui/animated-number.tsx`: React Bits `CountUp` / NumberFlow pattern, rAF tween written into the text node.
- `src/components/ui/sliding-tabs.tsx`: 21st.dev / shadcn sliding indicator, `ResizeObserver` + `translate3d`.
- `src/components/ui/spotlight-card.tsx`: 21st.dev / Aceternity spotlight, teal `--spotlight-*` tokens only.
- `src/components/ui/fhir-marquee.tsx`: Magic UI `Marquee`, CSS-only loop that pauses on hover.
- `src/components/ui/signal-beam.tsx`: Magic UI `AnimatedBeam`, `pathLength={1}` dash pulse.
- `lenis` (approved package) in `src/components/landing/smooth-scroll.tsx`.

## Feature-to-Resource Mapping

| Surface / Phase | Clinical & Editorial Need | Recommended Pattern / Resource |
| --- | --- | --- |
| **Landing (`/`)** | Full-viewport clinical opening chamber, scroll-linked `--scene-p` manifesto reveal, interactive `PreAuditDossier`, sticky 4-stage FHIR walkthrough, monumental deep-teal closing band | Native `useScrollScene` + `requestAnimationFrame` CSS `--scene-p`, architectural radial ceiling light, React Bits count-up patterns, Tailark / Magic UI structural rhythm |
| **Coder Pre-Audit (`/coder`)** | Live clinical evidence checklist, DRG upcoding fix simulation, optional Gemini Flash extraction chip, physician query composer | Native ClaimSmart primitives, Cult UI AI-status patterns, tabular-num score meter |
| **Payer Auditor Queue (`/auditor`)** | High-density triage ledger, interactive SVG `EvidenceGraph`, workflow status vs risk tier separation, CSV export | `.data-table` editorial ledger, ReUI / shadcn table patterns, keyboard-accessible filter pills |
| **FHIR & Privacy Inspector (`/fhir-inspector`)** | Live HL7 FHIR R4 Zod validator, triggered rule findings breakdown, salted SHA-256 pseudonymization workbench | Native monospace workbench, accessible `aria-live` validation status bar |

All UI surfaces remain strictly presentation and interaction layers over ClaimSmart's deterministic audit engines (`src/lib/engine/`). Risk scores (`0-100`), tier thresholds (`<20`, `20-59`, `>=60`), cross-facility temporal conflicts, and HIRA-style DUR alerts are always computed deterministically.

## Local Paths & Authoring Conventions

- All Next.js application source lives in `src/` with path alias `@/*` mapped to `src/*`.
- Shared UI primitives live in `src/components/ui/`; shell chrome in `src/components/shell/`; landing choreography in `src/components/landing/`; workspace views in `src/components/coder/`, `src/components/auditor/`, and `src/components/fhir/`.
- Global styles and semantic light/dark tokens live in `src/app/globals.css`. Always follow `docs/08-DESIGN.md` and `docs/07-RULES.md`.
- Maintain 100% English UI copy, zero em-dashes, full keyboard navigation (`:focus-visible`), `>= 44px` mobile touch targets, zero horizontal overflow at `375x812`, and strict `@media (prefers-reduced-motion: reduce)` fallbacks.

## Registry Inspection Commands (Optional)

When evaluating external registry snippets from the repository root, inspect metadata and source before copying anything into `src/`:

```bash
npx shadcn@latest info
npx shadcn@latest search @react-bits -q CountUp
npx shadcn@latest view @react-bits/CountUp-TS-TW
```

Always remap imported snippets to ClaimSmart's CSS custom properties (`--bg-canvas`, `--bg-surface`, `--text-primary`, `--accent-primary`, `--tier-*`) and verify that `npm test`, `npm run typecheck`, `npm run lint`, `npx knip`, and `npm run build` all pass with zero warnings or dead code.
