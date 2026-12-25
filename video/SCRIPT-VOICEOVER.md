# ClaimSmart Pitch Video: Voiceover Script

> Narration for `ClaimSmartPitch` (2:50, 1920x1080, 30 fps). Timestamps are on the video timeline and match the burned-in subtitles in `src/script.ts`.
> About 400 words over 170 seconds, an average of about 141 words per minute. Each line fits inside its subtitle window; pauses between lines are intentional.

## Recording

1. Read each line so it starts at its `Start` time. The subtitle on screen is the same text, so you can record against the Remotion Studio preview (`npm run studio`).
2. Export one file, 170 seconds or shorter, starting at 0:00.
3. Save it as `video/public/voiceover.mp3` and run `npm run render`. Without the file, the video renders silently with subtitles.

For TTS, paste each line as its own segment and pad with silence up to the next `Start` time.

## Accuracy notes

- WHO and OECD figures are quoted from the landing page references [1] and [2] (WHO 2010, OECD 2017).
- Scores and amounts match the golden demo seed: `CLM-2026-0104` 84 to 0, `$2,140` to `$680`, `+$1,460`; `CLM-2026-0109` 92 (+60 overlap, +32 atorvastatin).
- The `gemini-structured` chip shows the path when the server holds `GEMINI_API_KEY`. Without a key the live demo shows `deterministic-lexicon`; the score is the same either way.

## Script

### 01 · THE PROBLEM · `hook` (0:00.0 to 0:22.0, 660 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:00.6 | 0:05.6 | The WHO estimates that 20 to 40% of health resources are lost to inefficiency. |
| 0:06.0 | 0:10.6 | The OECD finds up to one fifth of health spending could be put to better use. |
| 0:11.0 | 0:16.4 | Claim scrubbers only check syntax. Post-payment audits arrive after the money is paid. |
| 0:17.0 | 0:21.6 | ClaimSmart checks the clinical proof before the claim leaves the hospital. |

### 01 · THE PROBLEM · `folio` (0:22.0 to 0:42.0, 600 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:22.5 | 0:28.0 | A 34-year-old is admitted with uncomplicated gastroenteritis. Blood pressure 118 over 76. |
| 0:28.3 | 0:33.2 | One extra code, hypovolemic shock, moves the claim from $680 to $2,140. |
| 0:33.6 | 0:38.0 | Simulate the FHIR fix, and the risk index falls from 84 to 0. |
| 0:38.3 | 0:41.7 | $1,460 of unsupported billing, caught before submission. |

### 02 · HC · CASEMIX PRE-AUDIT · `coder` (0:42.0 to 1:18.0, 1080 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 0:42.5 | 0:48.2 | This is Tier 1, the hospital coding desk. The claim lands in payer review at 84 out of 100. |
| 0:48.6 | 0:54.8 | To support shock, the rule asks for two signs such as low pressure or high lactate, plus a fluid bolus. |
| 0:55.2 | 1:01.2 | The chart shows 118 systolic, a MAP of 90 and lactate 1.1. The note says no signs of shock. |
| 1:01.6 | 1:07.2 | Run pre-audit. Gemini Flash reads only the narrative. The deterministic score stays in charge. |
| 1:07.6 | 1:13.0 | One click aligns the claim to DRG-392. The server re-scores it to 0, fast-track. |
| 1:13.4 | 1:17.6 | The coder submits a claim the evidence can carry. |

### 03 · PA · ADJUDICATION QUEUE · `auditor` (1:18.0 to 1:55.0, 1110 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 1:18.5 | 1:24.0 | This is Tier 2, the payer queue. Three of five claims are on fast-track, two need a decision. |
| 1:24.3 | 1:30.0 | Claim 0109 scores 92. One patient token is billed inpatient at two hospitals on overlapping nights. |
| 1:30.3 | 1:36.0 | Only a salted hash crosses the facility boundary. The prescription check flags a statin refill with 21 days left. |
| 1:36.3 | 1:41.6 | The evidence graph shows exactly which records support each finding. |
| 1:42.0 | 1:48.4 | Still signed in as the hospital coder, the server refuses the payer decision with a 403. |
| 1:48.8 | 1:54.6 | Switch to the payer verifier, request an addendum, and the decision joins an append-only log. |

### 04 · FHIR R4 & PRIVACY · `fhir` (1:55.0 to 2:20.0, 750 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 1:55.5 | 2:01.0 | Every bundle is validated against our FHIR R4 schemas before scoring. 8 rules, 1 finding. |
| 2:01.5 | 2:06.8 | A malformed bundle is rejected field by field: 8 issues, each with its path. |
| 2:07.2 | 2:13.4 | The national ID is salted and hashed with SHA-256 before any cross-claim lookup. |
| 2:13.8 | 2:19.6 | The raw ID is never indexed. Only the token links records across facilities. |

### 04 · FHIR R4 & PRIVACY · `architecture` (2:20.0 to 2:38.0, 540 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 2:20.5 | 2:26.2 | A FHIR R4 bundle passes the privacy gate, then three deterministic engines: clinical, temporal and DUR. |
| 2:26.6 | 2:32.0 | Gemini Flash is optional and only extracts facts. It never scores, routes or decides. |
| 2:32.4 | 2:37.6 | Everything you saw runs on synthetic data in a simulated FHIR sandbox. Zero real patient records. |

### 05 · TRY LIVE · `closing` (2:38.0 to 2:50.0, 360 frames)

| Start | End | Line |
| :--- | :--- | :--- |
| 2:38.5 | 2:43.8 | ClaimSmart: check the evidence before the money moves. |
| 2:44.2 | 2:49.6 | Scan the code to try the live sandbox. |

