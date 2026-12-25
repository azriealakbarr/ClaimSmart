import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { AnimatedCursor } from "../components/AnimatedCursor";
import { CameraStage, type CameraKey } from "../components/CameraStage";
import { SpotlightMask } from "../components/SpotlightMask";
import { AppShell, CONTENT_X } from "../screens/AppShell";
import { cueFrame } from "../script";
import { Box, Button, Mono, Sheet, Tag, TierPill, fade } from "../screens/ui";
import { COLOR, FONT } from "../theme";

const STAGE_H = 1420;
const LEFT = { x: CONTENT_X, y: 136, w: 900, h: 1070 };
const RIGHT = { x: 1296, y: 136, w: 568, h: 860 };
const RESULT_TOP = 744;

const NATIONAL_ID = "SIM-ID-30948120";
const SALT = "claimsmart-fhir-r4-genhacks-2026-salt";
/** sha256("claimsmart-fhir-r4-genhacks-2026-salt:SIM-ID-30948120"), verified against src/lib/privacy/pseudonymize.ts. */
const HASH_HEX = "b03cf3fdacaa8d7a5ba481e0d953f0d94361859348d2347b4dde4c2fafd2aff8";
const TOKEN = `sha256:${HASH_HEX.slice(0, 8)}...${HASH_HEX.slice(-6)}`;

/** Issues returned by validateBundleText() for the inspector's malformed sample. */
const MALFORMED_ISSUES = [
  "claim.claimedTariffUsd: Number must be greater than or equal to 0",
  "patient: Required",
  "encounter: Required",
  "conditions: Array must contain at least 1 element(s)",
  "observations: Required",
  "procedures: Required",
  "medicationRequests: Required",
  "composition: Required",
];

const VALID_JSON = [
  "{",
  '  "resourceType": "Bundle",',
  '  "type": "collection",',
  '  "claim": {',
  '    "claimId": "CLM-2026-0104",',
  '    "drgCode": "DRG-391-MCC",',
  '    "claimedTariffUsd": 2140,',
  '    "baseDrgCode": "DRG-392",',
  '    "baseTariffUsd": 680,',
  '    "provenance": "simulated"',
  "  },",
  '  "patient": {',
  '    "resourceType": "Patient",',
  '    "id": "pat-0104",',
  `    "nationalIdRaw": "${NATIONAL_ID}",`,
];

const MALFORMED_JSON = [
  "{",
  '  "resourceType": "Bundle",',
  '  "type": "collection",',
  '  "claim": {',
  '    "claimId": "CLM-BROKEN-99",',
  '    "drgCode": "DRG-391",',
  '    "drgTitle": "Malformed Test Claim",',
  '    "claimedTariffUsd": -100,',
  '    "baseDrgCode": "DRG-392",',
  '    "baseTariffUsd": 680,',
  '    "provenance": "custom_sandbox"',
  "  },",
  '  "conditions": []',
  "}",
];

const VALIDATE_CLICK = cueFrame("fhir", 0, 1.0);
const MALFORMED_CLICK = cueFrame("fhir", 1, 0.4);
const TYPE_START = cueFrame("fhir", 2);
const TOKEN_IN = cueFrame("fhir", 3);

/** Validation on cues 1 and 2, typing and hashing on cue 3, token and "never indexed" on cue 4. */
const T = {
  validateClick: VALIDATE_CLICK,
  zoomResult: VALIDATE_CLICK + 20,
  back: MALFORMED_CLICK - 36,
  malformedClick: MALFORMED_CLICK,
  zoomIssues: MALFORMED_CLICK + 20,
  privacy: TYPE_START - 30,
  typeStart: TYPE_START,
  typeEnd: TYPE_START + 36,
  hashStart: TYPE_START + 52,
  hashEnd: TOKEN_IN - 12,
  token: TOKEN_IN,
  neverIndexed: cueFrame("fhir", 3, 1.0),
  settle: cueFrame("fhir", 3, 4.5),
} as const;

const CAMERA: readonly CameraKey[] = [
  { at: 0, x: 960, y: 540, scale: 1 },
  { at: T.validateClick - 14, x: 880, y: 620, scale: 1.06 },
  { at: T.zoomResult, x: 806, y: LEFT.y + RESULT_TOP + 260, scale: 1.34 },
  { at: T.back, x: 806, y: 520, scale: 1.12 },
  { at: T.zoomIssues, x: 806, y: LEFT.y + RESULT_TOP + 260, scale: 1.3 },
  { at: T.privacy, x: 1580, y: 560, scale: 1.3 },
  { at: T.settle, x: 1240, y: 600, scale: 1.02, duration: 50 },
];

const TABS = ["0104", "0109", "0115", "Malformed sample"] as const;
const VALIDATE_BTN = { x: LEFT.x + 32 + 130, y: LEFT.y + 660 + 30 };
const MALFORMED_TAB = { x: LEFT.x + 32 + 8 + 3 * 104 + 100, y: LEFT.y + 90 + 28 };

/** Hex characters scramble left to right and lock into the real digest. */
function scrambledHex(frame: number): string {
  const progress = interpolate(frame, [T.hashStart, T.hashEnd], [0, HASH_HEX.length], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return HASH_HEX.split("")
    .map((ch, i) => (i < progress ? ch : "0123456789abcdef"[Math.floor(random(`hex-${i}-${frame}`) * 16)]))
    .join("");
}

const Validation: React.FC<{ frame: number }> = ({ frame }) => {
  const malformed = frame >= T.malformedClick + 4;
  const validated = frame >= T.validateClick + 6;
  const run = malformed ? 2 : validated ? 1 : 0;
  const json = malformed ? MALFORMED_JSON : VALID_JSON;
  const result = fade(frame, malformed ? T.malformedClick + 6 : T.validateClick + 6, malformed ? T.malformedClick + 16 : T.validateClick + 16);
  return (
    <Sheet x={LEFT.x} y={LEFT.y} w={LEFT.w} h={LEFT.h}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
        <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 30, color: COLOR.ink }}>Bundle validation</span>
        <Mono size={18}>HL7 FHIR R4 · Zod</Mono>
      </div>
      <Box x={32} y={90} w={LEFT.w - 64}>
        <div style={{ display: "inline-flex", gap: 4, padding: 6, borderRadius: 14, backgroundColor: "#F1F4F3" }}>
          {TABS.map((tab) => {
            const active = malformed ? tab === "Malformed sample" : tab === "0104";
            return (
              <span
                key={tab}
                style={{
                  minWidth: 100,
                  height: 44,
                  padding: "0 16px",
                  boxSizing: "border-box",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 10,
                  backgroundColor: active ? COLOR.paper : "transparent",
                  border: active ? `1.5px solid ${COLOR.hairlineStrong}` : "1.5px solid transparent",
                  fontFamily: tab === "Malformed sample" ? FONT.sans : FONT.mono,
                  fontWeight: 600,
                  fontSize: 19,
                  color: tab === "Malformed sample" ? COLOR.crimson : COLOR.ink,
                }}
              >
                {tab}
              </span>
            );
          })}
        </div>
      </Box>
      <Box x={32} y={170} w={LEFT.w - 64}>
        <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 20, color: COLOR.ink }}>Bundle JSON</div>
        <div
          style={{
            marginTop: 10,
            height: 420,
            overflow: "hidden",
            borderRadius: 14,
            border: `1.5px solid ${COLOR.hairlineStrong}`,
            padding: "14px 20px",
            boxSizing: "border-box",
            fontFamily: FONT.mono,
            fontSize: 18,
            lineHeight: 1.45,
            color: COLOR.ink,
            whiteSpace: "pre",
          }}
        >
          {json.map((line, i) => (
            <div key={`${run}-${i}`} style={{ color: line.includes("-100") ? COLOR.crimson : COLOR.ink }}>
              {line}
            </div>
          ))}
        </div>
      </Box>
      <Box x={32} y={660} w={LEFT.w - 64} style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Button frame={frame} pressAt={T.validateClick} label="Validate and audit" style={{ height: 60, width: 260 }} />
        {run > 0 ? <Mono size={18}>{`Run #${run} · Validated 08:5${run}:12`}</Mono> : null}
      </Box>
      <Box
        x={32}
        y={RESULT_TOP}
        w={LEFT.w - 64}
        h={300}
        style={{ borderRadius: 14, border: `1.5px solid ${malformed ? COLOR.crimson : COLOR.hairlineStrong}`, backgroundColor: malformed ? "#FFF5F6" : "#F7FAF9", padding: "18px 24px", boxSizing: "border-box", opacity: result }}
      >
        {malformed ? (
          <>
            <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 22, color: COLOR.crimson }}>Schema rejected · 8 issues</div>
            <div style={{ marginTop: 10 }}>
              {MALFORMED_ISSUES.map((issue, i) => (
                <div key={issue} style={{ fontFamily: FONT.mono, fontSize: 17, lineHeight: 1.55, color: COLOR.ink, opacity: fade(frame, T.malformedClick + 8 + i * 3, T.malformedClick + 14 + i * 3) }}>
                  <span style={{ color: COLOR.crimson }}>{issue.split(":")[0]}</span>:{issue.slice(issue.indexOf(":") + 1)}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 22, color: COLOR.emerald }}>Schema valid · 8 rules evaluated</span>
              <TierPill tone="crit" label="Payer review · 84/100" size={18} />
            </div>
            <div style={{ marginTop: 16 }}>
              <Mono size={15}>2 Condition · 5 Observation · 1 Procedure · 1 MedicationRequest · 1 Composition</Mono>
            </div>
            <div style={{ marginTop: 10 }}>
              <Mono size={17}>{`Rules claimsmart-rules-1.0.0 · 1 finding · ${TOKEN}`}</Mono>
            </div>
            <div style={{ marginTop: 22, paddingTop: 16, borderTop: `1px solid ${COLOR.hairline}`, fontFamily: FONT.sans, fontWeight: 700, fontSize: 19, color: COLOR.ink }}>Audit findings</div>
            <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 14 }}>
              <Tag tone="crit">UPCODE-R57.1</Tag>
              <span style={{ flex: 1, fontFamily: FONT.sans, fontSize: 18, color: COLOR.ink }}>Unsubstantiated High-Severity Upgrade: R57.1 (Hypovolemic shock)</span>
              <span style={{ fontFamily: FONT.mono, fontWeight: 600, fontSize: 20, color: COLOR.crimson }}>+84</span>
            </div>
          </>
        )}
      </Box>
    </Sheet>
  );
};

const Field: React.FC<{ label: string; value: string; caret?: boolean; highlight?: number }> = ({ label, value, caret, highlight = 0 }) => (
  <div style={{ marginTop: 22 }}>
    <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: 19, color: COLOR.ink }}>{label}</div>
    <div
      style={{
        marginTop: 8,
        height: 58,
        borderRadius: 12,
        border: `1.5px solid ${highlight > 0.5 ? COLOR.teal : COLOR.hairlineStrong}`,
        backgroundColor: `rgba(225, 241, 240, ${highlight})`,
        display: "flex",
        alignItems: "center",
        padding: "0 18px",
        fontFamily: FONT.mono,
        fontSize: 19,
        color: COLOR.ink,
      }}
    >
      {value}
      {caret ? <span style={{ width: 2, height: 24, marginLeft: 2, backgroundColor: COLOR.teal }} /> : null}
    </div>
  </div>
);

const Pseudonymization: React.FC<{ frame: number }> = ({ frame }) => {
  const typed = Math.round(interpolate(frame, [T.typeStart, T.typeEnd], [0, NATIONAL_ID.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const idValue = frame < T.typeStart ? "SIM-ID-77201944" : NATIONAL_ID.slice(0, typed);
  const typing = frame >= T.typeStart && frame < T.typeEnd + 10;
  const feed = fade(frame, T.hashStart - 14, T.hashStart);
  const tokenT = fade(frame, T.token, T.token + 12);
  const never = fade(frame, T.neverIndexed, T.neverIndexed + 14);
  const hex = frame < T.hashStart ? "" : scrambledHex(frame);
  return (
    <Sheet x={RIGHT.x} y={RIGHT.y} w={RIGHT.w} h={RIGHT.h}>
      <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: 28, color: COLOR.ink }}>Patient pseudonymization</div>
      <div style={{ marginTop: 8 }}>
        <Mono size={16}>SHA-256 (FIPS 180-4) · salt:ID to token · raw ID never indexed</Mono>
      </div>
      <Field label="National ID (synthetic)" value={idValue} caret={typing} highlight={feed} />
      <Field label="Network salt" value={SALT} highlight={feed} />
      <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 10, opacity: feed }}>
        <Mono size={15} color={COLOR.tealDeep} weight={600}>
          {`sha256("${SALT.slice(0, 18)}...:${NATIONAL_ID}")`}
        </Mono>
      </div>
      <div style={{ marginTop: 16, borderRadius: 14, backgroundColor: "#F1F4F3", padding: "18px 22px", minHeight: 270, boxSizing: "border-box" }}>
        <div style={{ fontFamily: FONT.sans, fontSize: 19, color: COLOR.inkMuted }}>Audit token</div>
        <div style={{ marginTop: 6, height: 34, fontFamily: FONT.mono, fontWeight: 600, fontSize: 26, color: COLOR.teal, opacity: tokenT }}>{TOKEN}</div>
        <div style={{ marginTop: 16, fontFamily: FONT.sans, fontSize: 19, color: COLOR.inkMuted }}>Cross-claim key (SHA-256)</div>
        <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 18, lineHeight: 1.5, color: COLOR.ink, wordBreak: "break-all", minHeight: 54 }}>{hex}</div>
        <div style={{ marginTop: 14, opacity: never }}>
          <TierPill tone="fast" label="Raw national ID never indexed" size={17} />
        </div>
      </div>
    </Sheet>
  );
};

/** Act 5 (1:55 to 2:20): /fhir-inspector schema gate, malformed sample, and the SHA-256 privacy gate. */
export const Act5Fhir: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <CameraStage keys={CAMERA} stageWidth={1920} stageHeight={STAGE_H}>
        <AppShell active="fhir" title="FHIR Inspector" role="PA" queueCount={1} stageHeight={STAGE_H}>
          <Validation frame={frame} />
          <Pseudonymization frame={frame} />
        </AppShell>
        <SpotlightMask target={{ x: LEFT.x + 32, y: LEFT.y + RESULT_TOP, w: LEFT.w - 64, h: 300, r: 14 }} from={T.zoomIssues + 10} to={T.privacy} stageWidth={1920} stageHeight={STAGE_H} dim={0.4} />
        <AnimatedCursor
          appearAt={T.validateClick - 30}
          hideAt={T.privacy}
          travel={30}
          waypoints={[
            { at: T.validateClick - 30, x: 900, y: 900 },
            { at: T.validateClick, x: VALIDATE_BTN.x, y: VALIDATE_BTN.y, click: true },
            { at: T.malformedClick, x: MALFORMED_TAB.x, y: MALFORMED_TAB.y, click: true },
          ]}
        />
      </CameraStage>
    </AbsoluteFill>
  );
};
