# ClaimSmart Pitch Video: Voiceover Script

> Narration for `ClaimSmartPitch` (3:09, 5,677 frames, 1920x1080, 30 fps). Timestamps are on the video timeline. They come from `public/audio/cue-timings.json`, match `src/script.ts` exactly, and drive the burned-in subtitles.
> About 400 words over 189 seconds, an average of about 128 words per minute.

## Audio stems

The recorded audio is committed in `video/public/audio/`, and the composition always plays all three tracks over its full length:

| File | Content | Volume in the mix |
| :--- | :--- | :--- |
| `voiceover.mp3` | Single narrator reading the lines below, no overlap | `0.95` |
| `bgm.mp3` | 96 BPM ambient bed, ducked under the narration | `0.68` |
| `sfx.mp3` | Frame-locked clicks, tile-wipe whooshes, stamp slams, 403 and malformed alerts, fast-track chimes | `1.0` |
| `cue-timings.json` | Act start frames, act lengths and per-cue `from`/`to` seconds | n/a |

To re-record, keep each line inside its `Start` to `End` window and export a 3:09 file starting at 0:00. If the timing changes, update `cue-timings.json` and `src/script.ts` together. Every click, stamp and camera move in `src/acts/` is computed from the cue times with `cueFrame()`, so the visuals follow the new timing on their own.

## Beats tied to the narration

| Beat | Rule | Global frame |
| :--- | :--- | :--- |
| `Simulate FHIR Fix` click | `folio` cue 3 + 0.4 s | 1164 |
| `PAYER REVIEW · 84/100` stamp | `coder` cue 1 + 1.2 s | 1533 |
| `Run pre-audit` click | `coder` cue 4 + 0.4 s | 2175 |
| `Align to DRG-392 ($680)` click | `coder` cue 5 + 0.4 s | 2424 |
| `Submit to payer` click | `coder` cue 6 + 0.3 s | 2636 |
| `FAST-TRACK · 0/100` stamp | `coder` cue 6 + 0.7 s | 2648 |
| `CLM-2026-0109` row click | `auditor` cue 2 + 0.2 s | 2970 |
| HC `Record decision` (`403 FORBIDDEN`) | `auditor` cue 5 + 1.2 s | 3627 |
| `Switch to PA · Payer Verifier` | `auditor` cue 6 + 0.5 s | 3792 |
| PA `Record decision` | `auditor` cue 6 + 1.8 s | 3831 |
| `Validate and audit` click | `fhir` cue 1 + 1.0 s | 4009 |
| `Malformed sample` click | `fhir` cue 2 + 0.4 s | 4206 |
| National ID typing starts | `fhir` cue 3 | 4355 |
| Audit token reveal | `fhir` cue 4 | 4527 |

## Accuracy notes

- WHO and OECD figures are quoted from the landing page references [1] and [2] (WHO 2010, OECD 2017).
- Scores and amounts match the golden demo seed: `CLM-2026-0104` 84 to 0, `$2,140` to `$680`, `+$1,460`; `CLM-2026-0109` 92 (+60 overlap, +32 atorvastatin).
- The `gemini-structured` chip shows the path when the server holds `GEMINI_API_KEY`. Without a key the live demo shows `deterministic-lexicon`; the score is the same either way.

## Script

### 01 · THE PROBLEM · `hook` (0:00.00 to 0:22.20, frames 0 to 666, 666 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:00.40 | 0:05.77 | The WHO estimates that 20 to 40% of health resources are lost to inefficiency. |
| 0:06.03 | 0:10.78 | The OECD finds up to one fifth of health spending could be put to better use. |
| 0:11.04 | 0:17.20 | Claim scrubbers only check syntax. Post-payment audits arrive after the money is paid. |
| 0:17.46 | 0:21.70 | ClaimSmart checks the clinical proof before the claim leaves the hospital. |

### 01 · THE PROBLEM · `folio` (0:22.20 to 0:49.50, frames 666 to 1485, 819 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:22.60 | 0:30.70 | A 34-year-old is admitted with uncomplicated gastroenteritis. Blood pressure 118 over 76. |
| 0:30.96 | 0:38.14 | One extra code, hypovolemic shock, moves the claim from $680 to $2,140. |
| 0:38.40 | 0:43.48 | Simulate the FHIR fix, and the risk index falls from 84 to 0. |
| 0:43.74 | 0:48.97 | $1,460 of unsupported billing, caught before submission. |

### 02 · HC · CASEMIX PRE-AUDIT · `coder` (0:49.50 to 1:31.47, frames 1485 to 2744, 1259 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:49.90 | 0:57.19 | This is Tier 1, the hospital coding desk. The claim lands in payer review at 84 out of 100. |
| 0:57.45 | 1:03.66 | To support shock, the rule asks for two signs such as low pressure or high lactate, plus a fluid bolus. |
| 1:03.92 | 1:11.83 | The chart shows 118 systolic, a MAP of 90 and lactate 1.1. The note says no signs of shock. |
| 1:12.09 | 1:20.13 | Run pre-audit. Gemini Flash reads only the narrative. The deterministic score stays in charge. |
| 1:20.39 | 1:27.31 | One click aligns the claim to DRG-392. The server re-scores it to 0, fast-track. |
| 1:27.57 | 1:30.95 | The coder submits a claim the evidence can carry. |

### 03 · PA · ADJUDICATION QUEUE · `auditor` (1:31.47 to 2:12.23, frames 2744 to 3967, 1223 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 1:31.87 | 1:38.55 | This is Tier 2, the payer queue. Three of five claims are on fast-track, two need a decision. |
| 1:38.81 | 1:46.89 | Claim 0109 scores 92. One patient token is billed inpatient at two hospitals on overlapping nights. |
| 1:47.15 | 1:55.03 | Only a salted hash crosses the facility boundary. The prescription check flags a statin refill with 21 days left. |
| 1:55.29 | 1:59.43 | The evidence graph shows exactly which records support each finding. |
| 1:59.69 | 2:05.64 | Still signed in as the hospital coder, the server refuses the payer decision with a 403. |
| 2:05.90 | 2:11.72 | Switch to the payer verifier, request an addendum, and the decision joins an append-only log. |

### 04 · FHIR R4 & PRIVACY · `fhir` (2:12.23 to 2:37.53, frames 3967 to 4726, 759 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 2:12.63 | 2:19.55 | Every bundle is validated against our FHIR R4 schemas before scoring. 8 rules, 1 finding. |
| 2:19.81 | 2:24.89 | A malformed bundle is rejected field by field: 8 issues, each with its path. |
| 2:25.15 | 2:30.63 | The national ID is salted and hashed with SHA-256 before any cross-claim lookup. |
| 2:30.89 | 2:37.02 | The raw ID is never indexed. Only the token links records across facilities. |

### 04 · FHIR R4 & PRIVACY · `architecture` (2:37.53 to 3:00.30, frames 4726 to 5409, 683 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 2:37.93 | 2:45.00 | A FHIR R4 bundle passes the privacy gate, then three deterministic engines: clinical, temporal and DUR. |
| 2:45.26 | 2:52.05 | Gemini Flash is optional and only extracts facts. It never scores, routes or decides. |
| 2:52.31 | 2:59.78 | Everything you saw runs on synthetic data in a simulated FHIR sandbox. Zero real patient records. |

### 05 · TRY LIVE · `closing` (3:00.30 to 3:09.23, frames 5409 to 5677, 268 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 3:00.80 | 3:04.33 | ClaimSmart: check the evidence before the money moves. |
| 3:04.59 | 3:07.71 | Scan the code to try the live sandbox. |
