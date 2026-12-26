import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AnimatedCursor } from "../components/AnimatedCursor";
import { CameraStage, type CameraKey } from "../components/CameraStage";
import { SpotlightMask } from "../components/SpotlightMask";
import { AppShell, CONTENT_W, CONTENT_X } from "../screens/AppShell";
import { EvidenceGraph } from "../screens/EvidenceGraph";
import { actFrames, cueFrame } from "../script";
import { Box, Button, Mono, Sheet, SheetTitle, Tag, TierPill, fade, type Tone } from "../screens/ui";
import { COLOR, FONT } from "../theme";

const STAGE_H = 2720;

const KPI = { y: 136, h: 170 };
const QUEUE = { y: 336, h: 560 };
const DETAIL = { x: CONTENT_X, y: 930, w: 960, h: 720 };
const ADJ = { x: CONTENT_X + 1000, y: 930, w: CONTENT_W - 1000, h: 720 };
const GRAPH = { y: 1690, h: 650 };
const LOG = { y: 2380, h: 300 };

const ROW_TOP = 160;
const ROW_H = 72;

const ROW_CLICK = cueFrame("auditor", 1, 0.2);
const GRAPH_IN = cueFrame("auditor", 3);
const RECORD_CLICK = cueFrame("auditor", 4, 1.2);
const RECORD_AGAIN = cueFrame("auditor", 5, 1.8);
const KPIS_IN = RECORD_AGAIN + 20;
const LOG_IN = KPIS_IN + 50;
const ACT_END = actFrames("auditor");

/** Every beat is pinned to its spoken cue (see src/script.ts). */
const T = {
  rowClick: ROW_CLICK,
  encounters: ROW_CLICK + 14,
  dur: cueFrame("auditor", 2),
  graph: GRAPH_IN,
  overlapLit: GRAPH_IN + 30,
  durLit: GRAPH_IN + 80,
  adjudicate: RECORD_CLICK - 46,
  recordClick: RECORD_CLICK,
  switchClick: cueFrame("auditor", 5, 0.5),
  recordAgain: RECORD_AGAIN,
  kpis: KPIS_IN,
  log: LOG_IN,
  exportClick: LOG_IN + 40,
} as const;

const CAMERA: readonly CameraKey[] = [
  { at: 0, x: 960, y: 540, scale: 1 },
  { at: T.encounters, x: 836, y: 1180, scale: 1.24 },
  { at: T.dur, x: 836, y: 1470, scale: 1.24 },
  { at: T.graph, x: 1110, y: 2015, scale: 1.02 },
  { at: T.adjudicate, x: 1580, y: 1420, scale: 1.22 },
  { at: T.kpis, x: 1110, y: 330, scale: 1.12 },
  { at: T.log, x: 1110, y: 2470, scale: 1.08 },
];

const RECORD_BTN = { x: ADJ.x + ADJ.w / 2, y: ADJ.y + 590 };
const SWITCH_BTN = { x: ADJ.x + ADJ.w / 2, y: ADJ.y + 488 };
const EXPORT_BTN = { x: CONTENT_X + CONTENT_W - 32 - 130, y: LOG.y + 56 };
const ROW_0109_Y = QUEUE.y + ROW_TOP + ROW_H + ROW_H / 2;

interface QueueRow {
  id: string;
  facility: string;
  icd: string;
  admitted: string;
  billed: string;
  tone: Tone;
  tier: string;
  score: number;
  status: string;
}

const ROWS: readonly QueueRow[] = [
  { id: "CLM-2026-0104", facility: "Metro General Hospital", icd: "A09", admitted: "2026-12-20", billed: "$680", tone: "fast", tier: "Fast-track", score: 0, status: "Auto-approved" },
  { id: "CLM-2026-0109", facility: "Metro General Hospital", icd: "I10 + E78.5", admitted: "2026-12-18", billed: "$1,290", tone: "crit", tier: "Payer review", score: 92, status: "Pended" },
  { id: "CLM-2026-0115", facility: "St. Luke Orthopedic Center", icd: "M17.1", admitted: "2026-12-18", billed: "$890", tone: "crit", tier: "Payer review", score: 63, status: "Pended" },
  { id: "CLM-2026-0121", facility: "Metro General Hospital", icd: "J18.9", admitted: "2026-12-19", billed: "$1,120", tone: "fast", tier: "Fast-track", score: 0, status: "Auto-approved" },
  { id: "CLM-2026-0124", facility: "Harbor Regional Clinic", icd: "E11.9", admitted: "2026-12-22", billed: "$410", tone: "fast", tier: "Fast-track", score: 0, status: "Auto-approved" },
];

const QUEUE_COLS: readonly [string, number][] = [
  ["Claim", 230],
  ["Facility", 330],
  ["ICD-10", 180],
  ["Admitted", 180],
  ["Billed", 130],
  ["Risk", 290],
  ["Status", 160],
];

const Kpis: React.FC<{ frame: number }> = ({ frame }) => {
  const decided = frame >= T.recordAgain + 6;
  const bump = interpolate(frame, [T.kpis + 16, T.kpis + 24, T.kpis + 36], [1, 1.18, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cells: readonly { label: string; value: string; sub?: string; color: string; scale?: number }[] = [
    { label: "Claims in queue", value: "5", color: COLOR.ink },
    { label: "Fast-track", value: "3 / 5", color: COLOR.emerald },
    { label: "Needs decision", value: decided && frame >= T.kpis + 20 ? "1" : "2", sub: "Workflow status Pended", color: COLOR.ink, scale: bump },
    { label: "High-risk tier", value: "2", sub: "Risk score Payer review 60-100", color: COLOR.crimson },
    { label: "Tariff variance at risk", value: "$0", color: COLOR.ink },
  ];
  return (
    <Sheet x={CONTENT_X} y={KPI.y} w={CONTENT_W} h={KPI.h} style={{ padding: 0, display: "flex" }}>
      {cells.map((cell, i) => (
        <div key={cell.label} style={{ flex: 1, padding: "28px 32px", borderLeft: i === 0 ? "none" : `1px solid ${COLOR.hairline}` }}>
          <div style={{ fontFamily: FONT.sans, fontSize: 20, color: COLOR.inkMuted }}>{cell.label}</div>
          <div
            style={{
              marginTop: 8,
              fontFamily: FONT.sans,
              fontWeight: 700,
              fontSize: 48,
              color: cell.color,
              transform: `scale(${cell.scale ?? 1})`,
              transformOrigin: "left center",
            }}
          >
            {cell.value}
          </div>
          {cell.sub ? <div style={{ fontFamily: FONT.sans, fontSize: 17, color: COLOR.inkMuted }}>{cell.sub}</div> : null}
        </div>
      ))}
    </Sheet>
  );
};

const Queue: React.FC<{ frame: number }> = ({ frame }) => {
  const selected = fade(frame, T.rowClick, T.rowClick + 8);
  return (
    <Sheet x={CONTENT_X} y={QUEUE.y} w={CONTENT_W} h={QUEUE.h}>
      <SheetTitle title="Triage queue" meta="5 of 5 · Claim" />
      <div style={{ position: "absolute", left: 32, right: 32, top: 100, display: "flex", height: 48, alignItems: "center", padding: "0 18px", borderRadius: 10, backgroundColor: "#F1F4F3", fontFamily: FONT.sans, fontWeight: 600, fontSize: 18, color: COLOR.inkMuted }}>
        {QUEUE_COLS.map(([label, width]) => (
          <span key={label} style={{ width }}>
            {label}
          </span>
        ))}
      </div>
      {ROWS.map((row, i) => {
        const isSel = row.id === "CLM-2026-0109";
        const tint = isSel ? selected : 0;
        return (
          <div
            key={row.id}
            style={{
              position: "absolute",
              left: 32,
              right: 32,
              top: ROW_TOP + i * ROW_H,
              height: ROW_H,
              display: "flex",
              alignItems: "center",
              padding: "0 18px",
              boxSizing: "border-box",
              borderBottom: `1px solid ${COLOR.hairline}`,
              backgroundColor: `rgba(225, 241, 240, ${tint})`,
              boxShadow: tint > 0 ? `inset ${Math.round(5 * tint)}px 0 0 ${COLOR.teal}` : "none",
            }}
          >
            <span style={{ width: 230, fontFamily: FONT.mono, fontWeight: 600, fontSize: 19, color: COLOR.ink, textDecoration: "underline", textUnderlineOffset: 6 }}>{row.id}</span>
            <span style={{ width: 330, fontFamily: FONT.sans, fontSize: 20, color: COLOR.ink }}>{row.facility}</span>
            <span style={{ width: 180, fontFamily: FONT.mono, fontSize: 19, color: COLOR.inkMuted }}>{row.icd}</span>
            <span style={{ width: 180, fontFamily: FONT.sans, fontSize: 19, color: COLOR.inkMuted }}>{row.admitted}</span>
            <span style={{ width: 130, fontFamily: FONT.mono, fontWeight: 600, fontSize: 19, color: COLOR.ink }}>{row.billed}</span>
            <span style={{ width: 290, display: "flex", alignItems: "center", gap: 14 }}>
              <TierPill tone={row.tone} label={row.tier} size={17} />
              <Mono size={19} color={COLOR.ink} weight={600}>
                {row.score}
              </Mono>
            </span>
            <span style={{ width: 160, fontFamily: FONT.sans, fontSize: 18, fontWeight: 600, color: row.status === "Pended" ? COLOR.amber : COLOR.emerald }}>
              {isSel && frame >= T.recordAgain + 6 ? "Addendum requested" : row.status}
            </span>
          </div>
        );
      })}
    </Sheet>
  );
};

const RedRow: React.FC<{ cells: readonly [string, number, boolean?][] }> = ({ cells }) => (
  <div style={{ display: "flex", alignItems: "center", minHeight: 76, padding: "0 18px", backgroundColor: COLOR.crimsonSoft, borderBottom: "1px solid #F8C9CF", color: COLOR.crimson }}>
    {cells.map(([text, width, mono]) => (
      <span key={text} style={{ width, fontFamily: mono ? FONT.mono : FONT.sans, fontSize: 17, fontWeight: mono ? 600 : 500, whiteSpace: "nowrap" }}>
        {text}
      </span>
    ))}
  </div>
);

const Detail: React.FC = () => (
  <Sheet x={DETAIL.x} y={DETAIL.y} w={DETAIL.w} h={DETAIL.h}>
    <Mono size={17} weight={600}>
      CLM-2026-0109 · Metro General Hospital · Dr. H. Patel (Cardiology)
    </Mono>
    <div style={{ marginTop: 8, fontFamily: FONT.sans, fontWeight: 700, fontSize: 30, color: COLOR.ink }}>Hypertension & Lipid Disorder Inpatient Monitoring</div>
    <Mono size={17}>Patient token sha256:f3c6906e...28cd6e</Mono>
    <div style={{ marginTop: 30 }}>
      <SheetTitle title="Cross-facility encounters" meta="sha256:f3c6906e...28cd6e" />
    </div>
    <RedRow cells={[["CLM-2026-0109", 170, true], ["Metro General Hospital", 220], ["IMP", 56, true], ["2026-12-18 to 2026-12-21", 270, true], ["Inpatient overlap", 140]]} />
    <RedRow cells={[["CLM-2026-0088", 170, true], ["Harbor Regional Clinic", 220], ["IMP", 56, true], ["2026-12-19 to 2026-12-22", 270, true], ["Inpatient overlap", 140]]} />
    <div style={{ marginTop: 34 }}>
      <SheetTitle title="DUR alerts" meta="MedicationRequest" />
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "10px 18px" }}>
      <span style={{ width: 230, fontFamily: FONT.sans, fontWeight: 600, fontSize: 19, color: COLOR.ink }}>Atorvastatin 20 mg Tablet (30-Day Chronic Pack)</span>
      <Tag tone="crit" size={16}>
        Therapeutic duplication
      </Tag>
      <span style={{ flex: 1, fontFamily: FONT.sans, fontSize: 18, lineHeight: 1.4, color: COLOR.inkMuted }}>
        Patient holds <b style={{ color: COLOR.crimson }}>21 days</b> of active remaining supply from Harbor Regional Clinic (CLM-2026-0088). New 30-day dispense duplicates active chronic therapy.
      </span>
    </div>
  </Sheet>
);

const Adjudication: React.FC<{ frame: number }> = ({ frame }) => {
  const forbidden = frame >= T.recordClick + 6 && frame < T.switchClick + 8;
  const forbiddenT = fade(frame, T.recordClick + 6, T.recordClick + 14);
  const isPa = frame >= T.switchClick + 6;
  const recorded = frame >= T.recordAgain + 6;
  return (
    <Sheet x={ADJ.x} y={ADJ.y} w={ADJ.w} h={ADJ.h}>
      <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 28, color: COLOR.ink }}>Adjudication</div>
      <Box x={32} y={90} w={ADJ.w - 64}>
        <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 19, color: COLOR.ink }}>Decision</div>
        <div style={{ marginTop: 8, height: 58, borderRadius: 12, border: `1.5px solid ${COLOR.hairlineStrong}`, display: "flex", alignItems: "center", padding: "0 18px", fontFamily: FONT.sans, fontWeight: 600, fontSize: 20, color: COLOR.ink }}>
          Request clinical addendum
        </div>
        <div style={{ marginTop: 22, fontFamily: FONT.sans, fontWeight: 600, fontSize: 19, color: COLOR.ink }}>Rationale</div>
        <div style={{ marginTop: 8, height: 110, borderRadius: 12, border: `1.5px solid ${COLOR.hairlineStrong}`, padding: "14px 18px", boxSizing: "border-box", fontFamily: FONT.sans, fontSize: 18, lineHeight: 1.45, color: COLOR.ink }}>
          Overlap with CLM-2026-0088 at Harbor Regional Clinic. Request admission and discharge notes.
        </div>
      </Box>
      {forbidden ? (
        <Box
          x={32}
          y={404}
          w={ADJ.w - 64}
          h={130}
          style={{ borderRadius: 14, backgroundColor: COLOR.crimsonSoft, padding: "14px 18px", boxSizing: "border-box", opacity: forbiddenT, transform: `translateX(${interpolate(frame, [T.recordClick + 6, T.recordClick + 9, T.recordClick + 12, T.recordClick + 15], [0, -8, 6, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}px)` }}
        >
          <div style={{ fontFamily: FONT.sans, fontSize: 16, lineHeight: 1.35, color: COLOR.crimson }}>
            <b style={{ fontFamily: FONT.mono }}>403 FORBIDDEN</b> · Only a payer verifier or sandbox administrator can record a Tier 2 verdict.
          </div>
          <div style={{ marginTop: 10, height: 44, borderRadius: 999, border: `1.5px solid ${COLOR.teal}`, backgroundColor: COLOR.tealSoft, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.sans, fontWeight: 700, fontSize: 17, color: COLOR.tealDeep }}>
            Switch to PA · Payer Verifier
          </div>
        </Box>
      ) : null}
      {isPa ? (
        <Box x={32} y={420} w={ADJ.w - 64} style={{ opacity: fade(frame, T.switchClick + 6, T.switchClick + 14) }}>
          <TierPill tone="accent" label="Signed in as PA · Payer Verifier" size={17} />
        </Box>
      ) : null}
      <Box x={32} y={560} w={ADJ.w - 64}>
        <Button frame={frame} pressAt={frame < T.switchClick ? T.recordClick : T.recordAgain} label={recorded ? "Decision recorded" : "Record decision"} style={{ width: "100%", height: 60 }} />
      </Box>
      {recorded ? (
        <Box x={32} y={640} w={ADJ.w - 64} style={{ opacity: fade(frame, T.recordAgain + 6, T.recordAgain + 16) }}>
          <span style={{ fontFamily: FONT.sans, fontSize: 17, color: COLOR.emerald, fontWeight: 600 }}>Addendum requested · logged by PA · Payer Verifier</span>
        </Box>
      ) : null}
    </Sheet>
  );
};

const LOG_COLS: readonly [string, number][] = [
  ["Claim", 230],
  ["Actor", 300],
  ["Decision", 260],
  ["Rationale", 600],
];

const DecisionLog: React.FC<{ frame: number }> = ({ frame }) => {
  const newRow = fade(frame, T.recordAgain + 8, T.recordAgain + 24);
  const rows = [
    { claim: "CLM-2026-0109", actor: "PA · Payer Verifier", decision: "Addendum requested", why: "Overlap with CLM-2026-0088 at Harbor Regional Clinic.", fresh: true },
    { claim: "CLM-2026-0104", actor: "HC · Hospital Coder", decision: "Auto-approved", why: "Submitted at risk 0: fast-track.", fresh: false },
  ];
  return (
    <Sheet x={CONTENT_X} y={LOG.y} w={CONTENT_W} h={LOG.h}>
      <SheetTitle title="Decision log" meta="append-only" />
      <Box x={CONTENT_W - 32 - 260} y={28} w={260}>
        <Button frame={frame} pressAt={T.exportClick} label="Export audit CSV" variant="soft" style={{ width: "100%", height: 56 }} />
      </Box>
      <div style={{ display: "flex", height: 48, alignItems: "center", padding: "0 18px", borderRadius: 10, backgroundColor: "#F1F4F3", fontFamily: FONT.sans, fontWeight: 600, fontSize: 18, color: COLOR.inkMuted }}>
        {LOG_COLS.map(([label, width]) => (
          <span key={label} style={{ width }}>
            {label}
          </span>
        ))}
      </div>
      {rows.map((row) => {
        const t = row.fresh ? newRow : 1;
        if (t <= 0) {
          return null;
        }
        return (
          <div key={row.claim} style={{ display: "flex", alignItems: "center", height: 64, padding: "0 18px", borderBottom: `1px solid ${COLOR.hairline}`, opacity: t, backgroundColor: row.fresh ? `rgba(225, 241, 240, ${1 - fade(frame, T.log + 40, T.log + 90)})` : "transparent" }}>
            <span style={{ width: 230, fontFamily: FONT.mono, fontWeight: 600, fontSize: 18 }}>{row.claim}</span>
            <span style={{ width: 300, fontFamily: FONT.sans, fontSize: 19 }}>{row.actor}</span>
            <span style={{ width: 260, fontFamily: FONT.sans, fontSize: 19, fontWeight: 600 }}>{row.decision}</span>
            <span style={{ width: 600, fontFamily: FONT.sans, fontSize: 18, color: COLOR.inkMuted }}>{row.why}</span>
          </div>
        );
      })}
    </Sheet>
  );
};

const Callout: React.FC<{ x: number; y: number; at: number; until: number; frame: number; tone: "crit" | "accent"; points: string; text: string }> = ({ x, y, at, until, frame, tone, points, text }) => {
  const t = interpolate(frame, [at, at + 10, until - 8, until], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (t <= 0) {
    return null;
  }
  return (
    <Box x={x} y={y} w={520} style={{ opacity: t, transform: `translateY(${(1 - t) * 12}px)`, padding: "14px 20px", borderRadius: 14, backgroundColor: COLOR.ink, color: "#FFFFFF", boxSizing: "border-box", display: "flex", gap: 14, alignItems: "baseline" }}>
      <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 22, color: tone === "crit" ? "#FF8A80" : COLOR.tealOnDark }}>{points}</span>
      <span style={{ fontFamily: FONT.sans, fontSize: 19, lineHeight: 1.35 }}>{text}</span>
    </Box>
  );
};

/** Act 4 (1:18 to 1:55): /auditor queue, cross-facility overlap, HIRA-style DUR, evidence graph and the 403 role guard. */
export const Act4Auditor: React.FC = () => {
  const frame = useCurrentFrame();
  const role = frame >= T.switchClick + 6 ? "PA" : "HC";
  const queueCount = frame >= T.recordAgain + 6 ? 1 : 2;
  return (
    <AbsoluteFill>
      <CameraStage keys={CAMERA} stageWidth={1920} stageHeight={STAGE_H}>
        <AppShell active="auditor" title="Adjudication Queue" role={role} queueCount={queueCount} stageHeight={STAGE_H}>
          <Kpis frame={frame} />
          <Queue frame={frame} />
          <Detail />
          <Adjudication frame={frame} />
          <Sheet x={CONTENT_X} y={GRAPH.y} w={CONTENT_W} h={GRAPH.h}>
            <SheetTitle title="FHIR & cross-claim evidence graph" meta="Patient · Encounter · Condition · Observation · MedicationRequest" />
            <EvidenceGraph frame={frame} drawAt={T.graph + 10} overlapAt={T.overlapLit} durAt={T.durLit} width={CONTENT_W - 64} />
          </Sheet>
          <DecisionLog frame={frame} />
        </AppShell>
        <Callout frame={frame} at={T.overlapLit + 6} until={T.durLit} x={CONTENT_X + 32} y={GRAPH.y + 560} tone="crit" points="+60" text="Impossible cross-facility inpatient overlap on one token" />
        <Callout frame={frame} at={T.durLit + 6} until={T.adjudicate} x={CONTENT_X + 32} y={GRAPH.y + 560} tone="crit" points="+32" text="Duplicate atorvastatin with 21 days of supply left" />
        <SpotlightMask target={{ x: CONTENT_X, y: KPI.y, w: CONTENT_W, h: KPI.h }} from={40} to={T.rowClick - 30} stageWidth={1920} stageHeight={STAGE_H} dim={0.3} />
        <SpotlightMask target={{ x: DETAIL.x + 32, y: DETAIL.y + 170, w: DETAIL.w - 64, h: 210 }} from={T.encounters + 18} to={T.dur + 4} stageWidth={1920} stageHeight={STAGE_H} />
        <SpotlightMask target={{ x: DETAIL.x + 32, y: DETAIL.y + 440, w: DETAIL.w - 64, h: 200 }} from={T.dur + 16} to={T.graph} stageWidth={1920} stageHeight={STAGE_H} />
        <SpotlightMask target={{ x: ADJ.x + 32, y: ADJ.y + 404, w: ADJ.w - 64, h: 130 }} from={T.recordClick + 10} to={T.switchClick + 4} stageWidth={1920} stageHeight={STAGE_H} dim={0.4} />
        <SpotlightMask target={{ x: CONTENT_X + 2 * (CONTENT_W / 5), y: KPI.y, w: CONTENT_W / 5, h: KPI.h, r: 0 }} from={T.kpis + 10} to={T.log} stageWidth={1920} stageHeight={STAGE_H} dim={0.4} />
        <AnimatedCursor
          appearAt={T.rowClick - 80}
          hideAt={T.graph}
          travel={40}
          waypoints={[
            { at: T.rowClick - 80, x: 1300, y: 900 },
            { at: T.rowClick, x: CONTENT_X + 150, y: ROW_0109_Y, click: true },
          ]}
        />
        <AnimatedCursor
          appearAt={T.adjudicate + 10}
          hideAt={T.kpis}
          travel={24}
          waypoints={[
            { at: T.adjudicate + 10, x: ADJ.x + 120, y: ADJ.y + 300 },
            { at: T.recordClick, x: RECORD_BTN.x, y: RECORD_BTN.y, click: true },
            { at: T.switchClick, x: SWITCH_BTN.x, y: SWITCH_BTN.y, click: true },
            { at: T.recordAgain, x: RECORD_BTN.x, y: RECORD_BTN.y, click: true },
          ]}
        />
        <AnimatedCursor
          appearAt={T.log + 10}
          hideAt={ACT_END}
          travel={26}
          waypoints={[
            { at: T.log + 10, x: 1300, y: LOG.y + 200 },
            { at: T.exportClick, x: EXPORT_BTN.x, y: EXPORT_BTN.y, click: true },
          ]}
        />
      </CameraStage>
    </AbsoluteFill>
  );
};
