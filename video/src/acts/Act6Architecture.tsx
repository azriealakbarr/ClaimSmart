import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cueFrame } from "../script";
import { fade, toneColors } from "../screens/ui";
import { COLOR, FONT } from "../theme";

const COL_W = 330;
const COL_X = [165, 585, 1005, 1425] as const;
const MID_Y = 560;

/** Pipeline builds over cue 1, the Gemini card enters on cue 2, the scope line on cue 3. */
const T = {
  input: 30,
  privacy: 86,
  engines: 142,
  gemini: cueFrame("architecture", 1),
  output: cueFrame("architecture", 1, 1.6),
  scope: cueFrame("architecture", 2),
} as const;

const Card: React.FC<{
  x: number;
  y: number;
  h: number;
  at: number;
  kicker: string;
  title: string;
  body?: string;
  dashed?: boolean;
  dark?: boolean;
}> = ({ x, y, h, at, kicker, title, body, dashed, dark }) => {
  const frame = useCurrentFrame();
  const t = fade(frame, at, at + 16);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: COL_W,
        height: h,
        boxSizing: "border-box",
        padding: "18px 22px",
        borderRadius: 18,
        border: dashed ? `2px dashed ${COLOR.hairlineStrong}` : `1.5px solid ${dark ? COLOR.ink : COLOR.hairline}`,
        backgroundColor: dark ? COLOR.ink : dashed ? "transparent" : COLOR.paper,
        color: dark ? COLOR.onInverse : COLOR.ink,
        opacity: t,
        transform: `translateY(${(1 - t) * 18}px)`,
      }}
    >
      <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.12em", color: dark ? COLOR.tealOnDark : COLOR.teal }}>{kicker}</div>
      <div style={{ marginTop: 6, fontFamily: FONT.sans, fontWeight: 700, fontSize: 23, lineHeight: 1.2 }}>{title}</div>
      {body ? <div style={{ marginTop: 6, fontFamily: FONT.sans, fontSize: 17, lineHeight: 1.4, color: dark ? COLOR.onInverseMuted : COLOR.inkMuted }}>{body}</div> : null}
    </div>
  );
};

const Connector: React.FC<{ from: number; at: number }> = ({ from, at }) => {
  const frame = useCurrentFrame();
  const t = fade(frame, at, at + 24);
  const x1 = from + COL_W + 8;
  const x2 = from + COL_W + 82;
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
      <line x1={x1} y1={MID_Y} x2={x1 + (x2 - x1) * t} y2={MID_Y} stroke={COLOR.teal} strokeWidth={3} />
      <path d={`M${x2 - 10} ${MID_Y - 8} L${x2} ${MID_Y} L${x2 - 10} ${MID_Y + 8}`} fill="none" stroke={COLOR.teal} strokeWidth={3} opacity={t >= 1 ? 1 : 0} />
    </svg>
  );
};

const Packet: React.FC<{ start: number }> = ({ start }) => {
  const frame = useCurrentFrame();
  if (frame < start) {
    return null;
  }
  const cycle = 90;
  const p = ((frame - start) % cycle) / cycle;
  const segment = Math.min(2, Math.floor(p * 3));
  const local = p * 3 - segment;
  const x = (COL_X[segment] ?? COL_X[0]) + COL_W + 8 + local * 74;
  const opacity = interpolate(local, [0, 0.15, 0.85, 1], [0, 1, 1, 0]);
  return <div style={{ position: "absolute", left: x - 9, top: MID_Y - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: COLOR.teal, boxShadow: "0 0 0 6px rgba(11, 93, 91, 0.18)", opacity }} />;
};

const TIERS = [
  { tone: "fast", label: "Fast-track", range: "0-19" },
  { tone: "warn", label: "Coder hold", range: "20-59" },
  { tone: "crit", label: "Payer review", range: "60-100" },
] as const;

/** Act 6 (2:20 to 2:38): deterministic pipeline and honest scope. */
export const Act6Architecture: React.FC = () => {
  const frame = useCurrentFrame();
  const title = fade(frame, 6, 24);
  const engineY = MID_Y - 230;
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.alabaster }}>
      <div style={{ position: "absolute", left: 165, top: 120, opacity: title, transform: `translateY(${(1 - title) * 16}px)` }}>
        <div style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.16em", color: COLOR.teal }}>DETERMINISTIC ARCHITECTURE</div>
        <div style={{ marginTop: 12, fontFamily: FONT.serif, fontSize: 84, lineHeight: 1, letterSpacing: "-0.025em", color: COLOR.ink }}>
          Rules score the claim. <span style={{ fontStyle: "italic", color: COLOR.teal }}>People</span> decide.
        </div>
      </div>

      <Card x={COL_X[0]} y={MID_Y - 110} h={220} at={T.input} kicker="INPUT" title="HL7 FHIR R4 Bundle" body="Patient, Encounter, Condition, Observation, Procedure, MedicationRequest, Composition" />
      <Connector from={COL_X[0]} at={T.input + 36} />
      <Card x={COL_X[1]} y={MID_Y - 110} h={220} at={T.privacy} kicker="PRIVACY GATE" title="Salted SHA-256 pseudonym" body="Zod schema check first. Only the token crosses facilities." />
      <Connector from={COL_X[1]} at={T.privacy + 36} />
      <Card x={COL_X[2]} y={engineY} h={100} at={T.engines} kicker="ENGINE 1 · CLINICAL" title="Code evidence matcher" />
      <Card x={COL_X[2]} y={engineY + 116} h={100} at={T.engines + 18} kicker="ENGINE 2 · TEMPORAL" title="Cross-claim overlap" />
      <Card x={COL_X[2]} y={engineY + 232} h={100} at={T.engines + 36} kicker="ENGINE 3 · HIRA-STYLE DUR" title="Prescription screen" />
      <Card x={COL_X[2]} y={engineY + 356} h={106} at={T.gemini} dashed kicker="OPTIONAL · OFF BY DEFAULT" title="Gemini Flash assist" body="Extracts narrative facts only" />
      <Connector from={COL_X[2]} at={T.output - 16} />
      <div style={{ position: "absolute", left: COL_X[3], top: MID_Y - 150, width: COL_W, opacity: fade(frame, T.output, T.output + 16) }}>
        <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.12em", color: COLOR.teal }}>OUTPUT</div>
        <div style={{ marginTop: 6, fontFamily: FONT.sans, fontWeight: 700, fontSize: 23, color: COLOR.ink }}>Explainable risk tier</div>
        {TIERS.map((tier, i) => {
          const colors = toneColors(tier.tone);
          const t = fade(frame, T.output + 14 + i * 10, T.output + 28 + i * 10);
          return (
            <div
              key={tier.label}
              style={{
                marginTop: 14,
                height: 62,
                borderRadius: 14,
                backgroundColor: colors.bg,
                color: colors.fg,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 20px",
                fontFamily: FONT.sans,
                fontWeight: 700,
                fontSize: 21,
                opacity: t,
                transform: `translateX(${(1 - t) * 16}px)`,
              }}
            >
              {tier.label}
              <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 18 }}>{tier.range}</span>
            </div>
          );
        })}
        <div style={{ marginTop: 14, fontFamily: FONT.sans, fontSize: 17, lineHeight: 1.4, color: COLOR.inkMuted, opacity: fade(frame, T.output + 44, T.output + 60) }}>
          Every point traces back to the FHIR resource that set it.
        </div>
      </div>
      <Packet start={T.output + 44} />

      <div
        style={{
          position: "absolute",
          left: 165,
          right: 165,
          top: 846,
          paddingTop: 22,
          borderTop: `1px solid ${COLOR.hairline}`,
          fontFamily: FONT.mono,
          fontSize: 21,
          letterSpacing: "0.04em",
          color: COLOR.inkMuted,
          opacity: fade(frame, T.scope, T.scope + 20),
        }}
      >
        Simulated FHIR Sandbox · Zero real PHI · Next.js 15 · Strict TypeScript · Zod · SQLite
      </div>
    </AbsoluteFill>
  );
};
