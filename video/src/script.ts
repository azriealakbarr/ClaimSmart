import { VIDEO } from "./theme";

/**
 * Single source of truth for act timing, act badges and subtitle cues.
 * Values match `video/public/audio/cue-timings.json` exactly, so every subtitle lines up
 * with `voiceover.mp3`. `video/SCRIPT-VOICEOVER.md` mirrors this file.
 */
export interface Act {
  id: string;
  badge: string;
  durationInFrames: number;
  /** Subtitle cues in seconds, local to the act. */
  cues: readonly Cue[];
}

export interface Cue {
  from: number;
  to: number;
  text: string;
}

export const ACTS = [
  {
    id: "hook",
    badge: "01 · THE PROBLEM",
    durationInFrames: 666,
    cues: [
      { from: 0.4, to: 5.77, text: "The WHO estimates that 20 to 40% of health resources are lost to inefficiency." },
      { from: 6.03, to: 10.78, text: "The OECD finds up to one fifth of health spending could be put to better use." },
      { from: 11.04, to: 17.2, text: "Claim scrubbers only check syntax. Post-payment audits arrive after the money is paid." },
      { from: 17.46, to: 21.7, text: "ClaimSmart checks the clinical proof before the claim leaves the hospital." },
    ],
  },
  {
    id: "folio",
    badge: "01 · THE PROBLEM",
    durationInFrames: 819,
    cues: [
      { from: 0.4, to: 8.5, text: "A 34-year-old is admitted with uncomplicated gastroenteritis. Blood pressure 118 over 76." },
      { from: 8.76, to: 15.94, text: "One extra code, hypovolemic shock, moves the claim from $680 to $2,140." },
      { from: 16.2, to: 21.28, text: "Simulate the FHIR fix, and the risk index falls from 84 to 0." },
      { from: 21.54, to: 26.77, text: "$1,460 of unsupported billing, caught before submission." },
    ],
  },
  {
    id: "coder",
    badge: "02 · HC · CASEMIX PRE-AUDIT",
    durationInFrames: 1259,
    cues: [
      { from: 0.4, to: 7.69, text: "This is Tier 1, the hospital coding desk. The claim lands in payer review at 84 out of 100." },
      { from: 7.95, to: 14.16, text: "To support shock, the rule asks for two signs such as low pressure or high lactate, plus a fluid bolus." },
      { from: 14.42, to: 22.33, text: "The chart shows 118 systolic, a MAP of 90 and lactate 1.1. The note says no signs of shock." },
      { from: 22.59, to: 30.63, text: "Run pre-audit. Gemini Flash reads only the narrative. The deterministic score stays in charge." },
      { from: 30.89, to: 37.81, text: "One click aligns the claim to DRG-392. The server re-scores it to 0, fast-track." },
      { from: 38.07, to: 41.45, text: "The coder submits a claim the evidence can carry." },
    ],
  },
  {
    id: "auditor",
    badge: "03 · PA · ADJUDICATION QUEUE",
    durationInFrames: 1223,
    cues: [
      { from: 0.4, to: 7.08, text: "This is Tier 2, the payer queue. Three of five claims are on fast-track, two need a decision." },
      { from: 7.34, to: 15.42, text: "Claim 0109 scores 92. One patient token is billed inpatient at two hospitals on overlapping nights." },
      { from: 15.68, to: 23.56, text: "Only a salted hash crosses the facility boundary. The prescription check flags a statin refill with 21 days left." },
      { from: 23.82, to: 27.96, text: "The evidence graph shows exactly which records support each finding." },
      { from: 28.22, to: 34.17, text: "Still signed in as the hospital coder, the server refuses the payer decision with a 403." },
      { from: 34.43, to: 40.25, text: "Switch to the payer verifier, request an addendum, and the decision joins an append-only log." },
    ],
  },
  {
    id: "fhir",
    badge: "04 · FHIR R4 & PRIVACY",
    durationInFrames: 759,
    cues: [
      { from: 0.4, to: 7.32, text: "Every bundle is validated against our FHIR R4 schemas before scoring. 8 rules, 1 finding." },
      { from: 7.58, to: 12.66, text: "A malformed bundle is rejected field by field: 8 issues, each with its path." },
      { from: 12.92, to: 18.4, text: "The national ID is salted and hashed with SHA-256 before any cross-claim lookup." },
      { from: 18.66, to: 24.79, text: "The raw ID is never indexed. Only the token links records across facilities." },
    ],
  },
  {
    id: "architecture",
    badge: "04 · FHIR R4 & PRIVACY",
    durationInFrames: 683,
    cues: [
      { from: 0.4, to: 7.47, text: "A FHIR R4 bundle passes the privacy gate, then three deterministic engines: clinical, temporal and DUR." },
      { from: 7.73, to: 14.52, text: "Gemini Flash is optional and only extracts facts. It never scores, routes or decides." },
      { from: 14.78, to: 22.25, text: "Everything you saw runs on synthetic data in a simulated FHIR sandbox. Zero real patient records." },
    ],
  },
  {
    id: "closing",
    badge: "05 · TRY LIVE",
    durationInFrames: 268,
    cues: [
      { from: 0.5, to: 4.03, text: "ClaimSmart: check the evidence before the money moves." },
      { from: 4.29, to: 7.41, text: "Scan the code to try the live sandbox." },
    ],
  },
] as const satisfies readonly Act[];

export type ActId = (typeof ACTS)[number]["id"];

/**
 * Act-local frame for "cue `index` (0-based) of act `id` + `offset` seconds".
 * Act files time every click, stamp and camera move with this, so visuals land on the spoken line.
 */
export function cueFrame(id: ActId, index: number, offset = 0): number {
  const act = ACTS.find((a) => a.id === id);
  const cue = act?.cues[index];
  if (!cue) {
    throw new Error(`Unknown cue ${id}[${index}]`);
  }
  return Math.round((cue.from + offset) * VIDEO.fps);
}

/** Act-local frame where cue `index` of act `id` ends, plus `offset` seconds. */
export function cueEnd(id: ActId, index: number, offset = 0): number {
  const act = ACTS.find((a) => a.id === id);
  const cue = act?.cues[index];
  if (!cue) {
    throw new Error(`Unknown cue ${id}[${index}]`);
  }
  return Math.round((cue.to + offset) * VIDEO.fps);
}

/** Length of act `id` in frames. */
export function actFrames(id: ActId): number {
  const act = ACTS.find((a) => a.id === id);
  if (!act) {
    throw new Error(`Unknown act ${id}`);
  }
  return act.durationInFrames;
}

/** First global frame of each act. */
export function actStart(id: ActId): number {
  let start = 0;
  for (const act of ACTS) {
    if (act.id === id) {
      return start;
    }
    start += act.durationInFrames;
  }
  throw new Error(`Unknown act ${id}`);
}

export const TOTAL_FRAMES = ACTS.reduce((sum, act) => sum + act.durationInFrames, 0);

export interface GlobalCue {
  from: number;
  to: number;
  text: string;
}

/** Every subtitle cue on the global frame timeline. */
export const GLOBAL_CUES: readonly GlobalCue[] = ACTS.flatMap((act) => {
  const start = actStart(act.id);
  return act.cues.map((cue) => ({
    from: start + Math.round(cue.from * VIDEO.fps),
    to: start + Math.round(cue.to * VIDEO.fps),
    text: cue.text,
  }));
});
