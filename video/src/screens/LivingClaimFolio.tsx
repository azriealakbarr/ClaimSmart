import React from "react";
import { BrandMark } from "../components/BrandMark";
import { COLOR, FONT } from "../theme";
import { TierPill, usd } from "./ui";

export interface FolioValues {
  score: number;
  tariff: number;
  drg: string;
  /** 0 to 1 cross-fade between the submitted and corrected copy. */
  swap: number;
}

const ROWS: readonly [string, string][] = [
  ["Blood pressure", "118/76 mmHg"],
  ["Heart rate", "84 bpm"],
  ["Lactate", "1.1 mmol/L"],
  ["Discharge note", "\"no signs of shock\""],
];

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.1em", color: COLOR.inkMuted, whiteSpace: "nowrap" }}>{children}</div>
);

/** Paper claim sheet for CLM-2026-0104, recreated from the landing Living Claim Folio. */
export const LivingClaimFolio: React.FC<{ values: FolioValues; width?: number }> = ({ values, width = 660 }) => {
  const { score, tariff, drg, swap } = values;
  const tierTone = score >= 60 ? "crit" : score >= 20 ? "warn" : "fast";
  const tierLabel = score >= 60 ? "Payer review · 60-100" : score >= 20 ? "Coder hold · 20-59" : "Fast-track · 0-19";
  const stampInk = swap > 0.5 ? COLOR.emerald : COLOR.inkMuted;

  return (
    <div style={{ position: "relative", width }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: "translate(18px, 16px) rotate(2deg)",
          backgroundColor: "#FBFAF7",
          border: `1px solid ${COLOR.hairline}`,
          borderRadius: 20,
        }}
      />
      <div
        style={{
          position: "relative",
          backgroundColor: COLOR.paper,
          border: `1px solid ${COLOR.hairline}`,
          borderRadius: 20,
          padding: "34px 40px 30px 46px",
          boxShadow: "0 30px 70px -30px rgba(15, 23, 42, 0.3)",
          backgroundImage: "radial-gradient(rgba(15, 20, 24, 0.05) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      >
        <div style={{ position: "absolute", left: 24, top: 0, bottom: 0, width: 2, backgroundColor: "rgba(180, 35, 24, 0.35)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              border: `2px solid ${COLOR.teal}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BrandMark size={34} />
          </div>
          <div>
            <div style={{ fontFamily: FONT.serif, fontSize: 36, color: COLOR.ink, lineHeight: 1 }}>ClaimSmart</div>
            <div style={{ marginTop: 6 }}>
              <Label>FHIR R4 CROSS-CHECK</Label>
            </div>
          </div>
          <span
            style={{
              marginLeft: "auto",
              padding: "6px 14px",
              borderRadius: 999,
              backgroundColor: COLOR.amberSoft,
              color: COLOR.amber,
              fontFamily: FONT.sans,
              fontWeight: 600,
              fontSize: 16,
            }}
          >
            Simulated FHIR Sandbox
          </span>
        </div>
        <div style={{ height: 1, backgroundColor: COLOR.hairline, margin: "24px 0 20px" }} />
        <Label>INPATIENT CLAIM · METRO GENERAL HOSPITAL</Label>
        <div style={{ marginTop: 10, fontFamily: FONT.mono, fontWeight: 600, fontSize: 32, color: COLOR.ink }}>CLM-2026-0104</div>
        <div style={{ marginTop: 6, fontFamily: FONT.serif, fontSize: 34, lineHeight: 1.08, color: COLOR.ink }}>
          Esophagitis, Gastroenteritis & Misc Digestive Disorders w/ MCC
        </div>
        <div style={{ marginTop: 10, display: "flex", alignItems: "baseline", gap: 12, opacity: 1 - swap * 0.65 }}>
          <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 20, color: COLOR.crimson, textDecoration: swap > 0.5 ? "line-through" : "none" }}>
            R57.1
          </span>
          <span style={{ fontFamily: FONT.sans, fontSize: 21, color: COLOR.ink }}>Hypovolemic shock</span>
          <span style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.1em", color: COLOR.inkMuted }}>SECONDARY DX</span>
        </div>

        <div
          style={{
            marginTop: 20,
            display: "grid",
            gridTemplateColumns: "1.3fr 1fr 1fr",
            borderTop: `1px solid ${COLOR.hairline}`,
            borderBottom: `1px solid ${COLOR.hairline}`,
          }}
        >
          {[
            ["BILLED DRG", <span key="d" style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 24, whiteSpace: "nowrap" }}>{drg}</span>],
            ["CLAIMED TARIFF", <span key="t" style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 38 }}>{usd(tariff)}</span>],
            [
              "RISK INDEX",
              <span key="s" style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 50, fontVariantNumeric: "tabular-nums" }}>
                {score}
                <span style={{ fontSize: 20, fontWeight: 500, color: COLOR.inkMuted }}> /100</span>
              </span>,
            ],
          ].map(([label, value], i) => (
            <div
              key={String(label)}
              style={{ padding: "16px 14px", borderLeft: i === 0 ? "none" : `1px solid ${COLOR.hairline}`, color: COLOR.ink }}
            >
              <Label>{label}</Label>
              <div style={{ marginTop: 10 }}>{value}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18 }}>
          <TierPill tone={tierTone} label={tierLabel} size={20} />
        </div>
        <div style={{ marginTop: 14 }}>
          {ROWS.map(([label, value]) => (
            <div
              key={label}
              style={{
                display: "flex",
                padding: "9px 0",
                borderBottom: `1px dashed ${COLOR.hairline}`,
                fontSize: 19,
              }}
            >
              <span style={{ width: 210, fontFamily: FONT.sans, color: COLOR.inkMuted }}>{label}</span>
              <span style={{ fontFamily: FONT.mono, fontWeight: 600, color: COLOR.ink }}>{value}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 22, display: "flex", justifyContent: "flex-end" }}>
          <span
            style={{
              padding: "8px 18px",
              border: `3px solid ${stampInk}`,
              borderRadius: 8,
              fontFamily: FONT.mono,
              fontWeight: 600,
              fontSize: 20,
              letterSpacing: "0.14em",
              color: stampInk,
              transform: "rotate(-2deg)",
            }}
          >
            {swap > 0.5 ? "CORRECTED BEFORE SUBMIT" : "UNAUDITED CLAIM"}
          </span>
        </div>
        <div style={{ marginTop: 16, fontFamily: FONT.sans, fontSize: 19, color: COLOR.ink }}>
          {swap > 0.5
            ? "Aligned to DRG-392 at $680 before it left the hospital."
            : "Ready to submit at $2,140. No evidence check has run yet."}
        </div>
      </div>
    </div>
  );
};
