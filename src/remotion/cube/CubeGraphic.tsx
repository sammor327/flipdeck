// Composition roots for the Cube set.
//
// `CubeGraphic` renders one graphic on its own — the unit you drop over the
// talking head, and the unit a still export samples. `CubeReel` stitches the
// set end to end with a running head and progress rail.
//
// `transparent` drops the background so the same components render to an alpha
// codec for overlay work; see scripts/cube/render.ts.
import React from "react";
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { GRADIENT, PlateBg, useLayout } from "../kit/ui";
import {
  CompositionGraphic,
  DeckBuildGraphic,
  DomainIdentityGraphic,
  DraftFlowGraphic,
  PackRecipeGraphic,
  PodSizesGraphic,
  SingletonGraphic,
  TitleGraphic,
} from "./graphics-build";
import {
  ChangeLogGraphic,
  ChangeNoteGraphic,
  CtaGraphic,
  ExcessGraphic,
  LegendGridGraphic,
  ThemeGridGraphic,
  ThemeOverlapGraphic,
} from "./graphics-design";
import { GuideBody, GuideCalm, GuideChaos, GuideFury, GuideMind, GuideOrder } from "./graphics-guide";
import { buildReel, frames, graphicById, reelFrames, type GraphicId } from "./timeline";

export const GRAPHIC_COMPONENTS: Record<GraphicId, React.FC<{ duration: number }>> = {
  title: TitleGraphic,
  composition: CompositionGraphic,
  singleton: SingletonGraphic,
  "pack-recipe": PackRecipeGraphic,
  "draft-flow": DraftFlowGraphic,
  "deck-build": DeckBuildGraphic,
  "domain-identity": DomainIdentityGraphic,
  "pod-sizes": PodSizesGraphic,
  "theme-grid": ThemeGridGraphic,
  "theme-overlap": ThemeOverlapGraphic,
  excess: ExcessGraphic,
  "legend-grid": LegendGridGraphic,
  "change-log": ChangeLogGraphic,
  "change-note": ChangeNoteGraphic,
  "guide-fury": GuideFury,
  "guide-calm": GuideCalm,
  "guide-mind": GuideMind,
  "guide-body": GuideBody,
  "guide-chaos": GuideChaos,
  "guide-order": GuideOrder,
  cta: CtaGraphic,
};

/**
 * Brand plates, arranged as in the 2v2 set: GenericBG2 carries its arrow cluster
 * on the left, GenericBG1 on the right, so the pair frames the frame and leaves
 * the middle comparatively clear. The plates are drawn 1920×1080 and must not be
 * stretched, so landscape sits them at 0,0 and portrait crops in with offsets.
 */
const Background: React.FC<{ hero?: boolean }> = ({ hero = false }) => {
  const { landscape } = useLayout();
  return (
    <>
      <PlateBg file="GenericBG3.png" cover />
      <PlateBg file="GenericBG1.png" left={landscape ? 0 : -620} top={landscape ? 0 : -280} opacity={landscape ? 0.55 : 0.85} />
      <PlateBg file="GenericBG2.png" left={landscape ? 0 : -840} top={landscape ? 0 : 860} opacity={landscape ? 0.5 : 0.9} />
      {/* Scrim rather than a lower plate opacity: darkening keeps the arrow
          edges crisp, where fading mixes them into the grain and muddies both.
          The matrix and dot grid are dense, so they sit on a heavier scrim than
          the 2v2 set uses. */}
      <AbsoluteFill style={{ backgroundColor: hero ? "rgba(13,13,13,0.20)" : "rgba(13,13,13,0.68)" }} />
    </>
  );
};

/** The statement cards, which carry the plates at full strength and show the
 *  logo full size instead of the corner wordmark. Shared with CubeLoop. */
export const HERO_IDS: GraphicId[] = ["title", "cta"];
const HERO = HERO_IDS;

/** Corner wordmark. The heroes already show the logo full size. */
const TesMark: React.FC = () => {
  const { padX, landscape } = useLayout();
  return (
    <Img
      src={staticFile("brand/tes-logo.png")}
      style={{ position: "absolute", right: padX, bottom: landscape ? 34 : 96, width: 168, opacity: 0.9 }}
    />
  );
};

export interface CubeGraphicProps {
  id: GraphicId;
  /** Drop the background for alpha renders meant to sit over footage. */
  transparent?: boolean;
}

export const CubeGraphic: React.FC<CubeGraphicProps> = ({ id, transparent = false }) => {
  const spec = graphicById(id);
  const Component = GRAPHIC_COMPONENTS[id];
  return (
    <AbsoluteFill style={{ backgroundColor: transparent ? undefined : PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      {transparent ? null : <Background hero={HERO.includes(id)} />}
      <Component duration={frames(spec)} />
      {HERO.includes(id) ? null : <TesMark />}
    </AbsoluteFill>
  );
};

// ── The stitched reel ───────────────────────────────────────────────────────

/** Wordmark parked in the top margin from the second graphic onward. */
const RunningHead: React.FC<{ from: number }> = ({ from }) => {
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
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 4, color: INK }}>RIFTBOUND CUBE</div>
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

export const CubeReel: React.FC = () => {
  const reel = buildReel();
  const total = reelFrames();
  return (
    <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      {reel.map((segment) => {
        const Component = GRAPHIC_COMPONENTS[segment.id];
        return (
          <Sequence key={segment.id} from={segment.from} durationInFrames={segment.duration}>
            <Background hero={HERO.includes(segment.id)} />
            <Component duration={segment.duration} />
            {HERO.includes(segment.id) ? null : <TesMark />}
          </Sequence>
        );
      })}
      <RunningHead from={reel[0].duration} />
      <Progress total={total} />
    </AbsoluteFill>
  );
};
