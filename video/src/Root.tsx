import React from "react";
import { Composition, getStaticFiles } from "remotion";
import { ClaimSmartPitch, VOICEOVER_FILE, type PitchProps } from "./ClaimSmartPitch";
import { loadFonts } from "./fonts";
import { TOTAL_FRAMES } from "./script";
import { VIDEO } from "./theme";

loadFonts();

const defaultProps: PitchProps = { hasVoiceover: false };

export const RemotionRoot: React.FC = () => (
  <Composition
    id="ClaimSmartPitch"
    component={ClaimSmartPitch}
    durationInFrames={TOTAL_FRAMES}
    fps={VIDEO.fps}
    width={VIDEO.width}
    height={VIDEO.height}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      props: { ...props, hasVoiceover: getStaticFiles().some((file) => file.name === VOICEOVER_FILE) },
    })}
  />
);
