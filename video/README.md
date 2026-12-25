# ClaimSmart Pitch Video (Remotion)

The official GenHacks 2026 demo and pitch video for ClaimSmart, built as code with [Remotion](https://www.remotion.dev/).

- Composition `ClaimSmartPitch`: 1920x1080, 30 fps, 5,677 frames (3:09), H.264.
- Seven acts with tile wipes between them, an act badge, and burned-in English subtitles, so the video reads on mute.
- Three committed audio stems (voiceover, music bed, sound effects) play over the full length.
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

## Audio

The audio is committed in `video/public/audio/`, and `src/ClaimSmartPitch.tsx` mixes all three stems over the whole composition:

| File | Content | Volume |
| :--- | :--- | :--- |
| `voiceover.mp3` | Narration (`SCRIPT-VOICEOVER.md`) | `0.95` |
| `bgm.mp3` | 96 BPM ambient bed, ducked under the narration | `0.68` |
| `sfx.mp3` | Frame-locked clicks, wipe whooshes, stamp slams, alerts, chimes | `1.0` |
| `cue-timings.json` | Act start frames, act lengths and cue times the stems were cut to | n/a |

Act lengths and subtitle cues in `src/script.ts` match `cue-timings.json` exactly (5,677 frames). Each act computes its clicks, stamps, spotlights and camera moves from those cues with `cueFrame(act, cueIndex, offsetSeconds)`, so every interaction lands on its spoken line and its sound effect.

## Layout

| Path | Contents |
| :--- | :--- |
| `src/index.ts`, `src/Root.tsx` | Entry point and the `ClaimSmartPitch` composition |
| `src/ClaimSmartPitch.tsx` | Act sequencing, wipes, subtitles, audio stems |
| `src/script.ts` | Act durations, badges, subtitle cues and the `cueFrame()` helper (synced to `public/audio/cue-timings.json`) |
| `src/theme.ts`, `src/fonts.ts` | Brand colors, type families, font loading |
| `src/components/` | Motion primitives: `TealGridWipe`, `CameraStage`, `SpotlightMask`, `StampSlam`, `AnimatedCursor`, `SubtitleBar`, `ActBadge`, `QrCard`, `BrandMark` |
| `src/screens/` | UI recreations: `AppShell`, `LivingClaimFolio`, `EvidenceGraph`, shared `ui` atoms |
| `src/acts/` | One file per act |

To retime the video, update `public/audio/cue-timings.json` and `src/script.ts` together (and the audio stems to match), then update `SCRIPT-VOICEOVER.md`. To move a single beat, change its cue offset in the `T` constants at the top of the act file.
