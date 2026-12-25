import React, { useMemo } from "react";
import { create } from "qrcode";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLOR, FONT } from "../theme";

export const LIVE_URL = "https://claimsmart-drab.vercel.app/";

const QUIET_ZONE = 4;

/** One SVG path of every dark module, so the code stays crisp at any scale. */
function qrPath(text: string): { path: string; size: number } {
  const { modules } = create(text, { errorCorrectionLevel: "M" });
  const commands: string[] = [];
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      if (modules.data[row * modules.size + col]) {
        commands.push(`M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`);
      }
    }
  }
  return { path: commands.join(""), size: modules.size + QUIET_ZONE * 2 };
}

interface QrCardProps {
  at: number;
  url?: string;
}

/** Bottom-right scannable QR card for the live sandbox. */
export const QrCard: React.FC<QrCardProps> = ({ at, url = LIVE_URL }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const qr = useMemo(() => qrPath(url), [url]);
  const enter = spring({ frame: frame - at, fps, config: { damping: 200 } });
  const opacity = interpolate(frame, [at, at + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        right: 72,
        bottom: 72,
        width: 340,
        padding: 22,
        borderRadius: 22,
        backgroundColor: COLOR.paper,
        boxShadow: "0 30px 60px -28px rgba(0, 0, 0, 0.55)",
        opacity,
        transform: `translateY(${(1 - enter) * 40}px)`,
      }}
    >
      <svg
        viewBox={`0 0 ${qr.size} ${qr.size}`}
        width={296}
        height={296}
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR code for ${url}`}
        style={{ display: "block" }}
      >
        <rect width={qr.size} height={qr.size} fill="#FFFFFF" />
        <path d={qr.path} fill={COLOR.ink} />
      </svg>
      <div
        style={{
          marginTop: 14,
          fontFamily: FONT.sans,
          fontWeight: 700,
          fontSize: 22,
          color: COLOR.ink,
          letterSpacing: "-0.01em",
        }}
      >
        Scan, try live
      </div>
      <div style={{ marginTop: 4, fontFamily: FONT.mono, fontSize: 17, color: COLOR.teal }}>
        claimsmart-drab.vercel.app
      </div>
    </div>
  );
};
