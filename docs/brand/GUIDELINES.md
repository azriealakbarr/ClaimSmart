# ClaimSmart: Logo & Icon Guidelines

> Master SVGs live in this folder. Rebuild every file with `python3 docs/brand/build.py` (needs `fonttools`). Visual check: open `board.html`.

## 1. Idea

A medical plus with an audit tick cut through it: **the FHIR cross-check**. The plus stands for the clinical record, and the tick stands for the claim being checked against that record before payment. The mark is one idea in one shape.

The plus is **always teal, never red**. A red cross on white is a protected emblem under the Geneva Conventions and national Red Cross laws (for example Indonesia UU 1/2018 tentang Kepalangmerahan). Rounded terminals, the teal fill and the tick knockout keep the mark clearly apart from the protected emblem.

## 2. Construction (256 grid)

| Part | Master (`claimsmart-symbol.svg`) | Small cut (`claimsmart-symbol-small.svg`) |
| :--- | :--- | :--- |
| Plus arm width | 80 (x = 88..168) | 92 (x = 82..174) |
| Plus reach from centre | 112 (16..240) | 116 (12..244) |
| Terminals | Full semicircle, r 40 | Full semicircle, r 46 |
| Tick stroke | 24, round caps, round outer join | 32, round caps, round outer join |
| Tick points | (62,120) > (114,166) > (192,110) | (64,124) > (112,168) > (188,110) |

- The tick is a knockout, not a second colour. Both marks are one filled path (clockwise plus, counter-clockwise tick) so they render the same in browsers, Figma, satori and print RIPs.
- The small cut is used automatically for the favicon, `src/app/icon.svg`, the app tile and the 28 px header mark. Use it for anything below **32 px**.

## 3. Files

| Need | File |
| :--- | :--- |
| Primary lockup, light ground | `claimsmart-horizontal.svg` (also `public/claimsmart-horizontal.svg`) |
| Lockup on dark ground | `claimsmart-horizontal-on-dark.svg` |
| One colour | `claimsmart-horizontal-black.svg`, `claimsmart-horizontal-white.svg` |
| Symbol only | `claimsmart-symbol.svg` (also `public/`), `-on-dark`, `-black`, `-white` |
| Symbol below 32 px | `claimsmart-symbol-small.svg` |
| Wordmark only | `claimsmart-wordmark.svg` |
| App / touch icon | `claimsmart-app-tile.svg` (white small cut on teal, 20% safe padding) |
| Favicon | `favicon.svg` (copied to `public/favicon.svg` and `src/app/icon.svg`) |
| Board | `board.html` |

`favicon.svg` carries a `prefers-color-scheme: dark` rule that swaps the fill to `#3CC2BE`, so the tab icon stays visible in dark browser chrome.

### Wiring in the app
- `src/app/icon.svg` uses the Next.js App Router file convention. Next emits `<link rel="icon" href="/icon.svg" type="image/svg+xml">` on every route, so no `metadata.icons` entry is needed (adding one would duplicate the tag).
- The header mark in `src/components/shell/brand-mark.tsx` (used by `src/components/landing/landing-header.tsx` and the AppShell) inlines the small-cut path with `fill="var(--accent-primary)"`, so it follows the Light/Dark theme tokens.

## 4. Clear space and minimum size

- **Clear space:** at least **half an arm width** (40 units on the 256 grid, about 16% of symbol height) on every side.
- **Minimum size:** symbol 16 px screen / 6 mm print (small cut). Horizontal lockup 120 px wide screen / 30 mm print.

## 5. Colour

| Role | HEX | RGB | Contrast |
| :--- | :--- | :--- | :--- |
| Clinical Deep Teal (mark, light grounds) | `#0B5D5B` | 11 93 91 | 7.7:1 on `#FFFFFF`, 7.0:1 on `#F5F4F0` |
| Teal on Dark (mark, dark grounds) | `#3CC2BE` | 60 194 190 | 8.5:1 on `#0F1418` |
| Ledger Ink (wordmark, light) | `#15191C` | 21 25 28 | 17.7:1 on `#FFFFFF` |
| Ledger Ink on Dark (wordmark, dark) | `#EDF1F5` | 237 241 245 | 16.3:1 on `#0F1418` |

CMYK and Pantone are not fixed yet; proof on paper before any print run.

**Approved grounds:** colour lockup on white or Alabaster Paper `#F5F4F0` · on-dark lockup on Deep Slate `#0F1418` or `#171F25` · white mark on Clinical Deep Teal · black mark on white. On photos, use the white or black version over a calm area only.

## 6. Typography

- Wordmark: **Plus Jakarta Sans Bold (700)**, tracking -2%, converted to outlines. No installed font is needed to render the logo.
- Licence: SIL Open Font License 1.1 (`fonts/OFL.txt`), which allows logo and commercial use.
- Product typography (from `docs/08-DESIGN.md`): Newsreader for editorial display, Plus Jakarta Sans for UI and tabular figures, IBM Plex Mono for FHIR references and codes.

## 7. Do not

- Recolour the plus red, or place any version as red on white.
- Recolour the mark with tier colours (amber, red, green). Those are reserved for audit status in the UI.
- Fill the tick, move it to another position, or change its stroke weight.
- Stretch, rotate, outline, shadow, gradient or add glow to any version.
- Retype "ClaimSmart" in another font inside the lockup, or change the symbol-to-wordmark spacing.
- Use the master symbol below 32 px (use the small cut).

## 8. Notes

- No trademark search has been run. Before use outside the hackathon, check PDKI/DJKI (pdki-indonesia.dgip.go.id) and a reverse image search. A plus is a common health symbol, so distinctiveness rests on the tick knockout.
- PNG exports (`apple-touch-icon`, `icon-192`, `icon-512`, maskable) are not generated yet. Export them from `claimsmart-app-tile.svg` when a PWA manifest is added.
