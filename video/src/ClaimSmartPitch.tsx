import React from "react";
import { AbsoluteFill, Html5Audio, Sequence, staticFile } from "remotion";
import { Act1Hook } from "./acts/Act1Hook";
import { Act2Folio } from "./acts/Act2Folio";
import { Act3Coder } from "./acts/Act3Coder";
import { Act4Auditor } from "./acts/Act4Auditor";
import { Act5Fhir } from "./acts/Act5Fhir";
import { Act6Architecture } from "./acts/Act6Architecture";
import { Act7Closing } from "./acts/Act7Closing";
import { ActBadge } from "./components/ActBadge";
import { SubtitleBar } from "./components/SubtitleBar";
import { TealGridWipe, WIPE_FRAMES, WIPE_HALF } from "./components/TealGridWipe";
import { ACTS, GLOBAL_CUES, actStart, type ActId } from "./script";
import { COLOR } from "./theme";

export const VOICEOVER_FILE = "voiceover.mp3";

export type PitchProps = {
  /** Set by calculateMetadata when video/public/voiceover.mp3 exists. */
  hasVoiceover: boolean;
};

const SCENES: Record<ActId, React.FC> = {
  hook: Act1Hook,
  folio: Act2Folio,
  coder: Act3Coder,
  auditor: Act4Auditor,
  fhir: Act5Fhir,
  architecture: Act6Architecture,
  closing: Act7Closing,
};

/** ClaimSmart GenHacks 2026 pitch: 7 acts, tile wipes on every cut, act badges and burned-in subtitles. */
export const ClaimSmartPitch: React.FC<PitchProps> = ({ hasVoiceover }) => (
  <AbsoluteFill style={{ backgroundColor: COLOR.alabaster }}>
    {ACTS.map((act) => {
      const Scene = SCENES[act.id];
      return (
        <Sequence key={act.id} name={act.id} from={actStart(act.id)} durationInFrames={act.durationInFrames}>
          <Scene />
          <ActBadge label={act.badge} variant={act.id === "closing" ? "teal" : "paper"} />
        </Sequence>
      );
    })}
    {ACTS.slice(1).map((act) => (
      <Sequence key={`wipe-${act.id}`} name={`wipe into ${act.id}`} from={actStart(act.id) - WIPE_HALF} durationInFrames={WIPE_FRAMES}>
        <TealGridWipe />
      </Sequence>
    ))}
    <SubtitleBar cues={GLOBAL_CUES} />
    {hasVoiceover ? <Html5Audio src={staticFile(VOICEOVER_FILE)} /> : null}
  </AbsoluteFill>
);
