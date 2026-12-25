"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, OctagonAlert } from "lucide-react";
import { ClaimSeal } from "@/components/landing/claim-seal";
import { useFolioState } from "@/components/landing/folio-state";
import { FOLIO_CLAIM, usd } from "@/components/landing/golden-audits";
import { WORKSPACE_PREVIEWS } from "@/components/landing/workspace-previews";
import { AnimatedNumber } from "@/components/ui/animated-number";
import {
  TRAVEL_QUERY,
  folioPoseForProgress,
  folioReferenceLine,
  pointerOffset,
  stationProgress,
  type FolioStation,
} from "@/lib/landing/scroll";

/** Width (px) the fixed folio is laid out at; docks scale it with `transform` only. */
const FOLIO_BASE_WIDTH = 440;
/** Paper is a 3:4 sheet, so a dock of any width reserves exactly the space the folio covers. */
const FOLIO_ASPECT = 4 / 3;
/** Pointer tilt (degrees) while the folio rests in the opening dock. */
const POINTER_TILT = 5;

type FolioStationId = "unaudited" | "gap" | "audit" | "context" | "workspaces" | "verified";

interface FolioDockProps {
  station: FolioStationId;
  /** Resting paper tilt in degrees: `[rotateX, rotateY, rotateZ]`. */
  tilt?: readonly [number, number, number];
  className?: string;
  /** Marks the slot the splash sheet flies into before the live folio takes over. */
  splashTarget?: boolean;
  children?: React.ReactNode;
}

/**
 * Reserved 3:4 slot the traveling folio rests in. Docks only take space under the desktop travel
 * layout; on mobile and under reduced motion they collapse, except the opening dock that holds
 * the folio in flow.
 */
export function FolioDock({ station, tilt = [0, 0, 0], className, splashTarget, children }: FolioDockProps) {
  return (
    <div
      className={className ? `lf-dock ${className}` : "lf-dock"}
      data-folio-dock={station}
      data-rx={tilt[0]}
      data-ry={tilt[1]}
      data-rz={tilt[2]}
      data-splash-folio-target={splashTarget ? "" : undefined}
      aria-hidden={children ? undefined : true}
    >
      {children}
    </div>
  );
}

function readTilt(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const TIER_ICON = { fast: CheckCircle2, warn: AlertTriangle, crit: OctagonAlert } as const;

/**
 * Scroll driver: every frame it reads the docks' viewport rects, eases the folio between the two
 * docks around the reading line (`folioPoseForProgress`) and writes the pose as CSS custom
 * properties plus `data-station`. No React state is touched, so scrolling never re-renders.
 */
function useFolioTravel(folioRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const folio = folioRef.current;
    if (!folio) return;
    const travel = window.matchMedia(TRAVEL_QUERY);
    let docks: HTMLElement[] = [];
    let frame = 0;
    let pointer = { x: 0, y: 0 };

    const collect = () => {
      docks = Array.from(document.querySelectorAll<HTMLElement>("[data-folio-dock]"));
    };

    const release = () => {
      delete folio.dataset.travel;
      folio.dataset.station = "unaudited";
      folio.style.removeProperty("width");
      folio.style.removeProperty("transform");
    };

    const update = () => {
      frame = 0;
      // The splash flies the folio out of its first pose; hold that pose until the flight lands.
      if (document.documentElement.dataset.splash && folio.dataset.travel === "true") return;
      if (!travel.matches) {
        release();
        return;
      }
      const stations: FolioStation[] = [];
      const names: string[] = [];
      for (const dock of docks) {
        const rect = dock.getBoundingClientRect();
        if (rect.width === 0) continue;
        stations.push({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          width: rect.width,
          rx: readTilt(dock.dataset.rx),
          ry: readTilt(dock.dataset.ry),
          rz: readTilt(dock.dataset.rz),
        });
        names.push(dock.dataset.folioDock ?? "unaudited");
      }
      if (stations.length === 0) {
        release();
        return;
      }

      const viewport = window.innerHeight;
      const maxScroll = document.documentElement.scrollHeight - viewport;
      const line = folioReferenceLine(window.scrollY, maxScroll, viewport);
      const progress = stationProgress(
        stations.map((s) => s.y),
        line
      );
      const pose = folioPoseForProgress(progress, stations);
      const drift = Math.max(0, 1 - progress);
      const height = FOLIO_BASE_WIDTH * FOLIO_ASPECT;
      const x = pose.x - FOLIO_BASE_WIDTH / 2;
      const y = pose.y - height / 2;
      const rx = pose.rx - pointer.y * POINTER_TILT * drift;
      const ry = pose.ry + pointer.x * POINTER_TILT * drift;
      const scale = (pose.width / FOLIO_BASE_WIDTH) * (1 - 0.08 * pose.transit);

      folio.dataset.travel = "true";
      folio.dataset.station = names[pose.station] ?? "unaudited";
      folio.style.width = `${FOLIO_BASE_WIDTH}px`;
      folio.style.transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) perspective(1600px) ` +
        `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${pose.rz.toFixed(2)}deg) ` +
        `scale(${scale.toFixed(4)})`;
    };

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    const onResize = () => {
      collect();
      schedule();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer = pointerOffset(event.clientX, event.clientY, window.innerWidth, window.innerHeight);
      schedule();
    };

    collect();
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    travel.addEventListener("change", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      travel.removeEventListener("change", schedule);
      release();
    };
  }, [folioRef]);
}

/**
 * The Living Claim Folio: one paper HL7 FHIR R4 claim sheet for CLM-2026-0104 that travels from the
 * opening dock to the footer. Every value is read from `auditClaimBundle()` on the golden fixture
 * (and on the same bundle after the engine's suggested fix once the visitor applies it).
 */
export function LivingClaimFolio() {
  const folioRef = useRef<HTMLElement | null>(null);
  const { corrected, preview } = useFolioState();
  useFolioTravel(folioRef);

  if (!FOLIO_CLAIM) return null;
  const { submitted, corrected: aligned } = FOLIO_CLAIM;
  const { bundle, report } = corrected ? aligned : submitted;
  const removed = submitted.report.suggestedFix?.removeConditionIcd10Codes ?? [];
  const flagged = submitted.bundle.conditions.find((c) => removed.includes(c.icd10Code));
  const obs = (code: string) => submitted.bundle.observations.find((o) => o.code === code);
  const systolic = obs("systolic_bp");
  const diastolic = obs("diastolic_bp");
  const heartRate = obs("heart_rate");
  const lactate = obs("lactate");
  const quote = submitted.report.clinicalSignals.evidenceQuotes.find((q) => /shock/i.test(q));
  const satisfied = report.evidenceChecklist.filter((item) => item.satisfied).length;
  const evidenceLabel =
    report.evidenceChecklist.length === 0
      ? "No MCC left to substantiate"
      : `Evidence ${satisfied}/${report.evidenceChecklist.length}`;
  const TierIcon = TIER_ICON[report.tier.tone];
  const workspace = WORKSPACE_PREVIEWS.find((item) => item.href === preview);

  const evidence = [
    systolic && diastolic
      ? { label: "Blood pressure", value: `${systolic.valueNumber}/${diastolic.valueNumber} ${systolic.unit}`, ref: `Observation/${systolic.id}` }
      : null,
    heartRate ? { label: "Heart rate", value: `${heartRate.valueNumber} ${heartRate.unit}`, ref: `Observation/${heartRate.id}` } : null,
    lactate ? { label: "Lactate", value: `${lactate.valueNumber} ${lactate.unit}`, ref: `Observation/${lactate.id}` } : null,
    quote ? { label: "Discharge note", value: `"${quote}"`, ref: `Composition/${submitted.bundle.composition.id}` } : null,
  ].filter((item): item is { label: string; value: string; ref: string } => item !== null);

  const before = submitted.report;
  const after = aligned.report;
  const stamps: { id: FolioStationId; label: string }[] = [
    { id: "unaudited", label: corrected ? "Corrected before submit" : "Unaudited claim" },
    { id: "gap", label: corrected ? "Gap closed" : "Pre-payment gap" },
    { id: "audit", label: `Live FHIR R4 audit ${before.totalScore} to ${after.totalScore}` },
    { id: "context", label: "Global context" },
    { id: "workspaces", label: "Workspace preview" },
    { id: "verified", label: "Verified before submit" },
  ];

  const strips: { id: FolioStationId; content: React.ReactNode }[] = [
    {
      id: "unaudited",
      content: corrected
        ? `Aligned to ${bundle.claim.drgCode} at ${usd(bundle.claim.claimedTariffUsd)} before it left the hospital.`
        : `Ready to submit at ${usd(bundle.claim.claimedTariffUsd)}. No evidence check has run yet.`,
    },
    {
      id: "gap",
      content: `Payers audit after payout. The vitals that contradict ${flagged?.icd10Code ?? "the MCC"} are already in this bundle.`,
    },
    {
      id: "audit",
      content: (
        <span className="lf-ledger-line">
          <span>
            Risk {before.totalScore} to {after.totalScore}
          </span>
          <span>
            {submitted.bundle.claim.drgCode} to {aligned.bundle.claim.drgCode}
          </span>
          <span>
            {usd(submitted.bundle.claim.claimedTariffUsd)} to {usd(aligned.bundle.claim.claimedTariffUsd)}
          </span>
        </span>
      ),
    },
    { id: "context", content: "Read against the WHO [1], OECD [2] and HIRA DUR [3] baselines." },
    {
      id: "workspaces",
      content: workspace ? (
        <span className="lf-ledger-line">
          <span>{workspace.href}</span>
          {workspace.metrics.map((metric) => (
            <span key={metric.label} data-tone={metric.tone}>
              {metric.label}
            </span>
          ))}
        </span>
      ) : (
        "Point at a workspace to preview its opening claim."
      ),
    },
    {
      id: "verified",
      content: `${report.rulesEvaluatedCount} rules evaluated. ${evidenceLabel}. Variance ${
        report.tariffVarianceUsd > 0 ? `+${usd(report.tariffVarianceUsd)}` : "$0"
      }.`,
    },
  ];

  return (
    <article
      ref={folioRef}
      className="lf-folio"
      data-station="unaudited"
      data-corrected={corrected}
      data-tone={report.tier.tone}
      aria-label={`Living Claim Folio for ${bundle.claim.claimId}, Simulated FHIR Sandbox`}
    >
      <div className="lf-sheet">
        <div className="lf-paper">
          <header className="lf-head">
            <ClaimSeal pathId="folio-seal-legend" className="lf-seal" />
            <span className="lf-brand">
              <span className="font-editorial lf-brand-name">ClaimSmart</span>
              <span className="lf-micro">FHIR R4 Cross-Check</span>
            </span>
            <span className="lf-sandbox">Simulated FHIR Sandbox</span>
          </header>

          <div className="lf-id">
            <p className="lf-micro">Inpatient claim · {bundle.encounter.facilityName}</p>
            <p className="lf-claim">{bundle.claim.claimId}</p>
            <p className="font-editorial lf-title">{bundle.claim.drgTitle}</p>
            {flagged ? (
              <p className="lf-dx" data-removed={corrected}>
                <span className="lf-dx-code">{flagged.icd10Code}</span> {flagged.display}
                <span className="lf-dx-note">{corrected ? "removed" : "secondary Dx"}</span>
              </p>
            ) : null}
          </div>

          <dl className="lf-cells">
            <div>
              <dt className="lf-micro">Billed DRG</dt>
              <dd className="lf-cell-mono">{bundle.claim.drgCode}</dd>
            </div>
            <div>
              <dt className="lf-micro">Claimed tariff</dt>
              <dd className="lf-cell-num">
                <AnimatedNumber value={bundle.claim.claimedTariffUsd} format="usd" />
              </dd>
            </div>
            <div>
              <dt className="lf-micro">Risk index</dt>
              <dd className="lf-cell-score">
                <AnimatedNumber value={report.totalScore} />
                <span className="lf-cell-unit">/100</span>
              </dd>
            </div>
          </dl>

          <p className="lf-tier">
            <TierIcon className="lf-tier-icon" aria-hidden="true" />
            <span>
              {report.tier.shortLabel} · {report.tier.rangeLabel}
            </span>
          </p>

          <ul className="lf-evidence" aria-label="Clinical evidence in the FHIR bundle">
            {evidence.map((item) => (
              <li key={item.ref} title={item.ref}>
                <span className="lf-ev-label">{item.label}</span>
                <span className="lf-ev-value">{item.value}</span>
              </li>
            ))}
          </ul>

          <div className="lf-stamps" aria-hidden="true">
            {stamps.map((stamp) => (
              <span key={stamp.id} className="lf-stamp" data-for={stamp.id}>
                {stamp.label}
              </span>
            ))}
          </div>

          <div className="lf-strips">
            {strips.map((strip) => (
              <p key={strip.id} className="lf-strip" data-for={strip.id}>
                {strip.content}
              </p>
            ))}
          </div>

          <p className="lf-foot">
            <span>{report.engineVersion}</span>
            <span>{evidenceLabel}</span>
          </p>
        </div>

      </div>
    </article>
  );
}
