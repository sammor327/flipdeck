// Composition roots for the 2v2 set.
//
// `TwosGraphic` renders one graphic on its own — that is the unit you drop over
// the talking head, and the unit a still export samples. `TwosReel` stitches
// every graphic end to end with a running head and progress rail, so the set
// can be watched (or published) as one piece.
//
// `transparent` drops the background so the same components render to an alpha
// codec for overlay work; see scripts/twos/render.ts.
import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { GRADIENT, PlateBg, useLayout } from "../kit/ui";
import {
  AdcSupportGraphic,
  DoubleDownGraphic,
  PairingsGraphic,
  SupportMenuGraphic,
  TipsGraphic,
  WeBallGraphic,
  YiYasuoGraphic,
} from "./graphics-strategy";
import {
  CheatSheetGraphic,
  ControlNotSharedGraphic,
  FirstTurnGraphic,
  FriendlyVsYourGraphic,
  OpenInfoGraphic,
  PlayTo11Graphic,
  ScoringDqGraphic,
  SetupGraphic,
  TeammatePriorityGraphic,
  ThreeBattlefieldsGraphic,
  TitleGraphic,
  TurnOrderGraphic,
  WhatYouNeedGraphic,
  WinningPointGraphic,
} from "./graphics-rules";
import { TWOS, type TwosProps } from "./props";
import { buildReel, frames, graphicById, reelFrames, TWOS_FPS, type GraphicId } from "./timeline";

export const GRAPHIC_COMPONENTS: Record<GraphicId, React.FC<{ data: TwosProps; duration: number }>> = {
  title: TitleGraphic,
  "cheat-sheet": CheatSheetGraphic,
  "what-you-need": WhatYouNeedGraphic,
  "three-battlefields": ThreeBattlefieldsGraphic,
  "play-to-11": PlayTo11Graphic,
  setup: SetupGraphic,
  "turn-order": TurnOrderGraphic,
  "first-turn": FirstTurnGraphic,
  "open-info": OpenInfoGraphic,
  "teammate-priority": TeammatePriorityGraphic,
  "scoring-dq": ScoringDqGraphic,
  "friendly-vs-your": FriendlyVsYourGraphic,
  "control-not-shared": ControlNotSharedGraphic,
  "winning-point": WinningPointGraphic,
  "adc-support": AdcSupportGraphic,
  "yi-yasuo": YiYasuoGraphic,
  "support-menu": SupportMenuGraphic,
  pairings: PairingsGraphic,
  "double-down": DoubleDownGraphic,
  "we-ball": WeBallGraphic,
  tips: TipsGraphic,
};

/**
 * Brand plates. Both arrow plates run on every graphic: GenericBG2 carries its
 * arrow cluster on the left, GenericBG1 on the right, so the pair frames the
 * frame and leaves the middle comparatively clear — the corner-arrow framing the
 * TES stream overlays use. The plates are drawn 1920×1080 and must not be
 * stretched, so landscape sits them at 0,0 (the whole composition, unstretched)
 * and portrait crops in with offsets.
 *
 * `hero` is the title/outro treatment: same plates, turned up. Elsewhere they
 * sit low enough for near-opaque panels to hold their text over them.
 */
const Background: React.FC<{ hero?: boolean }> = ({ hero = false }) => {
  const { landscape } = useLayout();
  return (
    <>
      <PlateBg file="GenericBG3.png" cover />
      <PlateBg file="GenericBG1.png" left={landscape ? 0 : -620} top={landscape ? 0 : -280} opacity={landscape ? 0.55 : 0.85} />
      <PlateBg file="GenericBG2.png" left={landscape ? 0 : -840} top={landscape ? 0 : 860} opacity={landscape ? 0.5 : 0.9} />
      {/* Scrim rather than a lower plate opacity: darkening keeps the arrow
          edges crisp, where fading mixes them into the grain and muddies both. */}
      <AbsoluteFill style={{ backgroundColor: hero ? "rgba(13,13,13,0.20)" : "rgba(13,13,13,0.60)" }} />
    </>
  );
};

/** The statement cards, which carry the plates at full strength. */
const HERO: GraphicId[] = ["title", "we-ball"];

/** Corner wordmark. The heroes already show the logo full size. */
const TesMark: React.FC = () => {
  const { padX, landscape } = useLayout();
  return (
    <Img
      src={staticFile("brand/tes-logo.png")}
      style={{
        position: "absolute",
        right: padX,
        bottom: landscape ? 34 : 96,
        width: 168,
        opacity: 0.9,
      }}
    />
  );
};

export interface TwosGraphicProps {
  id: GraphicId;
  data?: TwosProps;
  /** Drop the background for alpha renders meant to sit over footage. */
  transparent?: boolean;
}

export const TwosGraphic: React.FC<TwosGraphicProps> = ({ id, data = TWOS, transparent = false }) => {
  const spec = graphicById(id);
  const Component = GRAPHIC_COMPONENTS[id];
  return (
    <AbsoluteFill
      style={{
        backgroundColor: transparent ? undefined : PAGE,
        fontFamily: VIDEO_FONT,
        color: INK,
      }}
    >
      {transparent ? null : <Background hero={HERO.includes(id)} />}
      <Component data={data} duration={frames(spec)} />
      {HERO.includes(id) ? null : <TesMark />}
    </AbsoluteFill>
  );
};

// ── The stitched reel ───────────────────────────────────────────────────────

/** Wordmark parked in the top margin from the second graphic onward. */
const RunningHead: React.FC<{ data: TwosProps; from: number }> = ({ data, from }) => {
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

/** Hairline progress rail along the bottom edge. */
const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 8, backgroundColor: "rgba(255,255,255,0.08)" }}>
      <div style={{ width: `${Math.min(1, frame / total) * 100}%`, height: "100%", background: GRADIENT }} />
    </div>
  );
};

/**
 * Music bed. The track is far longer than the cut, so it plays from the top and
 * fades over the last 2s rather than looping.
 */
const MusicBed: React.FC<{ src: string; total: number }> = ({ src, total }) => (
  <Audio
    src={staticFile(src)}
    volume={(f) =>
      interpolate(f, [0, TWOS_FPS, total - TWOS_FPS * 2, total - 1], [0, 0.55, 0.55, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    }
  />
);

export const TwosReel: React.FC<{ data?: TwosProps }> = ({ data = TWOS }) => {
  const reel = buildReel();
  const total = reelFrames();
  return (
    <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      {/* Each segment mounts its own Background, grain included. */}
      {data.musicSrc ? <MusicBed src={data.musicSrc} total={total} /> : null}

      {reel.map((segment) => {
        const Component = GRAPHIC_COMPONENTS[segment.id];
        return (
          <Sequence key={segment.id} from={segment.from} durationInFrames={segment.duration}>
            <Background hero={HERO.includes(segment.id)} />
            <Component data={data} duration={segment.duration} />
            {HERO.includes(segment.id) ? null : <TesMark />}
          </Sequence>
        );
      })}

      <RunningHead data={data} from={reel[0].duration} />
      <Progress total={total} />
    </AbsoluteFill>
  );
};
