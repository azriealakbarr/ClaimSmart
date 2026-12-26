export interface ExtractedClinicalSignals {
  assertsHemodynamicStability: boolean;
  negatesShockOrHypotension: boolean;
  mentionsMildDehydrationOnly: boolean;
  mentionsShockResuscitation: boolean;
  evidenceQuotes: string[];
  extractionMode: "deterministic-lexicon" | "gemini-structured";
}

const STABILITY_PATTERNS: readonly RegExp[] = [
  /\bhemodynamically\s+stable\b/i,
  /\bvitals?\s+(remained\s+)?stable\b/i,
  /\bnormotensive\b/i,
  /\bno\s+acute\s+distress\b/i,
];

const NEGATED_SHOCK_PATTERNS: readonly RegExp[] = [
  /\bno\s+(signs?\s+of\s+)?(shock|hypotension|hypoperfusion)\b/i,
  /\bwithout\s+(shock|hypotension|vasopressors?)\b/i,
  /\bdenies\s+syncope\b/i,
];

const MILD_DEHYDRATION_PATTERNS: readonly RegExp[] = [
  /\bmild\s+dehydration\b/i,
  /\buncomplicated\s+(acute\s+)?gastroenteritis\b/i,
  /\btolerating\s+oral\s+fluids\b/i,
];

const RESUSCITATION_PATTERNS: readonly RegExp[] = [
  /\brapid\s+(iv\s+)?(crystalloid\s+)?bolus\b/i,
  /\bvasopressor\s+(infusion|support)\b/i,
  /\bnorepinephrine\b/i,
  /\bfluid\s+resuscitation\b/i,
];

function collectMatches(text: string, patterns: readonly RegExp[]): string[] {
  const quotes: string[] = [];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[0]) {
      quotes.push(match[0]);
    }
  }
  return quotes;
}

/** Negation cue earlier in the same clause, e.g. "No rapid IV bolus" or "Not hemodynamically stable". */
const NEGATION_BEFORE = /\b(no|not|without|never)\b[^.;,]{0,30}$/i;

/** Like `collectMatches`, but skips any match that a negation cue precedes in the same clause. */
function collectAffirmed(text: string, patterns: readonly RegExp[]): string[] {
  const quotes: string[] = [];
  for (const pattern of patterns) {
    for (const match of text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))) {
      if (!NEGATION_BEFORE.test(text.slice(0, match.index))) {
        quotes.push(match[0]);
        break;
      }
    }
  }
  return quotes;
}

/**
 * Pure deterministic clinical lexicon extractor (< 2 ms, offline-safe, prompt-injection immune).
 */
export function extractClinicalSignalsDeterministic(narrative: string): ExtractedClinicalSignals {
  const stabilityQuotes = collectAffirmed(narrative, STABILITY_PATTERNS);
  const negatedQuotes = collectMatches(narrative, NEGATED_SHOCK_PATTERNS);
  const mildQuotes = collectMatches(narrative, MILD_DEHYDRATION_PATTERNS);
  const resusQuotes = collectAffirmed(narrative, RESUSCITATION_PATTERNS);

  const evidenceQuotes = Array.from(
    new Set([...stabilityQuotes, ...negatedQuotes, ...mildQuotes, ...resusQuotes])
  );

  return {
    assertsHemodynamicStability: stabilityQuotes.length > 0,
    negatesShockOrHypotension: negatedQuotes.length > 0,
    mentionsMildDehydrationOnly: mildQuotes.length > 0,
    mentionsShockResuscitation: resusQuotes.length > 0,
    evidenceQuotes,
    extractionMode: "deterministic-lexicon",
  };
}
