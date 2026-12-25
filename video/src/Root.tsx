import React from "react";
import { Composition } from "remotion";
import { ClaimSmartPitch } from "./ClaimSmartPitch";
import { loadFonts } from "./fonts";
import { TOTAL_FRAMES } from "./script";
import { VIDEO } from "./theme";

loadFonts();

export const RemotionRoot: React.FC = () => (
  <Composition
    id="ClaimSmartPitch"
    component={ClaimSmartPitch}
    durationInFrames={TOTAL_FRAMES}
    fps={VIDEO.fps}
    width={VIDEO.width}
    height={VIDEO.height}
  />
);
