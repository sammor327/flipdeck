// A Remotion entry with only the Pre-Rift Shorts in it (same reason as ./entry.ts: no other composition's
// fonts or assets load into the render). Duration comes from the props build_shorts.py writes.
import React from "react";
import { Composition, registerRoot } from "remotion";
import { PRS_H, PRS_W, PreRiftShort, type PRShortProps } from "./PreRiftShort";

const SAMPLE: PRShortProps = {
  camSrc: "prerift-shorts/prerift-01-one-two-punch-cam.mp4",
  durationSec: 5,
  captions: [],
  kicker: "RADIANCE PRE-RIFT",
  topic: "COMMONS TO LOOK OUT FOR",
  hook: "BEST COMMON IN RADIANCE?",
  thumbCard: "RAD-121",
  stage: [{ atMs: 0, cards: ["RAD-121"] }],
  layout: "corner",
};

const PreRiftShortsRoot: React.FC = () =>
  React.createElement(Composition, {
    id: "PreRiftShort",
    component: PreRiftShort as React.FC<Record<string, unknown>>,
    durationInFrames: 300,
    fps: 60,
    width: PRS_W,
    height: PRS_H,
    defaultProps: SAMPLE as unknown as Record<string, unknown>,
    calculateMetadata: ({ props }: { props: Record<string, unknown> }) => ({
      durationInFrames: Math.max(1, Math.round(Number(props.durationSec) * 60)),
    }),
  });

registerRoot(PreRiftShortsRoot);
