import React from "react";
import { COLOR, FONT } from "../theme";
import { fade } from "./ui";

/** Graph layout in sheet-local coordinates, recreated from the /auditor evidence graph for CLM-2026-0109. */
const NODE_W = 300;
const NODE_H = 92;
const COLS = [0, 380, 760, 1144] as const;

interface GraphNode {
  id: string;
  col: 0 | 1 | 2 | 3;
  y: number;
  kicker: string;
  title: string;
  sub: string;
  conflict?: boolean;
  mono?: boolean;
}

const NODES: readonly GraphNode[] = [
  { id: "token", col: 0, y: 250, kicker: "Patient · salted SHA-256", title: "sha256:f3c6906e...28cd6e", sub: "2 encounters on this token", mono: true },
  { id: "enc1", col: 1, y: 180, kicker: "Encounter · IMP · this claim", title: "Metro General Hospital", sub: "Dec 18 to Dec 21 · CLM-2026-0109", conflict: true },
  { id: "enc2", col: 1, y: 320, kicker: "Paid claim · IMP · CLM-2026-0088", title: "Harbor Regional Clinic", sub: "Dec 19 to Dec 22 · overlap", conflict: true },
  { id: "drg", col: 2, y: 110, kicker: "Claim · billed DRG", title: "DRG-305", sub: "$1,290 billed", mono: true },
  { id: "c1", col: 2, y: 250, kicker: "Condition · principal", title: "I10", sub: "Essential (primary) hypertension", mono: true },
  { id: "c2", col: 2, y: 390, kicker: "Condition · secondary", title: "E78.5", sub: "Hyperlipidemia, unspecified", mono: true },
  { id: "e1", col: 3, y: 60, kicker: "Observation", title: "Systolic Blood Pressure", sub: "148 mmHg" },
  { id: "e2", col: 3, y: 180, kicker: "Observation", title: "Heart Rate", sub: "76 bpm" },
  { id: "e3", col: 3, y: 300, kicker: "MedicationRequest", title: "Atorvastatin 20 mg Tablet", sub: "20 mg x 1/day · 30 days", conflict: true },
  { id: "e4", col: 3, y: 420, kicker: "MedicationRequest", title: "Lisinopril 10 mg Tablet", sub: "10 mg x 1/day · 30 days" },
];

type PathId = "overlap" | "dur";

const EDGES: readonly { from: string; to: string; path?: PathId; conflict?: boolean }[] = [
  { from: "token", to: "enc1", path: "overlap" },
  { from: "token", to: "enc2", path: "overlap" },
  { from: "enc1", to: "drg" },
  { from: "enc1", to: "c1" },
  { from: "enc1", to: "c2" },
  { from: "c1", to: "e1" },
  { from: "c1", to: "e2" },
  { from: "enc1", to: "e3", path: "dur", conflict: true },
  { from: "enc2", to: "e3", path: "dur", conflict: true },
  { from: "c1", to: "e4" },
];

function node(id: string): GraphNode {
  const found = NODES.find((n) => n.id === id);
  if (!found) {
    throw new Error(`Unknown graph node ${id}`);
  }
  return found;
}

function edgePath(fromId: string, toId: string): string {
  const a = node(fromId);
  const b = node(toId);
  const x1 = COLS[a.col] + NODE_W;
  const y1 = a.y + NODE_H / 2;
  const x2 = COLS[b.col];
  const y2 = b.y + NODE_H / 2;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
}

interface EvidenceGraphProps {
  frame: number;
  /** Frame at which edges start drawing. */
  drawAt: number;
  /** Frame windows during which a finding path is lit. */
  overlapAt: number;
  durAt: number;
  width: number;
}

/** Interactive-looking SVG evidence graph: edges draw in, then the overlap and DUR paths light up. */
export const EvidenceGraph: React.FC<EvidenceGraphProps> = ({ frame, drawAt, overlapAt, durAt, width }) => {
  const draw = fade(frame, drawAt, drawAt + 40);
  const lit: PathId | null = frame >= durAt ? "dur" : frame >= overlapAt ? "overlap" : null;
  const litNodes = new Set<string>();
  for (const edge of EDGES) {
    if (lit && edge.path === lit) {
      litNodes.add(edge.from);
      litNodes.add(edge.to);
    }
  }
  const headers = ["PSEUDONYM TOKEN", "FACILITY ENCOUNTERS", "CLAIMED ICD-10 / DRG", "FHIR EVIDENCE"];

  return (
    <div style={{ position: "relative", width, height: 540 }}>
      {headers.map((h, i) => (
        <div key={h} style={{ position: "absolute", left: COLS[i], top: 0, fontFamily: FONT.mono, fontWeight: 600, fontSize: 17, letterSpacing: "0.12em", color: COLOR.inkMuted }}>
          {h}
        </div>
      ))}
      <svg width={width} height={540} style={{ position: "absolute", left: 0, top: 0 }}>
        {EDGES.map((edge) => {
          const onPath = lit !== null && edge.path === lit;
          const dimmed = lit !== null && !onPath;
          const color = onPath ? (edge.conflict ? COLOR.crimson : COLOR.teal) : edge.conflict ? "rgba(180, 35, 24, 0.45)" : COLOR.hairlineStrong;
          return (
            <path
              key={`${edge.from}-${edge.to}`}
              d={edgePath(edge.from, edge.to)}
              fill="none"
              stroke={color}
              strokeWidth={onPath ? 4 : 2}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - draw}
              opacity={dimmed ? 0.3 : 1}
            />
          );
        })}
      </svg>
      {NODES.map((n) => {
        const onPath = litNodes.has(n.id);
        const dimmed = lit !== null && !onPath;
        const accent = n.conflict ? COLOR.crimson : COLOR.teal;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: COLS[n.col],
              top: n.y,
              width: NODE_W,
              height: NODE_H,
              boxSizing: "border-box",
              padding: "10px 16px",
              borderRadius: 14,
              backgroundColor: COLOR.paper,
              border: `${onPath ? 3 : 1.5}px solid ${onPath ? accent : COLOR.hairline}`,
              opacity: dimmed ? 0.4 : fade(frame, drawAt - 10, drawAt + 10),
              boxShadow: onPath ? `0 10px 24px -14px ${accent}` : "none",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: FONT.sans, fontSize: 15, color: COLOR.inkMuted }}>
              <span>{n.kicker}</span>
              {n.conflict ? <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 13, color: COLOR.crimson }}>CONFLICT</span> : null}
            </div>
            <div style={{ marginTop: 2, fontFamily: n.mono ? FONT.mono : FONT.sans, fontWeight: 700, fontSize: 19, color: COLOR.ink, whiteSpace: "nowrap" }}>
              {n.title}
            </div>
            <div style={{ fontFamily: FONT.sans, fontSize: 15, color: COLOR.inkMuted, whiteSpace: "nowrap" }}>{n.sub}</div>
          </div>
        );
      })}
    </div>
  );
};
