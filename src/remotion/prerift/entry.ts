// A Remotion entry with only the Pre-Rift rebuild in it, so a render of it doesn't load every other
// composition's fonts and assets the way src/remotion/index.ts does (see ./fonts.ts for why that matters).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { PR_H, PR_W, PreRiftGuide } from "./PreRiftGuide";

const PreRiftRoot: React.FC = () =>
  React.createElement(Composition, {
    id: "PreRiftGuide",
    component: PreRiftGuide,
    durationInFrames: 83242,
    fps: 60,
    width: PR_W,
    height: PR_H,
  });

registerRoot(PreRiftRoot);
