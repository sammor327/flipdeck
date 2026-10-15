// Five-second seamless loops of the Cube graphics.
//
// These are a different product to the per-graphic MP4s. Those play the reveal
// once and end, so they have to be cut to length. A loop can sit under a talking
// head for as long as the segment runs and repeat without a visible seam, which
// is what you actually want for an insert that stays on screen.
//
// How the seam is avoided: the graphic itself is frozen at its settled frame (the
// same frame the PNG samples), so nothing is mid-animation at the loop point.
// Every moving layer is then driven by a function whose value at frame 0 equals
// its value at frame LOOP_FRAMES: sine waves for the plate drift, and a light
// sweep that starts and ends fully off-frame.
import React from "react";
import { AbsoluteFill, Freeze, Img, staticFile, useCurrentFrame } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { GRADIENT, useLayout } from "../kit/ui";
import { GRAPHIC_COMPONENTS, HERO_IDS } from "./CubeGraphic";
import { CUBE_FPS, frames, graphicById, settledFrame, type GraphicId } from "./timeline";

/** Five seconds at the set's frame rate. */
export const LOOP_SECONDS = 5;
export const LOOP_FRAMES = CUBE_FPS * LOOP_SECONDS;

/** Progress round the loop, in radians, so every layer shares one phase clock. */
function useLoopAngle(): number {
  return (useCurrentFrame() / LOOP_FRAMES) * Math.PI * 2;
}

/**
 * A brand plate drifting on a sine wave instead of kit's linear zoom. The linear
 * version creeps outward forever, which is right for a one-shot scene and wrong
 * for a loop: it would snap back at the seam. Base scale sits just above 1 so the
 * drift never pulls an edge into frame.
 */
const LoopPlate: React.FC<{
  file: string;
  cover?: boolean;
  left?: number;
  top?: number;
  opacity?: number;
  /** Offsets this plate's phase so the layers don't move as one sheet. */
  phase?: number;
  amount?: number;
}> = ({ file, cover = false, left = 0, top = 0, opacity = 1, phase = 0, amount = 1 }) => {
  const a = useLoopAngle() + phase;
  const scale = 1.03 + 0.014 * amount * Math.sin(a);
  const dx = 12 * amount * Math.sin(a);
  const dy = 8 * amount * Math.cos(a);
  const transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity }}>
      <Img
        src={staticFile(`brand/bg/${file}`)}
        style={
          cover
            ? { width: "100%", height: "100%", objectFit: "cover", transform }
            : { position: "absolute", left, top, width: 1920, height: 1080, transform }
        }
      />
    </AbsoluteFill>
  );
};

const LoopBackground: React.FC<{ hero?: boolean }> = ({ hero = false }) => {
  const { landscape } = useLayout();
  return (
    <>
      <LoopPlate file="GenericBG3.png" cover amount={0.6} />
      <LoopPlate
        file="GenericBG1.png"
        left={landscape ? 0 : -620}
        top={landscape ? 0 : -280}
        opacity={landscape ? 0.55 : 0.85}
        phase={Math.PI * 0.66}
      />
      <LoopPlate
        file="GenericBG2.png"
        left={landscape ? 0 : -840}
        top={landscape ? 0 : 860}
        opacity={landscape ? 0.5 : 0.9}
        phase={Math.PI * 1.33}
      />
      <AbsoluteFill style={{ backgroundColor: hero ? "rgba(13,13,13,0.20)" : "rgba(13,13,13,0.68)" }} />
    </>
  );
};

/**
 * A soft diagonal highlight crossing the frame once per loop. It enters and
 * leaves fully off-frame, so frame 0 and frame LOOP_FRAMES both show nothing and
 * the seam has no edge to catch.
 */
const LoopSweep: React.FC = () => {
  const frame = useCurrentFrame();
  const p = frame / LOOP_FRAMES;
  const x = -45 + 190 * p;
  return (
    <AbsoluteFill
      style={{
        background:
          `linear-gradient(100deg, transparent ${x - 20}%, rgba(255,255,255,0.05) ${x - 6}%, ` +
          `rgba(255,255,255,0.07) ${x}%, rgba(255,255,255,0.05) ${x + 6}%, transparent ${x + 20}%)`,
        mixBlendMode: "screen",
      }}
    />
  );
};

/**
 * Bottom rail carrying the brand gradient, with a highlight running along it once
 * per loop. This is the layer that reads as "live" at a glance when the graphic
 * behind it is static.
 */
const LoopRail: React.FC = () => {
  const p = useCurrentFrame() / LOOP_FRAMES;
  const x = -25 + 150 * p;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 6, background: GRADIENT }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `linear-gradient(90deg, transparent ${x - 14}%, rgba(255,255,255,0.85) ${x}%, transparent ${x + 14}%)`,
        }}
      />
    </div>
  );
};

/** Corner wordmark, breathing very slightly so it isn't the one dead element. */
const LoopMark: React.FC = () => {
  const { padX, landscape } = useLayout();
  const a = useLoopAngle();
  return (
    <Img
      src={staticFile("brand/tes-logo.png")}
      style={{
        position: "absolute",
        right: padX,
        bottom: landscape ? 34 : 96,
        width: 168,
        opacity: 0.86 + 0.08 * Math.sin(a),
      }}
    />
  );
};

export interface CubeLoopProps {
  id: GraphicId;
  /** Drop the background for alpha renders meant to sit over footage. */
  transparent?: boolean;
}

export const CubeLoop: React.FC<CubeLoopProps> = ({ id, transparent = false }) => {
  const spec = graphicById(id);
  const Component = GRAPHIC_COMPONENTS[id];
  const hero = HERO_IDS.includes(id);
  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      {transparent ? null : <LoopBackground hero={hero} />}

      {/* Freeze pins the graphic to the frame the still export samples, so every
          element is landed and nothing animates across the seam. */}
      <Freeze frame={settledFrame(spec)}>
        <Component duration={frames(spec)} />
      </Freeze>

      {transparent ? null : <LoopSweep />}
      {hero ? null : <LoopMark />}
      <LoopRail />
    </AbsoluteFill>
  );
};
