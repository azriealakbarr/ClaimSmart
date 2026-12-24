import Link from "next/link";
import React from "react";
import { FileCheck2, GitCompareArrows, Pill, ShieldCheck, Stethoscope } from "lucide-react";
import { FhirPipeline } from "@/components/landing/fhir-pipeline";
import { PreAuditDossier } from "@/components/landing/pre-audit-dossier";
import { getRiskTierMeta, TIER_1_MIN_SCORE, TIER_2_MIN_SCORE } from "@/lib/engine/risk-tiers";

const REFERENCES = [
  {
    id: "ref-who-2010",
    label: "World Health Organization. The World Health Report 2010. Health systems financing: the path to universal coverage. Geneva: WHO; 2010.",
    href: "https://www.who.int/publications/i/item/9789241564021",
  },
  {
    id: "ref-oecd-2017",
    label: "OECD. Tackling Wasteful Spending on Health. Paris: OECD Publishing; 2017.",
    href: "https://doi.org/10.1787/9789264266414-en",
  },
  {
    id: "ref-hira-2021",
    label: "Kim DS, Je NK, Park J, Lee S. Effect of nationwide concurrent drug utilization review program on drug-drug interactions and related health outcome. Int J Qual Health Care. 2021;33(3):mzab118.",
    href: "https://doi.org/10.1093/intqhc/mzab118",
  },
  {
    id: "ref-fhir-r4",
    label: "HL7 International. FHIR Release 4 (v4.0.1).",
    href: "https://hl7.org/fhir/R4/",
  },
] as const;

const BENCHMARKS = [
  {
    figure: "20 to 40%",
    source: "WHO, 2010",
    claim: "of health-sector resources estimated lost to inefficiency worldwide.",
    ref: 1,
  },
  {
    figure: "Up to 1/5",
    source: "OECD, 2017",
    claim: "of health spending in OECD countries could be channelled to better use.",
    ref: 2,
  },
  {
    figure: "Since 2010",
    source: "HIRA DUR, 2021",
    claim: "Korea has screened prescriptions nationwide for interactions and duplication at the point of care.",
    ref: 3,
  },
] as const;

const LEDGER_ROWS = [
  ["Intervention timing", "Syntax check before submit", "After payout", "Before submission, per claim"],
  ["Upcoding evidence", "ICD-10 format only", "Manual chart review on a sample", "Every claim against FHIR vitals, labs, procedures"],
  ["Cross-hospital stays", "Single-hospital view", "Batch reconciliation", "Salted SHA-256 pseudonym timeline"],
  ["Prescription DUR", "Not evaluated", "Retrospective utilization report", "Duplicate fill, quota and interaction check"],
  ["Dispute evidence", "Generic error codes", "Correspondence after denial", "FHIR resource trail with coder rebuttal"],
] as const;

function Cite({ n }: { n: number }) {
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

export default function HomePage() {
  const fastTrack = getRiskTierMeta(0);
  const coderWarning = getRiskTierMeta(TIER_1_MIN_SCORE);
  const auditorFlag = getRiskTierMeta(TIER_2_MIN_SCORE);

  return (
    <div className="pb-24">
      {/* 1 · Editorial hero (7/5) with the live dossier */}
      <section aria-labelledby="hero-heading" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-20">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7 lg:pt-6">
            <p className="eyebrow ledger-rise" style={{ color: "var(--accent-primary)" }}>
              Casemix Pre-Audit · HL7 FHIR R4 · Real-Time DUR
            </p>

            <h1
              id="hero-heading"
              className="display-editorial ledger-rise mt-6 text-[2.6rem] leading-[1.04] sm:text-[3.6rem] lg:text-[4.3rem]"
              style={{ "--stagger": 1 }}
            >
              Clinical evidence, checked <em>before</em> the claim leaves the hospital.
            </h1>

            <p
              className="lede ledger-rise mt-7 max-w-[36rem] text-[17px] leading-[1.65]"
              style={{ "--stagger": 2, color: "var(--text-muted)" }}
            >
              ClaimSmart reads the FHIR R4 bundle behind each claim and tests the billed ICD-10 and DRG
              severity against recorded vitals, procedures and the discharge narrative. Overlapping
              stays across facilities and conflicting prescriptions surface in the same pass. Clean
              claims go straight to payment; gaps return to the coder with the exact resource that
              failed.
            </p>

            <div className="ledger-rise mt-9 flex flex-wrap items-center gap-3" style={{ "--stagger": 3 }}>
              <Link
                href="/coder?claim=CLM-2026-0104"
                className="tactile inline-flex min-h-[48px] items-center gap-2 px-5 text-sm font-semibold"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-on-primary)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>Open Coder Workspace</span>
              </Link>
              <Link
                href="/auditor"
                className="tactile inline-flex min-h-[48px] items-center gap-2 border px-5 text-sm font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-strong)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Inspect Payer Queue</span>
              </Link>
            </div>

            <dl
              className="ledger-rise mt-14 grid grid-cols-1 border-t sm:grid-cols-3"
              style={{ "--stagger": 4, borderColor: "var(--border-strong)" }}
            >
              {BENCHMARKS.map((b, index) => (
                <div
                  key={b.source}
                  className={`py-5 sm:pr-5 ${index > 0 ? "border-t sm:border-l sm:border-t-0 sm:pl-5" : ""}`}
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <dt className="tabular-nums text-[1.65rem] font-bold leading-none tracking-tight">
                    {b.figure}
                  </dt>
                  <dd className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {b.claim}
                    <span className="font-mono-code mt-2 flex items-center text-[11px] font-semibold uppercase tracking-wide">
                      {b.source}
                      <Cite n={b.ref} />
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-5">
            <PreAuditDossier />
          </div>
        </div>
      </section>

      {/* 2 · Five-resource FHIR R4 pipeline strip */}
      <section
        id="fhir-pipeline"
        aria-labelledby="pipeline-heading"
        className="mt-24 border-y py-16 sm:mt-32 sm:py-20"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <p className="eyebrow lg:col-span-3 lg:pt-3" style={{ color: "var(--accent-primary)" }}>
              Interoperability<Cite n={4} />
            </p>
            <div className="lg:col-span-9">
              <h2 id="pipeline-heading" className="display-editorial text-[2rem] leading-[1.1] sm:text-[2.6rem]">
                Five FHIR R4 resources. Three deterministic engines.
              </h2>
              <p className="lede mt-4 max-w-[40rem] text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                No hospital-specific SQL. Each claim arrives as a canonical R4 bundle, and every finding
                points back to the resource that produced it.
              </p>
            </div>
          </div>
          <FhirPipeline />
        </div>
      </section>

      {/* 3 · Sticky benchmark ledger (4/8) */}
      <section aria-labelledby="ledger-heading" className="mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
                Two-tier gatekeeper
              </p>
              <h2 id="ledger-heading" className="display-editorial mt-4 text-[2rem] leading-[1.1] sm:text-[2.4rem]">
                Human review at both tiers. No black-box denials.
              </h2>
              <p className="lede mt-4 text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Language models may extract signals from narrative text. Scoring and routing stay in
                deterministic, unit-tested rules.
              </p>
              <ol className="mt-6 space-y-3 text-[13px]">
                {[fastTrack, coderWarning, auditorFlag].map((tier) => (
                  <li key={tier.code} className="border-l-2 pl-3" style={{ borderColor: "var(--border-strong)" }}>
                    <span className="font-mono-code block text-[12px] font-semibold">{tier.shortLabel}</span>
                    <span style={{ color: "var(--text-muted)" }}>{tier.gatekeeperAction}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div
              className="overflow-x-auto"
              style={{ backgroundColor: "var(--bg-surface)", borderRadius: "var(--radius-md)" }}
              role="region"
              aria-labelledby="ledger-heading"
              tabIndex={0}
            >
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <caption className="sr-only">Audit approaches compared by dimension</caption>
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--border-strong)" }}>
                    <th scope="col" className="eyebrow px-5 pb-3 pt-5" style={{ color: "var(--text-muted)" }}>
                      Dimension
                    </th>
                    <th scope="col" className="eyebrow px-5 pb-3 pt-5" style={{ color: "var(--text-muted)" }}>
                      Field scrubbers
                    </th>
                    <th scope="col" className="eyebrow px-5 pb-3 pt-5" style={{ color: "var(--text-muted)" }}>
                      Post-payment sampling
                    </th>
                    <th
                      scope="col"
                      className="eyebrow px-5 pb-3 pt-5"
                      style={{ color: "var(--accent-primary)", backgroundColor: "var(--accent-soft)" }}
                    >
                      ClaimSmart
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {LEDGER_ROWS.map(([dimension, scrubber, sampling, claimsmart]) => (
                    <tr
                      key={dimension}
                      className="dossier-transition border-b last:border-b-0 hover:bg-[var(--bg-subtle)]"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <th scope="row" className="px-5 py-4 font-semibold">
                        {dimension}
                      </th>
                      <td className="px-5 py-4" style={{ color: "var(--text-muted)" }}>
                        {scrubber}
                      </td>
                      <td className="px-5 py-4" style={{ color: "var(--text-muted)" }}>
                        {sampling}
                      </td>
                      <td
                        className="px-5 py-4 font-semibold"
                        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-on-soft)" }}
                      >
                        {claimsmart}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="mt-8 grid grid-cols-1 gap-5 text-[13px] sm:grid-cols-3">
              <li className="flex items-start gap-2.5">
                <GitCompareArrows className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Modules 1 and 2: clinical-code matcher and cross-facility overlap</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Pill className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Module 3: HIRA-style point-of-care drug utilization review</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Privacy gate: salted SHA-256 patient pseudonyms</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4 · Two-zone colophon: references and sandbox scope */}
      <section
        aria-labelledby="colophon-heading"
        className="mx-auto mt-24 max-w-7xl border-t px-4 pt-12 sm:mt-32 sm:px-6"
        style={{ borderColor: "var(--border-strong)" }}
      >
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 id="colophon-heading" className="eyebrow" style={{ color: "var(--text-muted)" }}>
              References
            </h2>
            <ol className="mt-5 space-y-4">
              {REFERENCES.map((ref, index) => (
                <li key={ref.id} id={ref.id} className="flex scroll-mt-28 gap-4 text-[13px] leading-relaxed">
                  <span className="font-mono-code tabular-nums shrink-0 font-semibold" style={{ color: "var(--accent-primary)" }}>
                    [{index + 1}]
                  </span>
                  <span>
                    {ref.label}
                    <a
                      href={ref.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rule-link font-mono-code flex min-h-[44px] items-center text-[12px] break-all"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {ref.href.replace("https://", "")}
                    </a>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <h2 className="eyebrow" style={{ color: "var(--text-muted)" }}>
              Sandbox scope
            </h2>
            <p className="mt-5 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Patients, encounters, facilities and DRG tariffs on this site are synthetic fixtures. No
              real PHI is processed or stored. Figures above are quoted from the cited sources and are
              not ClaimSmart results.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1">
              <Link href="/coder" className="rule-link inline-flex min-h-[44px] items-center text-[13px] font-semibold" style={{ color: "var(--accent-primary)" }}>
                Open Coder Workspace
              </Link>
              <Link href="/fhir-inspector" className="rule-link inline-flex min-h-[44px] items-center text-[13px] font-semibold" style={{ color: "var(--accent-primary)" }}>
                Validate FHIR R4 Bundle
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
