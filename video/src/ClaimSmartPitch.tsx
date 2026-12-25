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

/** Committed studio stems in video/public/audio/, each 3:09 long and cut to cue-timings.json. */
const STEMS = [
  { file: "audio/voiceover.mp3", volume: 0.95 },
  { file: "audio/bgm.mp3", volume: 0.68 },
  { file: "audio/sfx.mp3", volume: 1.0 },
] as const;

const SCENES: Record<ActId, React.FC> = {
  hook: Act1Hook,
  folio: Act2Folio,
  coder: Act3Coder,
  auditor: Act4Auditor,
  fhir: Act5Fhir,
  architecture: Act6Architecture,
  closing: Act7Closing,
};

/** ClaimSmart GenHacks 2026 pitch: 7 acts, tile wipes on every cut, act badges, burned-in subtitles and 3 audio stems. */
export const ClaimSmartPitch: React.FC = () => (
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
    {STEMS.map((stem) => (
      <Html5Audio key={stem.file} name={stem.file} src={staticFile(stem.file)} volume={stem.volume} />
    ))}
  </AbsoluteFill>
);
