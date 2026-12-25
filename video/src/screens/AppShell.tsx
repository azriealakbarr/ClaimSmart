import React from "react";
import { BrandMark } from "../components/BrandMark";
import { COLOR, FONT } from "../theme";

export const SIDEBAR_W = 300;
export const TOPBAR_H = 104;
/** Left edge and width of the workspace content column. */
export const CONTENT_X = SIDEBAR_W + 56;
export const CONTENT_W = 1920 - CONTENT_X - 56;

type Nav = "coder" | "auditor" | "fhir";
export type Role = "HC" | "PA";

const NAV_GROUPS: readonly { group: string; id: Nav; label: string }[] = [
  { group: "Hospital · Tier 1", id: "coder", label: "Casemix Pre-Audit" },
  { group: "Payer · Tier 2", id: "auditor", label: "Adjudication Queue" },
  { group: "Interoperability", id: "fhir", label: "FHIR Inspector" },
];

const ROLE_LABEL: Record<Role, string> = {
  HC: "Hospital Coder",
  PA: "Payer Verifier",
};

interface AppShellProps {
  active: Nav;
  title: string;
  role: Role;
  queueCount: number;
  stageHeight: number;
  children: React.ReactNode;
}

const Pill: React.FC<{ children: React.ReactNode; bg: string; fg: string; border?: string }> = ({
  children,
  bg,
  fg,
  border,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      height: 52,
      padding: "0 20px",
      borderRadius: 999,
      backgroundColor: bg,
      color: fg,
      border: border ? `1.5px solid ${border}` : undefined,
      fontFamily: FONT.sans,
      fontWeight: 500,
      fontSize: 20,
      whiteSpace: "nowrap",
      boxSizing: "border-box",
    }}
  >
    {children}
  </div>
);

/** Workspace chrome recreated from the production AppShell (sidebar, utility bar, role pill). */
export const AppShell: React.FC<AppShellProps> = ({ active, title, role, queueCount, stageHeight, children }) => (
  <div style={{ position: "absolute", inset: 0, height: stageHeight, backgroundColor: "#F7F8F7" }}>
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: SIDEBAR_W,
        height: stageHeight,
        backgroundColor: "#F3F5F3",
        borderRight: `1px solid ${COLOR.hairline}`,
        padding: "34px 24px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginLeft: 8, marginTop: 70 }}>
        <BrandMark size={40} />
        <div>
          <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 24, color: COLOR.ink }}>ClaimSmart</div>
          <div style={{ fontFamily: FONT.sans, fontSize: 16, color: COLOR.inkMuted }}>Pre-payment claim audit</div>
        </div>
      </div>
      {NAV_GROUPS.map((item) => {
        const isActive = item.id === active;
        return (
          <div key={item.id} style={{ marginTop: 34 }}>
            <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 16, color: COLOR.inkMuted, marginLeft: 12 }}>
              {item.group}
            </div>
            <div
              style={{
                marginTop: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                height: 56,
                padding: "0 18px",
                borderRadius: 999,
                backgroundColor: isActive ? COLOR.tealSoft : "transparent",
                color: isActive ? COLOR.tealDeep : COLOR.ink,
                fontFamily: FONT.sans,
                fontWeight: isActive ? 600 : 500,
                fontSize: 21,
              }}
            >
              {item.label}
              {item.id === "auditor" ? (
                <span
                  style={{
                    minWidth: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: COLOR.crimsonSoft,
                    color: COLOR.crimson,
                    fontWeight: 700,
                    fontSize: 16,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {queueCount}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>

    <div
      style={{
        position: "absolute",
        left: SIDEBAR_W,
        top: 0,
        right: 0,
        height: TOPBAR_H,
        borderBottom: `1px solid ${COLOR.hairline}`,
        backgroundColor: "rgba(247, 248, 247, 0.96)",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "0 40px 0 220px",
        boxSizing: "border-box",
      }}
    >
      <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 28, color: COLOR.ink, marginRight: 8 }}>
        {title}
      </span>
      <Pill bg={COLOR.muted} fg={COLOR.inkMuted}>
        Metro General · Snapshot 08:50
      </Pill>
      <span style={{ flex: 1 }} />
      <Pill bg={COLOR.amberSoft} fg={COLOR.amber}>
        Simulated FHIR Sandbox
      </Pill>
      <Pill bg={COLOR.muted} fg={COLOR.ink}>
        <span style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR.emerald }} />
        Live
      </Pill>
      <Pill bg={COLOR.paper} fg={COLOR.ink} border={role === "PA" ? COLOR.teal : COLOR.hairlineStrong}>
        <span
          style={{
            fontFamily: FONT.mono,
            fontWeight: 600,
            fontSize: 16,
            color: COLOR.tealDeep,
            backgroundColor: COLOR.tealSoft,
            borderRadius: 999,
            padding: "4px 9px",
          }}
        >
          {role}
        </span>
        <span style={{ fontWeight: 600 }}>{`· ${ROLE_LABEL[role]}`}</span>
      </Pill>
    </div>

    {children}
  </div>
);
