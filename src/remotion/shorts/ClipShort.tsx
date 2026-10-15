// Generic caption-styled vertical short for the long-form → shorts tool:
// full-frame clip (already cut + verticalised by ffmpeg upstream) with the
// shared TES word captions and a BlueGreen hook card over the cold open.
// Deliberately no editorial grammar — no fly-ins, no card overlays — this is
// the v1 "any footage" short.
import React from "react";
import {
  AbsoluteFill,
  interpolate,
  OffthreadVideo,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import "../fonts";
import { CaptionBlock } from "./CaptionBlock";
import type { ClipShortProps } from "./clip-props";

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";

/** Hook card timing: pop in immediately, gone by ~2.2s. */
const HOOK_HOLD_MS = 1800;
const HOOK_EXIT_MS = 400;

const HookCard: React.FC<{ hook: string; tMs: number }> = ({ hook, tMs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (tMs > HOOK_HOLD_MS + HOOK_EXIT_MS) return null;
  const pop = spring({ frame, fps, config: { damping: 13, stiffness: 140, mass: 0.8 }, durationInFrames: 24 });
  const exit = interpolate(tMs, [HOOK_HOLD_MS, HOOK_HOLD_MS + HOOK_EXIT_MS], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top: 240,
        display: "flex",
        justifyContent: "center",
        transform: `scale(${0.8 + 0.2 * pop}) translateY(${exit * -80}px)`,
        opacity: Math.min(1, pop * 1.4) * (1 - exit),
      }}
    >
      <div
        style={{
          padding: "22px 40px",
          borderRadius: 26,
          backgroundImage: `linear-gradient(135deg, ${BLUE}, ${GREEN})`,
          color: "#071018",
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 56,
          lineHeight: 1.12,
          textAlign: "center",
          textTransform: "uppercase",
          boxShadow: "0 18px 44px rgba(0,0,0,0.6)",
        }}
      >
        {hook}
      </div>
    </div>
  );
};

export const ClipShort: React.FC<ClipShortProps> = ({ src, captions, hook, captionY = 1330 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;
  const resolvedSrc = /^https?:\/\//.test(src) ? src : staticFile(src);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo src={resolvedSrc} style={{ width: "100%", height: "100%" }} />
      {hook ? <HookCard hook={hook} tMs={tMs} /> : null}
      <CaptionBlock captions={captions} tMs={tMs} centerY={captionY} />
    </AbsoluteFill>
  );
};
