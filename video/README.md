# ClaimSmart Pitch Video (Remotion)

The official GenHacks 2026 demo and pitch video for ClaimSmart, built as code with [Remotion](https://www.remotion.dev/).

- Composition `ClaimSmartPitch`: 1920x1080, 30 fps, 5,100 frames (2:50), H.264.
- Seven acts with tile wipes between them, an act badge, and burned-in English subtitles, so the video reads on mute.
- Every screen is a React/SVG recreation of the production UI with the numbers from `docs/05-PITCH.md` and the golden demo seed. All records are synthetic (`Simulated FHIR Sandbox`).

## Isolation from the app

This folder is a separate npm project. The Next.js app never imports it:

- Remotion and its packages live only in `video/package.json`, not the root `package.json`.
- The root `tsconfig.json`, `eslint.config.mjs`, `knip.json` and the Tailwind source scan (`src/app/globals.css`) exclude `video/`.
- `.vercelignore` keeps `video/` out of the Vercel upload. `video/node_modules/` and `video/out/` are gitignored.

## Commands

```bash
cd video && npm install
npm run studio    # preview interactively in Remotion Studio
npm run render    # renders video/out/claimsmart-pitch.mp4 (1920x1080, 30 fps, H.264)
```

Other scripts:

```bash
npm run typecheck      # tsc --noEmit
npm run compositions   # bundle the project and list compositions
npm run still          # one PNG frame to out/still.png
```

Remotion downloads Chrome Headless Shell on first use. On a machine that blocks that download, pass a local Chromium:

```bash
npx remotion render ClaimSmartPitch out/claimsmart-pitch.mp4 --codec=h264 --browser-executable=/path/to/chrome-headless-shell
```

Fonts (`Instrument Serif`, `Plus Jakarta Sans`, `IBM Plex Mono`) are bundled from `@fontsource`, so rendering needs no network.

## Voiceover

`SCRIPT-VOICEOVER.md` has the narration with timestamps. Record it or generate TTS, then save it as `video/public/voiceover.mp3`. The composition checks for that file at load time and adds it as the audio track. Without it, the video renders silently with subtitles.

## Layout

| Path | Contents |
| :--- | :--- |
| `src/index.ts`, `src/Root.tsx` | Entry point and the `ClaimSmartPitch` composition |
| `src/ClaimSmartPitch.tsx` | Act sequencing, wipes, subtitles, optional audio |
| `src/script.ts` | Act durations, badges and subtitle cues (single source of truth for timing) |
| `src/theme.ts`, `src/fonts.ts` | Brand colors, type families, font loading |
| `src/components/` | Motion primitives: `TealGridWipe`, `CameraStage`, `SpotlightMask`, `StampSlam`, `AnimatedCursor`, `SubtitleBar`, `ActBadge`, `QrCard`, `BrandMark` |
| `src/screens/` | UI recreations: `AppShell`, `LivingClaimFolio`, `EvidenceGraph`, shared `ui` atoms |
| `src/acts/` | One file per act |

To retime a beat, edit the cue in `src/script.ts` and the matching `T` constants at the top of the act file, then update `SCRIPT-VOICEOVER.md`.
