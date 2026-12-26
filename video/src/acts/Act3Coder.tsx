import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AnimatedCursor } from "../components/AnimatedCursor";
import { CameraStage, type CameraKey } from "../components/CameraStage";
import { SpotlightMask } from "../components/SpotlightMask";
import { StampSlam } from "../components/StampSlam";
import { AppShell, CONTENT_X } from "../screens/AppShell";
import { cueFrame } from "../script";
import { Box, Button, Mono, Sheet, SheetTitle, Tag, TierPill, fade, rollNumber, usd } from "../screens/ui";
import { COLOR, FONT } from "../theme";

const STAGE_H = 1620;
const LEFT = { x: CONTENT_X, w: 900 };
const RIGHT = { x: 1296, w: 568 };

const DIAG = { y: 320, h: 280 };
const IND = { y: 630, h: 520 };
const NOTE = { y: 1180, h: 210 };
const RESULT = { y: 320, h: 560 };
const SIGNALS = { y: 910, h: 250 };
const ALIGN = { y: 1190, h: 200 };

const RUN_BTN = { x: RIGHT.x + 32, y: SIGNALS.y + 166 };
const ALIGN_BTN = { x: RIGHT.x + 32, y: ALIGN.y + 112 };

const RUN_CLICK = cueFrame("coder", 3, 0.4);
const ALIGN_CLICK = cueFrame("coder", 4, 0.4);
const SUBMIT_CLICK = cueFrame("coder", 5, 0.3);
const STAMP_2 = cueFrame("coder", 5, 0.7);

/** Every beat is pinned to its spoken cue (see src/script.ts). */
const T = {
  stamp1: cueFrame("coder", 0, 1.2),
  stamp1Out: cueFrame("coder", 1, -0.13),
  indicators: cueFrame("coder", 1),
  note: cueFrame("coder", 2),
  signals: RUN_CLICK - 40,
  runClick: RUN_CLICK,
  geminiLive: RUN_CLICK + 30,
  align: ALIGN_CLICK - 30,
  alignClick: ALIGN_CLICK,
  submitClick: SUBMIT_CLICK,
  stamp2: STAMP_2,
  settle: STAMP_2 + 24,
} as const;

const CAMERA: readonly CameraKey[] = [
  { at: 0, x: 1000, y: 560, scale: 1 },
  { at: 40, x: 1500, y: 600, scale: 1.18 },
  { at: T.indicators, x: 806, y: 880, scale: 1.32 },
  { at: T.note, x: 806, y: 1320, scale: 1.24 },
  { at: T.signals, x: 1580, y: 1035, scale: 1.34 },
  { at: T.align, x: 1460, y: 860, scale: 1 },
  { at: T.settle, x: 960, y: 700, scale: 1, duration: 60 },
];

const INDICATORS: readonly { name: string; ref: string; value: string; unit: string; rubric: string | null }[] = [
  { name: "Systolic Blood Pressure", ref: "Observation/obs-bp-s-0104", value: "118", unit: "mmHg", rubric: "< 90" },
  { name: "Diastolic Blood Pressure", ref: "Observation/obs-bp-d-0104", value: "76", unit: "mmHg", rubric: null },
  { name: "Mean Arterial Pressure", ref: "Observation/obs-map-0104", value: "90", unit: "mmHg", rubric: "< 65" },
  { name: "Heart Rate", ref: "Observation/obs-hr-0104", value: "84", unit: "bpm", rubric: "> 110" },
  { name: "Venous Serum Lactate", ref: "Observation/obs-lac-0104", value: "1.1", unit: "mmol/L", rubric: ">= 2.0" },
  { name: "IV bolus or vasopressor", ref: "Procedure/proc-0104-1 · maintenance only", value: "None", unit: "", rubric: "required" },
];

const SIGNAL_CHIPS = ["Stability asserted: yes", "Shock negated: yes", "Mild dehydration: yes", "Resuscitation: no"];

const TableHead: React.FC<{ cols: readonly [string, number][] }> = ({ cols }) => (
  <div
    style={{
      display: "flex",
      height: 52,
      alignItems: "center",
      padding: "0 18px",
      borderRadius: 10,
      backgroundColor: "#F1F4F3",
      fontFamily: FONT.sans,
      fontWeight: 600,
      fontSize: 18,
      color: COLOR.inkMuted,
    }}
  >
    {cols.map(([label, width]) => (
      <span key={label} style={{ width }}>
        {label}
      </span>
    ))}
  </div>
);

const Header: React.FC = () => (
  <Box x={CONTENT_X} y={136} w={1508}>
    <Mono size={20} color={COLOR.inkMuted} weight={600}>
      CLM-2026-0104 · Metro General Hospital
    </Mono>
    <div style={{ marginTop: 10, fontFamily: FONT.sans, fontWeight: 700, fontSize: 42, letterSpacing: "-0.025em", color: COLOR.ink }}>
      Esophagitis, Gastroenteritis & Misc Digestive Disorders w/ MCC
    </div>
    <div style={{ marginTop: 8, fontFamily: FONT.sans, fontSize: 22, color: COLOR.inkMuted }}>
      R.K. · F 34 · Inpatient 2026-12-20 to 2026-12-22 · Dr. E. Vance (Internal Medicine)
    </div>
    <div style={{ marginTop: 26, height: 1, backgroundColor: COLOR.hairline }} />
  </Box>
);

const Diagnoses: React.FC<{ aligned: number }> = ({ aligned }) => (
  <Sheet x={LEFT.x} y={DIAG.y} w={LEFT.w} h={DIAG.h}>
    <SheetTitle
      title="Coded diagnoses"
      meta="Condition"
      right={<Mono size={18}>{aligned > 0.5 ? "DRG-392 · $680" : "DRG-391-MCC · $2,140"}</Mono>}
    />
    <TableHead cols={[["ICD-10", 130], ["Role", 170], ["Description", 400], ["Evidence", 140]]} />
    {[
      { code: "A09", role: "Principal", desc: "Infectious gastroenteritis and colitis", tag: <Tag tone="neutral">No rubric</Tag>, removed: 0 },
      { code: "R57.1", role: "Secondary", desc: "Hypovolemic shock", tag: <Tag tone="crit">0/5 met</Tag>, removed: aligned },
    ].map((row) => (
      <div
        key={row.code}
        style={{
          display: "flex",
          alignItems: "center",
          height: 66,
          padding: "0 18px",
          borderBottom: `1px solid ${COLOR.hairline}`,
          opacity: 1 - row.removed * 0.7,
          textDecoration: row.removed > 0.5 ? "line-through" : "none",
        }}
      >
        <span style={{ width: 130, fontFamily: FONT.mono, fontWeight: 600, fontSize: 21, color: COLOR.ink }}>{row.code}</span>
        <span style={{ width: 170, fontFamily: FONT.sans, fontSize: 21, color: COLOR.ink }}>{row.role}</span>
        <span style={{ width: 400, fontFamily: FONT.sans, fontSize: 20, color: COLOR.inkMuted }}>{row.desc}</span>
        {row.tag}
      </div>
    ))}
  </Sheet>
);

const Indicators: React.FC<{ aligned: number }> = ({ aligned }) => (
  <Sheet x={LEFT.x} y={IND.y} w={LEFT.w} h={IND.h}>
    <SheetTitle title="Clinical indicators" meta="Observation · Procedure" />
    <TableHead cols={[["Observation", 380], ["Value", 150], ["R57.1 rubric", 150], ["Check", 150]]} />
    {INDICATORS.map((row) => (
      <div key={row.name} style={{ display: "flex", alignItems: "center", height: 60, padding: "0 18px", borderBottom: `1px solid ${COLOR.hairline}` }}>
        <span style={{ width: 380 }}>
          <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 20, color: COLOR.ink }}>{row.name}</div>
          <Mono size={15}>{row.ref}</Mono>
        </span>
        <span style={{ width: 150, fontFamily: FONT.mono, fontWeight: 600, fontSize: 22, color: COLOR.ink }}>
          {row.value} <span style={{ fontSize: 16, color: COLOR.inkMuted, fontWeight: 500 }}>{row.unit}</span>
        </span>
        <span style={{ width: 150 }}>
          <Mono size={18}>{row.rubric ?? "Not cited"}</Mono>
        </span>
        {row.rubric === null || aligned > 0.5 ? (
          <span style={{ fontFamily: FONT.sans, fontSize: 18, color: COLOR.inkMuted }}>Not cited</span>
        ) : (
          <Tag tone="crit" size={16}>
            {row.rubric === "required" ? "MISSING" : "not met"}
          </Tag>
        )}
      </div>
    ))}
  </Sheet>
);

const Highlight: React.FC<{ children: React.ReactNode; on: number }> = ({ children, on }) => (
  <span
    style={{
      backgroundImage: `linear-gradient(${COLOR.tealSoft}, ${COLOR.tealSoft})`,
      backgroundRepeat: "no-repeat",
      backgroundSize: `${on * 100}% 100%`,
      color: on > 0.5 ? COLOR.tealDeep : COLOR.ink,
      fontWeight: on > 0.5 ? 600 : 400,
      padding: "0 2px",
    }}
  >
    {children}
  </span>
);

const Note: React.FC<{ frame: number }> = ({ frame }) => {
  const h1 = fade(frame, T.note + 30, T.note + 50);
  const h2 = fade(frame, T.note + 60, T.note + 80);
  return (
    <Sheet x={LEFT.x} y={NOTE.y} w={LEFT.w} h={NOTE.h}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Mono size={17}>Composition/comp-0104 · Inpatient Discharge Summary</Mono>
        <span style={{ marginLeft: "auto", opacity: fade(frame, T.note + 90, T.note + 104) }}>
          <Tag tone="crit">R57.1 · 0/5 criteria met</Tag>
        </span>
      </div>
      <div style={{ marginTop: 16, paddingLeft: 18, borderLeft: `3px solid ${COLOR.hairlineStrong}`, fontFamily: FONT.sans, fontSize: 21, lineHeight: 1.5, color: COLOR.ink }}>
        &ldquo;34-year-old female admitted for 48-hour observation with uncomplicated acute gastroenteritis and mild dehydration. Patient remained <Highlight on={h1}>hemodynamically stable</Highlight> and normotensive throughout admission with{" "}
        <Highlight on={h2}>no signs of shock</Highlight> or hypotension.&rdquo;
      </div>
    </Sheet>
  );
};

const Stat: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color = COLOR.onInverse }) => (
  <div style={{ flex: 1 }}>
    <div style={{ fontFamily: FONT.sans, fontSize: 16, color: COLOR.onInverseMuted, whiteSpace: "nowrap" }}>{label}</div>
    <div style={{ marginTop: 6, fontFamily: FONT.sans, fontWeight: 700, fontSize: 30, color }}>{value}</div>
  </div>
);

const ResultCard: React.FC<{ frame: number }> = ({ frame }) => {
  const score = rollNumber(frame, T.alignClick + 4, T.alignClick + 64, 84, 0);
  const aligned = frame >= T.alignClick + 30;
  const submitted = frame >= T.submitClick + 6;
  const billed = rollNumber(frame, T.alignClick + 4, T.alignClick + 64, 2140, 680);
  const variance = billed - 680;
  return (
    <Box
      x={RIGHT.x}
      y={RESULT.y}
      w={RIGHT.w}
      h={RESULT.h}
      style={{ backgroundColor: COLOR.inverse, borderRadius: 26, padding: 34, boxSizing: "border-box", color: COLOR.onInverse }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ maxWidth: 360 }}>
          <Mono size={16} color={COLOR.onInverseMuted} weight={600}>
            PRE-SUBMISSION RESULT · CLM-2026-0104
          </Mono>
          <div style={{ marginTop: 12, fontFamily: FONT.sans, fontWeight: 700, fontSize: 26, lineHeight: 1.25 }}>
            {aligned ? "Straight-through to payment" : "Pend for payer DRG validation with FHIR evidence"}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontFamily: FONT.sans,
              fontWeight: 700,
              fontSize: 104,
              lineHeight: 0.9,
              letterSpacing: "-0.04em",
              color: score >= 60 ? "#FF8A80" : "#6EE7B7",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {score}
          </div>
          <Mono size={17} color={COLOR.onInverseMuted}>
            / 100
          </Mono>
        </div>
      </div>
      <div style={{ marginTop: 8, fontFamily: FONT.sans, fontSize: 18, color: COLOR.onInverseMuted }}>
        Risk index 0-100, not fraud probability · Scored by /api/v1
      </div>
      <div style={{ marginTop: 16 }}>
        <TierPill tone={aligned ? "fast" : "crit"} label={aligned ? "Fast-track" : "Payer review"} size={20} />
      </div>
      <div style={{ marginTop: 22, paddingTop: 20, borderTop: "1px solid rgba(255,255,255,0.14)", display: "flex" }}>
        <Stat label={aligned ? "Billed DRG-392" : "Billed DRG-391-MCC"} value={usd(billed)} />
        <Stat label="Base DRG-392" value="$680" />
        <Stat label="Variance" value={variance > 0 ? `+${usd(variance)}` : "$0"} color={variance > 0 ? "#FF8A80" : "#6EE7B7"} />
      </div>
      <div style={{ marginTop: 18, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,0.14)", display: "flex" }}>
        <Stat label="Clinical code" value={String(score)} />
        <Stat label="Cross-claim" value="0" />
        <Stat label="DUR" value="0" />
      </div>
      <div
        style={{
          marginTop: 20,
          padding: "12px 18px",
          borderLeft: `4px solid ${aligned ? "#6EE7B7" : "#FF8A80"}`,
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 8,
        }}
      >
        <Mono size={17} color={COLOR.onInverse} weight={600}>
          {submitted
            ? "Submitted at risk 0: fast-track."
            : aligned
              ? "EVIDENCE ALIGNED · VARIANCE $0 · 8 RULES"
              : "EVIDENCE 0/5 · VARIANCE +$1,460 · 8 RULES"}
        </Mono>
      </div>
      <div style={{ marginTop: 14 }}>
        <Mono size={16} color={COLOR.onInverseMuted}>
          Patient token sha256:b03cf3fd...d2aff8
        </Mono>
      </div>
    </Box>
  );
};

const Signals: React.FC<{ frame: number }> = ({ frame }) => {
  const pending = frame >= T.runClick && frame < T.geminiLive;
  const live = frame >= T.geminiLive;
  const callout = fade(frame, T.geminiLive + 10, T.geminiLive + 26);
  const modeLabel = pending ? "Extracting signals" : live ? "gemini-structured" : "deterministic-lexicon";
  return (
    <Sheet x={RIGHT.x} y={SIGNALS.y} w={RIGHT.w} h={SIGNALS.h} style={{ padding: 30 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 19, color: COLOR.inkMuted, whiteSpace: "nowrap" }}>Extracted clinical signals</span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 14px",
            borderRadius: 999,
            border: `1.5px solid ${live ? COLOR.teal : COLOR.hairline}`,
            backgroundColor: live ? COLOR.tealSoft : COLOR.muted,
            fontFamily: FONT.mono,
            fontWeight: 600,
            fontSize: 17,
            color: live ? COLOR.tealDeep : COLOR.inkMuted,
            transform: `scale(${live ? interpolate(frame, [T.geminiLive, T.geminiLive + 6, T.geminiLive + 14], [1, 1.12, 1], { extrapolateRight: "clamp" }) : 1})`,
          }}
        >
          <span style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: live ? COLOR.emerald : COLOR.hairlineStrong, opacity: pending ? 0.4 + 0.6 * Math.abs(Math.sin(frame / 4)) : 1 }} />
          {modeLabel}
        </span>
      </div>
      <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 8 }}>
        {SIGNAL_CHIPS.map((chip) => (
          <span key={chip} style={{ padding: "6px 12px", borderRadius: 8, backgroundColor: chip.endsWith("yes") ? COLOR.tealSoft : COLOR.muted, fontFamily: FONT.sans, fontSize: 16, color: COLOR.ink }}>
            {chip}
          </span>
        ))}
      </div>
      <Box x={0} y={166} w={RIGHT.w} style={{ paddingLeft: 32 }}>
        <Button frame={frame} pressAt={T.runClick} label={pending ? "Running pre-audit..." : "Run pre-audit"} variant="soft" style={{ height: 52, fontSize: 19 }} />
      </Box>
      <div
        style={{
          position: "absolute",
          right: 24,
          top: 172,
          width: 280,
          padding: "10px 14px",
          borderRadius: 12,
          backgroundColor: COLOR.ink,
          color: "#FFFFFF",
          fontFamily: FONT.sans,
          fontSize: 15,
          lineHeight: 1.35,
          opacity: callout,
          transform: `translateY(${(1 - callout) * 8}px)`,
        }}
      >
        Narrative text only, no structured IDs · deterministic score preserved
      </div>
    </Sheet>
  );
};

const Alignment: React.FC<{ frame: number }> = ({ frame }) => {
  const aligned = frame >= T.alignClick + 30;
  const submitted = frame >= T.submitClick + 6;
  return (
    <Sheet x={RIGHT.x} y={ALIGN.y} w={RIGHT.w} h={ALIGN.h} style={{ padding: 30, backgroundColor: aligned ? COLOR.paper : "#F2F8F7" }}>
      <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 21, color: COLOR.ink }}>{aligned ? "Ready to submit" : "Suggested alignment"}</div>
      <div style={{ marginTop: 8, fontFamily: FONT.sans, fontSize: 18, lineHeight: 1.45, color: COLOR.inkMuted }}>
        {aligned
          ? "Aligned to DRG-392 at $680. Findings (0)."
          : "R57.1 not supported by documented clinical indicators; base tier is DRG-392 ($680)."}
      </div>
      <Box x={32} y={112} w={RIGHT.w - 64}>
        {aligned ? (
          <Button frame={frame} pressAt={T.submitClick} label={submitted ? "Submitted" : "Submit to payer"} style={{ width: "100%", height: 56 }} />
        ) : (
          <Button frame={frame} pressAt={T.alignClick} label="Align to DRG-392 ($680)" style={{ width: "100%", height: 56 }} />
        )}
      </Box>
    </Sheet>
  );
};

/** Act 3 (0:42 to 1:18): /coder pre-audit of CLM-2026-0104 with Gemini assist and the DRG alignment. */
export const Act3Coder: React.FC = () => {
  const frame = useCurrentFrame();
  const aligned = fade(frame, T.alignClick + 24, T.alignClick + 36);
  return (
    <AbsoluteFill>
      <CameraStage keys={CAMERA} stageWidth={1920} stageHeight={STAGE_H}>
        <AppShell active="coder" title="Casemix Pre-Audit" role="HC" queueCount={frame >= T.submitClick ? 2 : 3} stageHeight={STAGE_H}>
          <Header />
          <Diagnoses aligned={aligned} />
          <Indicators aligned={aligned} />
          <Note frame={frame} />
          <ResultCard frame={frame} />
          <Signals frame={frame} />
          <Alignment frame={frame} />
        </AppShell>
        <SpotlightMask target={{ x: LEFT.x, y: IND.y, w: LEFT.w, h: IND.h }} from={T.indicators + 20} to={T.note + 6} stageWidth={1920} stageHeight={STAGE_H} />
        <SpotlightMask target={{ x: LEFT.x, y: NOTE.y, w: LEFT.w, h: NOTE.h }} from={T.note + 14} to={T.signals} stageWidth={1920} stageHeight={STAGE_H} />
        <SpotlightMask target={{ x: RIGHT.x, y: SIGNALS.y, w: RIGHT.w, h: SIGNALS.h }} from={T.signals + 14} to={T.align - 4} stageWidth={1920} stageHeight={STAGE_H} dim={0.4} />
        <StampSlam at={T.stamp1} exitAt={T.stamp1Out} label="PAYER REVIEW · 84/100" tone="crimson" x={RIGHT.x + RIGHT.w / 2 - 60} y={RESULT.y + 300} fontSize={44} />
        <StampSlam at={T.stamp2} label="FAST-TRACK · 0/100" tone="emerald" x={RIGHT.x + RIGHT.w / 2 - 60} y={RESULT.y + 300} fontSize={44} />
        <AnimatedCursor
          appearAt={T.signals + 10}
          hideAt={T.submitClick + 60}
          travel={26}
          waypoints={[
            { at: T.signals + 10, x: 1500, y: 980 },
            { at: T.runClick, x: RUN_BTN.x + 100, y: RUN_BTN.y + 26, click: true },
            { at: T.alignClick, x: ALIGN_BTN.x + 252, y: ALIGN_BTN.y + 28, click: true },
            { at: T.submitClick, x: ALIGN_BTN.x + 252, y: ALIGN_BTN.y + 28, click: true },
          ]}
        />
      </CameraStage>
    </AbsoluteFill>
  );
};
