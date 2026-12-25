import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandMark } from "../components/BrandMark";
import { LIVE_URL, QrCard } from "../components/QrCard";
import { cueFrame } from "../script";
import { fade } from "../screens/ui";
import { COLOR, FONT } from "../theme";

/** Act 7 (2:38 to 2:50): deep teal closing band with the live URL, repository and scannable QR code. */
export const Act7Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mark = spring({ frame: frame - 6, fps, config: { damping: 16, stiffness: 120 } });
  const head = fade(frame, 16, 36);
  const links = fade(frame, 40, 60);
  const wordmark = spring({ frame: frame - 24, fps, config: { damping: 200 }, durationInFrames: 60 });

  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.teal, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: -40,
          display: "flex",
          justifyContent: "center",
          fontFamily: FONT.sans,
          fontWeight: 700,
          fontSize: 250,
          lineHeight: 1,
          letterSpacing: "-0.01em",
          color: "rgba(255, 255, 255, 0.12)",
          transform: `translateY(${interpolate(wordmark, [0, 1], [120, 0])}px)`,
          whiteSpace: "nowrap",
        }}
      >
        CLAIMSMART
      </div>

      <div style={{ position: "absolute", left: 160, top: 170 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, opacity: Math.min(1, mark * 1.3), transform: `scale(${0.85 + mark * 0.15})`, transformOrigin: "left center" }}>
          <BrandMark size={92} color="#FFFFFF" />
          <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 64, letterSpacing: "-0.025em", color: "#FFFFFF" }}>ClaimSmart</span>
        </div>
        <div style={{ marginTop: 44, maxWidth: 1180, fontFamily: FONT.serif, fontSize: 104, lineHeight: 1, letterSpacing: "-0.025em", color: "#FFFFFF", opacity: head, transform: `translateY(${(1 - head) * 18}px)` }}>
          Check the evidence <span style={{ fontStyle: "italic", color: "#BDEDEA" }}>before</span> the money moves.
        </div>
        <div style={{ marginTop: 44, opacity: links, display: "grid", gridTemplateColumns: "auto", rowGap: 14 }}>
          <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 32, color: "#FFFFFF" }}>{LIVE_URL}</span>
          <span style={{ fontFamily: FONT.mono, fontSize: 26, color: "#CFE9E7" }}>github.com/azriealakbarr/ClaimSmart</span>
          <span style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 24, color: "#CFE9E7" }}>GenHacks 2026 · Healthcare & Environmental Track</span>
        </div>
      </div>
      <QrCard at={cueFrame("closing", 1, -0.4)} />
    </AbsoluteFill>
  );
};
