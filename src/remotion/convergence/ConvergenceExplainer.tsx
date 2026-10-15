// Convergence #2 tournament-format explainer — a ~72s vertical infographic
// walking the viewer from the 256-player field through the group Swiss, the
// cut, the Top 16 bracket, the prize structure and event-day logistics.
// TES-branded chrome (BlueGreen gradient, Akzidenz-Grotesk Next, brand plates);
// all event facts live in props.ts.
import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { CONVERGENCE_2, type ConvergenceProps } from "./props";
import {
  AdvanceScene,
  BracketScene,
  FieldScene,
  LogisticsScene,
  PrizeScene,
  StackingScene,
  SwissScene,
  TitleScene,
} from "./scenes";
import { buildScenes, CONV_FPS, type SceneId } from "./timeline";
import { GRADIENT, PlateBg, useLayout } from "./ui";

const SCENE_COMPONENTS: Record<
  SceneId,
  React.FC<{ data: ConvergenceProps; duration: number }>
> = {
  title: TitleScene,
  field: FieldScene,
  swiss: SwissScene,
  advance: AdvanceScene,
  bracket: BracketScene,
  prizes: PrizeScene,
  stacking: StackingScene,
  logistics: LogisticsScene,
};

/** Event wordmark parked in the top margin from the second scene onward. */
const RunningHead: React.FC<{ data: ConvergenceProps; from: number }> = ({ data, from }) => {
  const frame = useCurrentFrame();
  const { padX, landscape } = useLayout();
  const opacity = Math.min(1, Math.max(0, (frame - from) / 14));
  return (
    <div
      style={{
        position: "absolute",
        top: landscape ? 44 : 64,
        left: padX,
        opacity,
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <div style={{ width: 6, height: 34, borderRadius: 999, background: GRADIENT }} />
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 4, color: INK }}>{data.eventName}</div>
    </div>
  );
};

/**
 * Music bed. The track is far longer than the cut, so it simply plays from the
 * top and fades over the last 2s rather than looping; a short fade-in keeps the
 * first downbeat from clipping in.
 */
const MusicBed: React.FC<{ src: string; total: number }> = ({ src, total }) => {
  const fps = CONV_FPS;
  return (
    <Audio
      src={staticFile(src)}
      volume={(f) =>
        interpolate(f, [0, fps, total - fps * 2, total - 1], [0, 0.55, 0.55, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
};

/** Hairline progress rail along the bottom edge. */
const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 8, backgroundColor: "rgba(255,255,255,0.08)" }}>
      <div style={{ width: `${Math.min(1, frame / total) * 100}%`, height: "100%", background: GRADIENT }} />
    </div>
  );
};

export const ConvergenceExplainer: React.FC<{ data?: ConvergenceProps }> = ({ data = CONVERGENCE_2 }) => {
  const scenes = buildScenes();
  const { landscape } = useLayout();
  const total = scenes.reduce((sum, s) => sum + s.duration, 0);
  const afterTitle = scenes[0].duration;

  return (
    <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      <PlateBg file="GenericBG3.png" cover />
      {data.musicSrc ? <MusicBed src={data.musicSrc} total={total} /> : null}
      {/* Arrow plates bookend the piece the same way the daily-movers video
          uses them — native scale, no stretch. The offsets differ per aspect
          because the plates are drawn 1920×1080: portrait crops into them,
          landscape shows them nearly whole. */}
      <Sequence durationInFrames={scenes[0].duration}>
        {/* Lifted into the top-right corner so the arrow clears the wordmark. */}
        <PlateBg
          file="GenericBG1.png"
          left={landscape ? 240 : -620}
          top={landscape ? -300 : -280}
          opacity={landscape ? 0.55 : 0.85}
        />
      </Sequence>
      {/* Portrait only: the outro scene fills the landscape frame corner to
          corner, and this plate's arrow lands squarely behind the copy. */}
      {landscape ? null : (
        <Sequence from={scenes[scenes.length - 1].from}>
          <PlateBg file="GenericBG2.png" left={-840} top={860} opacity={0.9} />
        </Sequence>
      )}

      {scenes.map((scene) => {
        const Component = SCENE_COMPONENTS[scene.id];
        return (
          <Sequence key={scene.id} from={scene.from} durationInFrames={scene.duration}>
            <Component data={data} duration={scene.duration} />
          </Sequence>
        );
      })}

      <RunningHead data={data} from={afterTitle} />
      <Progress total={total} />
    </AbsoluteFill>
  );
};
