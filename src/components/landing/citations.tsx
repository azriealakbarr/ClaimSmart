import React from "react";

export const REFERENCES = [
  {
    id: "ref-who-2010",
    label:
      "World Health Organization. The World Health Report 2010. Health systems financing: the path to universal coverage. Geneva: WHO; 2010.",
    href: "https://www.who.int/publications/i/item/9789241564021",
  },
  {
    id: "ref-oecd-2017",
    label: "OECD. Tackling Wasteful Spending on Health. Paris: OECD Publishing; 2017.",
    href: "https://doi.org/10.1787/9789264266414-en",
  },
  {
    id: "ref-hira-2021",
    label:
      "Kim DS, Je NK, Park J, Lee S. Effect of nationwide concurrent drug utilization review program on drug-drug interactions and related health outcome. Int J Qual Health Care. 2021;33(3):mzab118.",
    href: "https://doi.org/10.1093/intqhc/mzab118",
  },
  {
    id: "ref-fhir-r4",
    label: "HL7 International. FHIR Release 4 (v4.0.1).",
    href: "https://hl7.org/fhir/R4/",
  },
] as const;

/** Superscript link to the numbered entry in the References colophon. */
export function Cite({ n }: { n: number }) {
  const ref = REFERENCES[n - 1];
  if (!ref) return null;
  return (
    <sup className="font-mono-code ml-0.5 text-[11px] font-semibold">
      <a
        href={`#${ref.id}`}
        aria-label={`Reference ${n}`}
        className="rule-link inline-flex min-h-[24px] min-w-[24px] items-center justify-center"
        style={{ color: "var(--accent-primary)" }}
      >
        [{n}]
      </a>
    </sup>
  );
}
