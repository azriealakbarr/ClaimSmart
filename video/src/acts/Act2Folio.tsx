import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AnimatedCursor } from "../components/AnimatedCursor";
import { BrandMark } from "../components/BrandMark";
import { CameraStage, type CameraKey } from "../components/CameraStage";
import { SpotlightMask } from "../components/SpotlightMask";
import { LivingClaimFolio } from "../screens/LivingClaimFolio";
import { cueFrame } from "../script";
import { Box, Button, fade, rollNumber, toneColors } from "../screens/ui";
import { COLOR, FONT } from "../theme";

/** Specimen opens on cue 2, the fix click lands on cue 3 + 0.4 s, the $1,460 callout on cue 4. */
const SPECIMEN_IN = cueFrame("folio", 1, -1);
const FIX_CLICK = cueFrame("folio", 2, 0.4);
const ROLL_END = FIX_CLICK + 72;
const CALLOUT_IN = cueFrame("folio", 3);
const CURSOR_IN = FIX_CLICK - 110;

const BUTTON = { x: 160, y: 760, w: 330, h: 64 };

const CAMERA: readonly CameraKey[] = [
  { at: 0, x: 960, y: 540, scale: 1 },
  { at: FIX_CLICK - 60, x: 1040, y: 560, scale: 1.04 },
  { at: FIX_CLICK + 4, x: 1450, y: 560, scale: 1.22, duration: 50 },
  { at: CALLOUT_IN, x: 960, y: 540, scale: 1, duration: 50 },
];

/** Floating capsule navbar, the scrolled state of the landing header. */
const Nav: React.FC = () => (
  <Box
    x={460}
    y={26}
    w={1000}
    h={76}
    style={{
      borderRadius: 999,
      border: `1px solid ${COLOR.hairline}`,
      backgroundColor: "rgba(255, 255, 255, 0.86)",
      boxShadow: "0 12px 30px -20px rgba(15, 20, 24, 0.35)",
      display: "flex",
      alignItems: "center",
      padding: "0 12px 0 26px",
      boxSizing: "border-box",
    }}
  >
    <BrandMark size={34} />
    <span style={{ marginLeft: 12, fontFamily: FONT.sans, fontWeight: 700, fontSize: 24, color: COLOR.ink }}>ClaimSmart</span>
    <div style={{ flex: 1, display: "flex", justifyContent: "center", gap: 34, fontFamily: FONT.sans, fontSize: 20, color: COLOR.inkMuted }}>
      {["Overview", "Specimen", "Context", "Compare"].map((link) => (
        <span key={link}>{link}</span>
      ))}
    </div>
    <span style={{ padding: "13px 24px", borderRadius: 999, backgroundColor: COLOR.teal, color: "#FFFFFF", fontFamily: FONT.sans, fontWeight: 600, fontSize: 19 }}>
      Launch Sandbox
    </span>
  </Box>
);

const Hero: React.FC<{ opacity: number }> = ({ opacity }) => (
  <Box x={160} y={200} w={900} style={{ opacity }}>
    <div style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.16em", color: COLOR.inkMuted }}>
      PRE-PAYMENT CLAIM AUDIT · HL7 FHIR R4 · HIRA-STYLE DUR
    </div>
    <div style={{ marginTop: 30, fontFamily: FONT.serif, fontSize: 136, lineHeight: 0.98, letterSpacing: "-0.03em", color: COLOR.ink }}>
      Clinical proof,
      <br />
      verified <span style={{ fontStyle: "italic", color: COLOR.teal }}>before</span>
      <br />
      the claim leaves.
    </div>
    <div style={{ marginTop: 36, maxWidth: 780, fontFamily: FONT.sans, fontSize: 27, lineHeight: 1.5, color: COLOR.inkMuted }}>
      ClaimSmart reads the vitals, labs, procedures and discharge notes already inside the FHIR bundle and checks them against every billed code.
    </div>
  </Box>
);

const LANES = [
  { tone: "fast", label: "Fast-track", range: "0-19" },
  { tone: "warn", label: "Coder hold", range: "20-59" },
  { tone: "crit", label: "Payer review", range: "60-100" },
] as const;

const Specimen: React.FC<{ frame: number; opacity: number; score: number }> = ({ frame, opacity, score }) => {
  const markerLane = score >= 60 ? 2 : score >= 20 ? 1 : 0;
  const markerY = interpolate(score, [0, 84], [0, 2], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const calloutT = fade(frame, CALLOUT_IN, CALLOUT_IN + 18);
  return (
    <Box x={160} y={180} w={900} style={{ opacity }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.16em", color: COLOR.teal }}>AUDIT SPECIMEN · CLM-2026-0104</div>
      <div style={{ marginTop: 18, fontFamily: FONT.serif, fontSize: 92, lineHeight: 1, letterSpacing: "-0.025em", color: COLOR.ink }}>
        Deterministic Routing Flow
      </div>
      <div style={{ marginTop: 28, display: "flex", gap: 12 }}>
        {["01 Privacy", "02 Evidence", "03 Overlap + DUR", "04 Routing"].map((step, i) => (
          <span
            key={step}
            style={{
              padding: "10px 18px",
              borderRadius: 999,
              border: `1.5px solid ${i === 3 ? COLOR.teal : COLOR.hairline}`,
              backgroundColor: i === 3 ? COLOR.teal : "transparent",
              color: i === 3 ? "#FFFFFF" : COLOR.inkMuted,
              fontFamily: FONT.mono,
              fontSize: 18,
            }}
          >
            {step}
          </span>
        ))}
      </div>
      <div style={{ position: "relative", marginTop: 40, height: 260, opacity: 1 - calloutT }}>
        {LANES.map((lane, i) => {
          const colors = toneColors(lane.tone);
          const active = i === markerLane;
          return (
            <div
              key={lane.label}
              style={{
                position: "absolute",
                left: 0,
                top: (2 - i) * 86,
                width: 860,
                height: 70,
                borderRadius: 14,
                border: `1.5px solid ${active ? colors.fg : COLOR.hairline}`,
                backgroundColor: active ? colors.bg : "rgba(255, 255, 255, 0.5)",
                display: "flex",
                alignItems: "center",
                padding: "0 26px",
                boxSizing: "border-box",
                fontFamily: FONT.sans,
                fontSize: 24,
                fontWeight: 600,
                color: active ? colors.fg : COLOR.inkMuted,
              }}
            >
              {lane.label}
              <span style={{ marginLeft: 14, fontFamily: FONT.mono, fontSize: 19, fontWeight: 500 }}>{lane.range}</span>
            </div>
          );
        })}
        <div
          style={{
            position: "absolute",
            right: 66,
            top: (2 - markerY) * 86 + 13,
            width: 96,
            height: 44,
            borderRadius: 22,
            backgroundColor: COLOR.ink,
            color: "#FFFFFF",
            fontFamily: FONT.mono,
            fontWeight: 600,
            fontSize: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {score}
        </div>
      </div>
      <div style={{ position: "absolute", top: 300, left: 0, opacity: calloutT, transform: `translateY(${(1 - calloutT) * 20}px)` }}>
        <div style={{ fontFamily: FONT.serif, fontSize: 200, lineHeight: 0.9, color: COLOR.teal, letterSpacing: "-0.03em" }}>$1,460</div>
        <div style={{ marginTop: 18, fontFamily: FONT.sans, fontSize: 32, lineHeight: 1.4, color: COLOR.ink, maxWidth: 820 }}>
          of unsupported billing caught before submission. The claim leaves as DRG-392 at $680.
        </div>
      </div>
    </Box>
  );
};

/** Act 2 (0:22 to 0:42): Living Claim Folio hero and the Simulate FHIR Fix toggle. */
export const Act2Folio: React.FC = () => {
  const frame = useCurrentFrame();
  const specimen = fade(frame, SPECIMEN_IN, SPECIMEN_IN + 30);
  const score = rollNumber(frame, FIX_CLICK + 2, ROLL_END, 84, 0);
  const tariff = rollNumber(frame, FIX_CLICK + 2, ROLL_END, 2140, 680);
  const swap = fade(frame, FIX_CLICK + 30, FIX_CLICK + 44);
  const fixed = frame >= FIX_CLICK;
  const bandColor = specimen > 0 ? COLOR.mist : COLOR.alabaster;

  return (
    <AbsoluteFill>
      <CameraStage keys={CAMERA} stageWidth={1920} stageHeight={1080} background={COLOR.alabaster}>
        <AbsoluteFill style={{ backgroundColor: bandColor, opacity: specimen }} />
        <Nav />
        <Hero opacity={1 - specimen} />
        <Specimen frame={frame} opacity={specimen} score={score} />
        <Box x={BUTTON.x} y={BUTTON.y} w={BUTTON.w} style={{ opacity: specimen * (1 - fade(frame, CALLOUT_IN, CALLOUT_IN + 12)) }}>
          <Button
            frame={frame}
            pressAt={FIX_CLICK}
            label={fixed ? "Reset to submitted claim" : "Simulate FHIR Fix"}
            variant={fixed ? "secondary" : "primary"}
            style={{ height: BUTTON.h }}
          />
        </Box>
        <Box x={1170} y={136} w={660} style={{ transform: "scale(0.86)", transformOrigin: "0 0" }}>
          <LivingClaimFolio values={{ score, tariff, drg: swap > 0.5 ? "DRG-392" : "DRG-391-MCC", swap }} />
        </Box>
        <SpotlightMask
          target={{ x: BUTTON.x, y: BUTTON.y, w: 300, h: BUTTON.h, r: 32 }}
          from={FIX_CLICK - 84}
          to={FIX_CLICK + 14}
          stageWidth={1920}
          stageHeight={1080}
          dim={0.32}
        />
        <AnimatedCursor
          appearAt={CURSOR_IN}
          hideAt={FIX_CLICK + 40}
          waypoints={[
            { at: CURSOR_IN, x: 760, y: 980 },
            { at: FIX_CLICK - 30, x: BUTTON.x + 150, y: BUTTON.y + 34 },
            { at: FIX_CLICK, x: BUTTON.x + 150, y: BUTTON.y + 34, click: true },
          ]}
          travel={50}
        />
      </CameraStage>
    </AbsoluteFill>
  );
};
