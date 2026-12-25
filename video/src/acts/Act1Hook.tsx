import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandMark } from "../components/BrandMark";
import { TealGridWipe, WIPE_FRAMES, WIPE_HALF } from "../components/TealGridWipe";
import { cueFrame } from "../script";
import { fade } from "../screens/ui";
import { COLOR, FONT } from "../theme";

/** Each beat holds for its spoken cue; the reveal wipe lands just before cue 4. */
const REVEAL_CUT = cueFrame("hook", 3, -0.4);
const QUOTE_1 = { in: 6, out: cueFrame("hook", 1) };
const QUOTE_2 = { in: cueFrame("hook", 1, 0.13), out: cueFrame("hook", 2) };
const SPLIT = { in: cueFrame("hook", 2, 0.13), out: REVEAL_CUT };

/** Opacity and lift for a beat that fades in at `start` and out at `end`. */
function beat(frame: number, start: number, end: number): { opacity: number; lift: number } {
  const opacity = interpolate(frame, [start, start + 14, end - 12, end], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lift = interpolate(frame, [start, start + 20, end - 12, end], [24, 0, 0, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return { opacity, lift };
}

/** Word-by-word reveal for editorial lines. */
const RevealWords: React.FC<{ text: string; start: number; step?: number; style: React.CSSProperties }> = ({
  text,
  start,
  step = 3,
  style,
}) => {
  const frame = useCurrentFrame();
  return (
    <span style={style}>
      {text.split(" ").map((word, i) => {
        const t = fade(frame, start + i * step, start + i * step + 10);
        return (
          <span
            key={`${word}-${i}`}
            style={{ display: "inline-block", opacity: t, transform: `translateY(${(1 - t) * 14}px)`, marginRight: "0.24em" }}
          >
            {word}
          </span>
        );
      })}
    </span>
  );
};

const Quote: React.FC<{
  window: { in: number; out: number };
  figure: string;
  line: string;
  source: string;
  index: string;
}> = ({ window, figure, line, source, index }) => {
  const frame = useCurrentFrame();
  const { opacity, lift } = beat(frame, window.in, window.out);
  if (opacity <= 0) {
    return null;
  }
  return (
    <AbsoluteFill style={{ padding: "0 180px", justifyContent: "center", opacity, transform: `translateY(${lift}px)` }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.18em", color: COLOR.inkMuted }}>
        {`PUBLISHED CONTEXT · ${index}`}
      </div>
      <div
        style={{
          marginTop: 26,
          fontFamily: FONT.serif,
          fontSize: 230,
          lineHeight: 0.95,
          letterSpacing: "-0.03em",
          color: COLOR.teal,
        }}
      >
        {figure}
      </div>
      <RevealWords
        text={line}
        start={window.in + 12}
        style={{
          display: "block",
          marginTop: 26,
          maxWidth: 1400,
          fontFamily: FONT.serif,
          fontSize: 82,
          lineHeight: 1.04,
          letterSpacing: "-0.02em",
          color: COLOR.ink,
        }}
      />
      <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 18 }}>
        <span style={{ width: 120 * fade(frame, window.in + 30, window.in + 60), height: 2, backgroundColor: COLOR.ink }} />
        <span style={{ fontFamily: FONT.mono, fontSize: 24, color: COLOR.inkMuted }}>{source}</span>
      </div>
    </AbsoluteFill>
  );
};

const STEPS = ["Coded", "Scrubbed", "Submitted", "Paid", "Audited"] as const;

const Split: React.FC = () => {
  const frame = useCurrentFrame();
  const { opacity, lift } = beat(frame, SPLIT.in, SPLIT.out);
  if (opacity <= 0) {
    return null;
  }
  const line = fade(frame, SPLIT.in + 40, SPLIT.in + 100);
  const column = (title: string, verdict: string, body: string, delay: number, tone: string) => {
    const t = fade(frame, SPLIT.in + delay, SPLIT.in + delay + 18);
    return (
      <div style={{ flex: 1, opacity: t, transform: `translateY(${(1 - t) * 20}px)` }}>
        <div style={{ fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.16em", color: tone }}>{verdict}</div>
        <div style={{ marginTop: 18, fontFamily: FONT.serif, fontSize: 104, lineHeight: 1, color: COLOR.ink }}>{title}</div>
        <div style={{ marginTop: 24, fontFamily: FONT.sans, fontSize: 32, lineHeight: 1.45, color: COLOR.inkMuted, maxWidth: 640 }}>
          {body}
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ padding: "150px 160px 0", opacity, transform: `translateY(${lift}px)` }}>
      <div style={{ display: "flex", gap: 120 }}>
        {column("Claim scrubbers", "SYNTAX ONLY", "Check code format and field rules. They never read the vitals, labs or discharge note.", 6, COLOR.amber)}
        <div style={{ width: 1, alignSelf: "stretch", backgroundColor: COLOR.hairline }} />
        {column("Post-payment audits", "TOO LATE", "Sample a few claims after payout. The money has already moved.", 24, COLOR.crimson)}
      </div>
      <svg width={1600} height={180} style={{ position: "absolute", left: 160, top: 690, overflow: "visible" }}>
        <line x1={60} y1={60} x2={60 + 1480 * line} y2={60} stroke={COLOR.ink} strokeWidth={2} />
        {STEPS.map((step, i) => {
          const cx = 60 + i * 370;
          const t = fade(frame, SPLIT.in + 40 + i * 12, SPLIT.in + 52 + i * 12);
          const isScrub = step === "Scrubbed";
          const isAudit = step === "Audited";
          const color = isScrub ? COLOR.amber : isAudit ? COLOR.crimson : COLOR.ink;
          return (
            <g key={step} opacity={t}>
              <circle cx={cx} cy={60} r={isScrub || isAudit ? 14 : 8} fill={isScrub || isAudit ? COLOR.alabaster : color} stroke={color} strokeWidth={3} />
              <text x={cx} y={116} textAnchor="middle" fontFamily={FONT.mono} fontSize={24} fill={color}>
                {step.toUpperCase()}
              </text>
            </g>
          );
        })}
        <rect x={60 + 2.5 * 370} y={20} width={370 * 1.5 + 30} height={80} rx={12} fill={COLOR.crimson} opacity={0.08 * fade(frame, SPLIT.in + 100, SPLIT.in + 120)} />
      </svg>
    </AbsoluteFill>
  );
};

const Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < REVEAL_CUT) {
    return null;
  }
  const local = frame - REVEAL_CUT;
  const mark = spring({ frame: local, fps, config: { damping: 14, stiffness: 120 } });
  const word = fade(local, 10, 26);
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.alabaster, alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 28, transform: `scale(${0.7 + mark * 0.3})`, opacity: Math.min(1, mark * 1.4) }}>
        <BrandMark size={128} />
        <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 88, letterSpacing: "-0.03em", color: COLOR.ink, opacity: word }}>
          ClaimSmart
        </span>
      </div>
      <div style={{ marginTop: 54, textAlign: "center", fontFamily: FONT.serif, fontSize: 92, lineHeight: 1.02, letterSpacing: "-0.025em", color: COLOR.ink }}>
        <RevealWords text="Clinical proof, verified" start={REVEAL_CUT + 22} style={{}} />
        <br />
        <span style={{ fontStyle: "italic", color: COLOR.teal, opacity: fade(frame, REVEAL_CUT + 40, REVEAL_CUT + 52) }}>before </span>
        <RevealWords text="the claim leaves." start={REVEAL_CUT + 46} style={{}} />
      </div>
      <div style={{ marginTop: 40, fontFamily: FONT.mono, fontSize: 22, letterSpacing: "0.16em", color: COLOR.inkMuted, opacity: fade(local, 60, 80) }}>
        PRE-PAYMENT CLAIM AUDIT · HL7 FHIR R4 · HIRA-STYLE DUR
      </div>
    </AbsoluteFill>
  );
};

/** Act 1 (0:00 to 0:22): published context, the pre-payment gap, and the ClaimSmart reveal. */
export const Act1Hook: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: COLOR.alabaster }}>
    <Quote
      window={QUOTE_1}
      index="[1]"
      figure="20 to 40%"
      line="of health resources are estimated to be lost to inefficiency."
      source="WHO, 2010 · The World Health Report"
    />
    <Quote
      window={QUOTE_2}
      index="[2]"
      figure="Up to 1/5"
      line="of health spending could be channelled to better use."
      source="OECD, 2017 · Tackling Wasteful Spending on Health"
    />
    <Split />
    <Reveal />
    <Sequence from={REVEAL_CUT - WIPE_HALF} durationInFrames={WIPE_FRAMES} layout="none">
      <TealGridWipe />
    </Sequence>
  </AbsoluteFill>
);
