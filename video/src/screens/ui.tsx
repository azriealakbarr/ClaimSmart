import React from "react";
import { Easing, interpolate } from "remotion";
import { COLOR, FONT } from "../theme";

export type Tone = "crit" | "fast" | "warn" | "accent" | "neutral";

const TONE: Record<Tone, { fg: string; bg: string }> = {
  crit: { fg: COLOR.crimson, bg: COLOR.crimsonSoft },
  fast: { fg: COLOR.emerald, bg: COLOR.emeraldSoft },
  warn: { fg: COLOR.amber, bg: COLOR.amberSoft },
  accent: { fg: COLOR.teal, bg: COLOR.tealSoft },
  neutral: { fg: COLOR.inkMuted, bg: COLOR.muted },
};

export function toneColors(tone: Tone): { fg: string; bg: string } {
  return TONE[tone];
}

/** Absolutely positioned box in stage coordinates. */
export const Box: React.FC<{
  x: number;
  y: number;
  w: number;
  h?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ x, y, w, h, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }}>{children}</div>
);

/** White workspace sheet with a hairline border. */
export const Sheet: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ x, y, w, h, style, children }) => (
  <Box
    x={x}
    y={y}
    w={w}
    h={h}
    style={{
      backgroundColor: COLOR.paper,
      border: `1px solid ${COLOR.hairline}`,
      borderRadius: 22,
      padding: 32,
      boxSizing: "border-box",
      boxShadow: "0 14px 34px -26px rgba(15, 20, 24, 0.35)",
      ...style,
    }}
  >
    {children}
  </Box>
);

export const SheetTitle: React.FC<{ title: string; meta?: string; right?: React.ReactNode }> = ({
  title,
  meta,
  right,
}) => (
  <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 20 }}>
    <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 28, color: COLOR.ink, letterSpacing: "-0.02em" }}>
      {title}
    </span>
    {meta ? <span style={{ fontFamily: FONT.mono, fontSize: 18, color: COLOR.inkMuted }}>{meta}</span> : null}
    {right ? <span style={{ marginLeft: "auto" }}>{right}</span> : null}
  </div>
);

/** Mono code chip (`0/5 met`, `R57.1 not met`, `UPCODE-R57.1`). */
export const Tag: React.FC<{ tone: Tone; children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({
  tone,
  children,
  size = 18,
  style,
}) => (
  <span
    style={{
      display: "inline-block",
      padding: "4px 10px",
      borderRadius: 8,
      fontFamily: FONT.mono,
      fontWeight: 600,
      fontSize: size,
      color: TONE[tone].fg,
      backgroundColor: TONE[tone].bg,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </span>
);

/** Tier pill with a ring glyph, never color alone. */
export const TierPill: React.FC<{ tone: Tone; label: string; size?: number }> = ({ tone, label, size = 22 }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      padding: `${size * 0.32}px ${size * 0.75}px`,
      borderRadius: 999,
      backgroundColor: TONE[tone].bg,
      color: TONE[tone].fg,
      fontFamily: FONT.sans,
      fontWeight: 600,
      fontSize: size,
      whiteSpace: "nowrap",
    }}
  >
    <svg width={size * 0.9} height={size * 0.9} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx={10} cy={10} r={8} fill="none" stroke={TONE[tone].fg} strokeWidth={2} />
      {tone === "fast" ? (
        <path d="M6 10.4l2.6 2.6L14 7.6" fill="none" stroke={TONE[tone].fg} strokeWidth={2} strokeLinecap="round" />
      ) : (
        <path d="M10 5.6v5.4M10 13.6v.6" stroke={TONE[tone].fg} strokeWidth={2} strokeLinecap="round" />
      )}
    </svg>
    {label}
  </span>
);

/** Pill button. `pressAt` plays a short press when the cursor clicks it. */
export const Button: React.FC<{
  label: string;
  variant?: "primary" | "secondary" | "soft";
  frame: number;
  pressAt?: number;
  style?: React.CSSProperties;
  icon?: React.ReactNode;
}> = ({ label, variant = "primary", frame, pressAt, style, icon }) => {
  const pressed =
    pressAt === undefined
      ? 1
      : interpolate(frame, [pressAt, pressAt + 3, pressAt + 9], [1, 0.95, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
  const palette =
    variant === "primary"
      ? { bg: COLOR.teal, fg: "#FFFFFF", border: COLOR.teal }
      : variant === "soft"
        ? { bg: COLOR.tealSoft, fg: COLOR.tealDeep, border: COLOR.teal }
        : { bg: COLOR.paper, fg: COLOR.ink, border: COLOR.hairlineStrong };
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        height: 60,
        padding: "0 28px",
        borderRadius: 999,
        backgroundColor: palette.bg,
        color: palette.fg,
        border: `1.5px solid ${palette.border}`,
        fontFamily: FONT.sans,
        fontWeight: 700,
        fontSize: 22,
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        transform: `scale(${pressed})`,
        ...style,
      }}
    >
      {icon}
      {label}
    </div>
  );
};

/** Smooth numeric tween between two values over [from, to] frames. */
export function rollNumber(frame: number, from: number, to: number, start: number, end: number): number {
  return Math.round(
    interpolate(frame, [from, to], [start, end], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    })
  );
}

export function usd(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

/** 0 to 1 fade between two frames. */
export function fade(frame: number, start: number, end: number): number {
  return interpolate(frame, [start, end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; weight?: number }> = ({
  children,
  size = 18,
  color = COLOR.inkMuted,
  weight = 500,
}) => <span style={{ fontFamily: FONT.mono, fontSize: size, color, fontWeight: weight }}>{children}</span>;
