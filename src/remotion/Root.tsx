import React from "react";
import { Composition } from "remotion";
import { END_FPS, END_H, END_SECONDS, END_W, VOD_END_SAMPLE, VodEndCard } from "./vodend/VodEndCard";
import { PR_H, PR_W, PreRiftGuide } from "./prerift/PreRiftGuide";
import { MOCK_H as PRERIFT_MOCK_H, MOCK_W as PRERIFT_MOCK_W, PreRiftMock, type PreRiftMockProps } from "./prerift/PreRiftMock";
import { MoversVideo } from "./MoversVideo";
import { SAMPLE_PROPS } from "./props";
import { DURATION_FRAMES, FPS, VIDEO_H, VIDEO_W } from "./timeline";
import { CardShort } from "./shorts/CardShort";
import { SAMPLE_SHORT_PROPS, SHORT_FPS, SHORT_H, SHORT_W } from "./shorts/props";
import { PodcastShort } from "./shorts/PodcastShort";
import { SAMPLE_PODCAST_PROPS } from "./shorts/podcast-props";
import { MatchShort } from "./shorts/MatchShort";
import { SAMPLE_MATCH_PROPS } from "./shorts/match-props";
import { GuideShort } from "./shorts/GuideShort";
import { SAMPLE_GUIDE_PROPS } from "./shorts/guide-props";
import { ClipShort } from "./shorts/ClipShort";
import { SAMPLE_CLIP_PROPS } from "./shorts/clip-props";
import { ConvergenceExplainer } from "./convergence/ConvergenceExplainer";
import { CONVERGENCE_2 } from "./convergence/props";
import { CONV_FPS, CONV_H, CONV_W, totalFrames } from "./convergence/timeline";
import { DualQueueExplainer } from "./dualqueue/DualQueueExplainer";
import { DUAL_QUEUE } from "./dualqueue/props";
import {
  DQ_FPS,
  DQ_H,
  DQ_W,
  totalFrames as dualQueueFrames,
} from "./dualqueue/timeline";
import { TwosGraphic, TwosReel, type TwosGraphicProps } from "./twos/TwosGraphic";
import {
  frames,
  graphicById,
  GRAPHICS,
  reelFrames,
  TWOS_FPS,
  TWOS_H,
  TWOS_PORTRAIT_H,
  TWOS_PORTRAIT_W,
  TWOS_W,
} from "./twos/timeline";
import { PFGraphic, type PFGraphicProps } from "./pfuture/PFGraphic";
import {
  frames as pfFrames,
  graphicById as pfGraphicById,
  GRAPHICS as PF_GRAPHICS,
  PF_FPS,
  PF_H,
  PF_PORTRAIT_H,
  PF_PORTRAIT_W,
  PF_W,
} from "./pfuture/timeline";
import {
  LegendBackdrop,
  PLATE_H as BACKDROP_H,
  PLATE_W as BACKDROP_W,
  type LegendBackdropProps,
} from "./legends/LegendBackdrop";
import { LEGENDS } from "./legends/legends.generated";
import { PlayerCard, CARD_H as PLAYER_H, CARD_W as PLAYER_W, type PlayerCardProps } from "./players/PlayerCard";
import { PROFILES as PLAYER_PROFILES } from "./players/players.generated";
import { CARD_TALL_H as LEGEND_TALL_H, LegendCard, type LegendCardProps } from "./players/LegendCard";
import { DECK_H as LEGEND_DECK_H, DECK_W as LEGEND_DECK_W, LegendDeckSlide, type LegendDeckProps } from "./players/LegendDeck";
import { LegendDeckTall, TALL_H as LEGEND_DECK_TALL_H, type LegendDeckTallProps } from "./players/LegendDeckTall";
import { LEGEND_CARDS } from "./players/legends.generated";
import { EVO_FPS, EVO_H, EVO_W, evolutionFrames, LegendEvolution, type LegendEvolutionProps } from "./players/LegendEvolution";
import { CarouselSlide, type CarouselSlideProps } from "./wpnews/carousel/Carousel";
import { IG_H, IG_W, SLIDES as IG_SLIDES } from "./wpnews/carousel/slides";
import { WPNewsGraphic, type WPNewsGraphicProps } from "./wpnews/WPNewsGraphic";
import {
  frames as wpnFrames,
  graphicById as wpnGraphicById,
  GRAPHICS as WPN_GRAPHICS,
  WPN_FPS,
  WPN_H,
  WPN_PORTRAIT_H,
  WPN_PORTRAIT_W,
  WPN_W,
} from "./wpnews/timeline";
import { CubeGraphic, CubeReel, type CubeGraphicProps } from "./cube/CubeGraphic";
import { CubeLoop, LOOP_FRAMES, type CubeLoopProps } from "./cube/CubeLoop";
import {
  CUBE_FPS,
  CUBE_H,
  CUBE_PORTRAIT_H,
  CUBE_PORTRAIT_W,
  CUBE_W,
  GRAPHICS as CUBE_GRAPHICS,
  frames as cubeFrames,
  graphicById as cubeGraphicById,
  reelFrames as cubeReelFrames,
} from "./cube/timeline";
import { EndgameAdRead, ENDGAME_FPS, ENDGAME_FRAMES, ENDGAME_H, ENDGAME_W, type EndgameAdReadProps } from "./adreads/EndgameAdRead";
import { DeckCarousel, type CarouselProps } from "./decks/Carousel";
import { DeckShort, type DeckShortProps } from "./decks/DeckShort";
import { DecklistPlate, PLATE_H, PLATE_W, SAMPLE_PLATE_PROPS } from "./decks/Plate";
import { PIECES } from "./decks/pieces.generated";
import { First40Carousel, type First40Props } from "./decks/First40";
import { F40_PIECES } from "./decks/first40.generated";
import { JudgeCarousel, type JudgeProps } from "./decks/Judge";
import { JUDGE_PIECES } from "./decks/judge.generated";
import {
  CAROUSEL_FRAMES,
  CAROUSEL_H,
  CAROUSEL_W,
  SHORT_FPS as DECK_FPS,
  SHORT_H as DECK_H,
  SHORT_W as DECK_W,
  SLIDES,
  shortFrames,
} from "./decks/timeline";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="DailyMovers"
      component={MoversVideo}
      durationInFrames={DURATION_FRAMES}
      fps={FPS}
      width={VIDEO_W}
      height={VIDEO_H}
      defaultProps={SAMPLE_PROPS}
    />
    <Composition
      id="CardShort"
      component={CardShort}
      durationInFrames={SHORT_FPS * 5}
      fps={SHORT_FPS}
      width={SHORT_W}
      height={SHORT_H}
      defaultProps={SAMPLE_SHORT_PROPS}
      calculateMetadata={({ props }: { props: typeof SAMPLE_SHORT_PROPS }) => ({
        durationInFrames: Math.round(props.durationSec * SHORT_FPS),
      })}
    />
    <Composition
      id="ClipShort"
      component={ClipShort}
      durationInFrames={SHORT_FPS * 5}
      fps={SHORT_FPS}
      width={SHORT_W}
      height={SHORT_H}
      defaultProps={SAMPLE_CLIP_PROPS}
      calculateMetadata={({ props }: { props: typeof SAMPLE_CLIP_PROPS }) => ({
        durationInFrames: Math.round(props.durationSec * SHORT_FPS),
      })}
    />
    <Composition
      id="PodcastShort"
      component={PodcastShort}
      durationInFrames={SHORT_FPS * 5}
      fps={SHORT_FPS}
      width={SHORT_W}
      height={SHORT_H}
      defaultProps={SAMPLE_PODCAST_PROPS}
      calculateMetadata={({ props }: { props: typeof SAMPLE_PODCAST_PROPS }) => ({
        // props.fps: 50 for 50p cameras (C9 ARAM ATEM ISOs), else the 60 every other batch uses
        fps: props.fps ?? SHORT_FPS,
        durationInFrames: Math.round(props.durationSec * (props.fps ?? SHORT_FPS)),
      })}
    />
    <Composition
      id="MatchShort"
      component={MatchShort}
      durationInFrames={SHORT_FPS * 5}
      fps={SHORT_FPS}
      width={SHORT_W}
      height={SHORT_H}
      defaultProps={SAMPLE_MATCH_PROPS}
      calculateMetadata={({ props }: { props: typeof SAMPLE_MATCH_PROPS }) => ({
        durationInFrames: Math.round(props.durationSec * SHORT_FPS),
      })}
    />
    <Composition
      id="GuideShort"
      component={GuideShort}
      durationInFrames={SHORT_FPS * 5}
      fps={SHORT_FPS}
      width={SHORT_W}
      height={SHORT_H}
      defaultProps={SAMPLE_GUIDE_PROPS}
      calculateMetadata={({ props }: { props: typeof SAMPLE_GUIDE_PROPS }) => ({
        durationInFrames: Math.round(props.durationSec * SHORT_FPS),
      })}
    />
    <Composition
      id="ConvergenceExplainer"
      component={ConvergenceExplainer}
      durationInFrames={totalFrames()}
      fps={CONV_FPS}
      width={CONV_W}
      height={CONV_H}
      defaultProps={{ data: CONVERGENCE_2 }}
    />
    {/* Same scenes, landscape cut — the layout switches on aspect, not on a
        separate component tree. */}
    <Composition
      id="ConvergenceExplainerWide"
      component={ConvergenceExplainer}
      durationInFrames={totalFrames()}
      fps={CONV_FPS}
      width={CONV_H}
      height={CONV_W}
      defaultProps={{ data: CONVERGENCE_2 }}
    />

    {/* ── Dual Queue 2v2 format explainer ───────────────────────────────────
        Same two-aspect arrangement as Convergence: one scene set, laid out on
        aspect rather than forked into a second component tree. */}
    <Composition
      id="DualQueueExplainer"
      component={DualQueueExplainer}
      durationInFrames={dualQueueFrames()}
      fps={DQ_FPS}
      width={DQ_W}
      height={DQ_H}
      defaultProps={{ data: DUAL_QUEUE }}
    />
    <Composition
      id="DualQueueExplainerWide"
      component={DualQueueExplainer}
      durationInFrames={dualQueueFrames()}
      fps={DQ_FPS}
      width={DQ_H}
      height={DQ_W}
      defaultProps={{ data: DUAL_QUEUE }}
    />

    {/* ── 2v2 graphics ──────────────────────────────────────────────────────
        One composition per graphic, landscape, because each is dropped over
        the talking head on its own. The vertical cut is a single prop-driven
        composition instead of a second set of 21 — switch `id` in Studio or
        pass --props when rendering. */}
    {GRAPHICS.map((graphic) => (
      <Composition
        key={graphic.id}
        id={`Twos-${graphic.id}`}
        component={TwosGraphic}
        durationInFrames={frames(graphic)}
        fps={TWOS_FPS}
        width={TWOS_W}
        height={TWOS_H}
        defaultProps={{ id: graphic.id } as TwosGraphicProps}
      />
    ))}
    <Composition
      id="TwosGraphicVertical"
      component={TwosGraphic}
      durationInFrames={frames(GRAPHICS[0])}
      fps={TWOS_FPS}
      width={TWOS_PORTRAIT_W}
      height={TWOS_PORTRAIT_H}
      defaultProps={{ id: GRAPHICS[0].id } as TwosGraphicProps}
      calculateMetadata={({ props }: { props: TwosGraphicProps }) => ({
        durationInFrames: frames(graphicById(props.id)),
      })}
    />
    <Composition
      id="TwosReel"
      component={TwosReel}
      durationInFrames={reelFrames()}
      fps={TWOS_FPS}
      width={TWOS_W}
      height={TWOS_H}
      defaultProps={{}}
    />
    <Composition
      id="TwosReelVertical"
      component={TwosReel}
      durationInFrames={reelFrames()}
      fps={TWOS_FPS}
      width={TWOS_PORTRAIT_W}
      height={TWOS_PORTRAIT_H}
      defaultProps={{}}
    />

    {/* ── Promising Future graphics ─────────────────────────────────────────
        Same arrangement as the 2v2 set: one landscape composition per graphic.
        The set's primary output is transparent PNG stills for overlay work —
        see scripts/pfuture/render.ts. */}
    {PF_GRAPHICS.map((graphic) => (
      <Composition
        key={graphic.id}
        id={`PF-${graphic.id}`}
        component={PFGraphic}
        durationInFrames={pfFrames(graphic)}
        fps={PF_FPS}
        width={PF_W}
        height={PF_H}
        defaultProps={{ id: graphic.id } as PFGraphicProps}
      />
    ))}
    <Composition
      id="PFGraphicVertical"
      component={PFGraphic}
      durationInFrames={pfFrames(PF_GRAPHICS[0])}
      fps={PF_FPS}
      width={PF_PORTRAIT_W}
      height={PF_PORTRAIT_H}
      defaultProps={{ id: PF_GRAPHICS[0].id } as PFGraphicProps}
      calculateMetadata={({ props }: { props: PFGraphicProps }) => ({
        durationInFrames: pfFrames(pfGraphicById(props.id)),
      })}
    />

    {/* ── Winning Point news graphics ───────────────────────────────────────
        The August 2026 announcement dump, one landscape plate per talking
        point. Primary output is transparent PNG stills dropped over the
        podcast feed in the edit — see scripts/wpnews/render.ts. */}
    {WPN_GRAPHICS.map((graphic) => (
      <Composition
        key={graphic.id}
        id={`WPN-${graphic.id}`}
        component={WPNewsGraphic}
        durationInFrames={wpnFrames(graphic)}
        fps={WPN_FPS}
        width={WPN_W}
        height={WPN_H}
        defaultProps={{ id: graphic.id } as WPNewsGraphicProps}
      />
    ))}
    <Composition
      id="WPNewsGraphicVertical"
      component={WPNewsGraphic}
      durationInFrames={wpnFrames(WPN_GRAPHICS[0])}
      fps={WPN_FPS}
      width={WPN_PORTRAIT_W}
      height={WPN_PORTRAIT_H}
      defaultProps={{ id: WPN_GRAPHICS[0].id } as WPNewsGraphicProps}
      calculateMetadata={({ props }: { props: WPNewsGraphicProps }) => ({
        durationInFrames: wpnFrames(wpnGraphicById(props.id)),
      })}
    />

    {/* ── News Instagram carousel ───────────────────────────────────────────
        One prop-driven 1080x1350 still composition, rendered slide by slide by
        scripts/wpnews/carousel.ts. Single frame: these never animate. */}
    <Composition
      id="NewsCarouselSlide"
      component={CarouselSlide}
      durationInFrames={1}
      fps={30}
      width={IG_W}
      height={IG_H}
      defaultProps={{ id: IG_SLIDES[0].id } as CarouselSlideProps}
    />

    {/* ── Riftbound Cube graphics ───────────────────────────────────────────
        Same arrangement as the 2v2 set: one landscape composition per graphic
        (each is dropped over the talking head on its own), plus a single
        prop-driven vertical composition for the FAQ Shorts. */}
    {CUBE_GRAPHICS.map((graphic) => (
      <Composition
        key={graphic.id}
        id={`Cube-${graphic.id}`}
        component={CubeGraphic}
        durationInFrames={cubeFrames(graphic)}
        fps={CUBE_FPS}
        width={CUBE_W}
        height={CUBE_H}
        defaultProps={{ id: graphic.id } as CubeGraphicProps}
      />
    ))}
    <Composition
      id="CubeGraphicVertical"
      component={CubeGraphic}
      durationInFrames={cubeFrames(CUBE_GRAPHICS[0])}
      fps={CUBE_FPS}
      width={CUBE_PORTRAIT_W}
      height={CUBE_PORTRAIT_H}
      defaultProps={{ id: CUBE_GRAPHICS[0].id } as CubeGraphicProps}
      calculateMetadata={({ props }: { props: CubeGraphicProps }) => ({
        durationInFrames: cubeFrames(cubeGraphicById(props.id)),
      })}
    />
    <Composition
      id="CubeReel"
      component={CubeReel}
      durationInFrames={cubeReelFrames()}
      fps={CUBE_FPS}
      width={CUBE_W}
      height={CUBE_H}
      defaultProps={{}}
    />
    <Composition
      id="CubeReelVertical"
      component={CubeReel}
      durationInFrames={cubeReelFrames()}
      fps={CUBE_FPS}
      width={CUBE_PORTRAIT_W}
      height={CUBE_PORTRAIT_H}
      defaultProps={{}}
    />

    {/* Five-second seamless loops of the same graphics. The reveal MP4s above
        play once and stop; these hold on screen for as long as a segment runs.
        Landscape only by design, since they are 1920x1080 inserts, plus one
        prop-driven portrait composition for anyone who wants it vertical. */}
    {CUBE_GRAPHICS.map((graphic) => (
      <Composition
        key={`loop-${graphic.id}`}
        id={`CubeLoop-${graphic.id}`}
        component={CubeLoop}
        durationInFrames={LOOP_FRAMES}
        fps={CUBE_FPS}
        width={CUBE_W}
        height={CUBE_H}
        defaultProps={{ id: graphic.id } as CubeLoopProps}
      />
    ))}
    <Composition
      id="CubeLoopVertical"
      component={CubeLoop}
      durationInFrames={LOOP_FRAMES}
      fps={CUBE_FPS}
      width={CUBE_PORTRAIT_W}
      height={CUBE_PORTRAIT_H}
      defaultProps={{ id: CUBE_GRAPHICS[0].id } as CubeLoopProps}
    />

    {/* ── Deck pieces ───────────────────────────────────────────────────────
        Two formats off one props file (src/remotion/decks/pieces.generated.ts,
        written by `npm run decks:build`): a 9-slide 4:5 carousel rendered as
        stills, and a 60-second 9:16 explainer. Both are prop-driven rather
        than one composition per deck — the slate changes every event, so a
        composition per archetype would go stale between runs. */}
    <Composition
      id="DeckCarousel"
      component={DeckCarousel}
      durationInFrames={CAROUSEL_FRAMES}
      fps={DECK_FPS}
      width={CAROUSEL_W}
      height={CAROUSEL_H}
      defaultProps={{ slug: PIECES[0]?.slug ?? "", slide: SLIDES[0] } as CarouselProps}
    />
    {/* ── First 40 ─────────────────────────────────────────────────────────
        The release-week Instagram series. IMAGE ONLY — this format ships as a
        carousel, so there is no video composition to go with it. Slides are
        prop-driven and paginate per deck (see slidesFor), because a deck with
        more card groups to explain earns another slide rather than a cramped
        one. Rendered by `npm run f40:render`. */}
    <Composition
      id="First40Carousel"
      component={First40Carousel}
      durationInFrames={1}
      fps={DECK_FPS}
      width={CAROUSEL_W}
      height={CAROUSEL_H}
      defaultProps={{ slug: F40_PIECES[0]?.slug ?? "", slide: "cover" } as First40Props}
    />
    {/* ── Judge's Corner ───────────────────────────────────────────────────
        The rules-update franchise's Instagram cut. Same 1080×1350 slide
        grammar as First 40 (see Judge.tsx for why it is deliberately shared),
        prop-driven per slide, IMAGE ONLY. Rendered by `npm run judge:render`. */}
    <Composition
      id="JudgeCarousel"
      component={JudgeCarousel}
      durationInFrames={1}
      fps={DECK_FPS}
      width={CAROUSEL_W}
      height={CAROUSEL_H}
      defaultProps={{ slug: JUDGE_PIECES[0]?.slug ?? "", slide: "cover" } as JudgeProps}
    />
    <Composition
      id="DeckShort"
      component={DeckShort}
      durationInFrames={shortFrames()}
      fps={DECK_FPS}
      width={DECK_W}
      height={DECK_H}
      defaultProps={{ slug: PIECES[0]?.slug ?? "" } as DeckShortProps}
    />
    {/* The web tool's 1920×1080 decklist plate — a single-frame still whose
        cards arrive fully resolved in the props (see src/lib/decks/plate.ts),
        so it renders without pieces.generated or the network. */}
    <Composition
      id="DecklistPlate"
      component={DecklistPlate}
      durationInFrames={1}
      fps={30}
      width={PLATE_W}
      height={PLATE_H}
      defaultProps={SAMPLE_PLATE_PROPS}
    />
    {/* ── Legend backdrops ──────────────────────────────────────────────────
        One 1920×1080 plate per legend, drawn procedurally in Riftbound's
        backdrop grammar and coloured from that legend's own card art. Slug-
        driven rather than one composition per legend: the set grows every
        release, and 49 registered compositions would be 49 edits per set.
        Rendered by `npm run legends:render`. */}
    <Composition
      id="LegendBackdrop"
      component={LegendBackdrop}
      durationInFrames={1}
      fps={30}
      width={BACKDROP_W}
      height={BACKDROP_H}
      defaultProps={{ slug: LEGENDS[0]?.slug ?? "" } as LegendBackdropProps}
    />
    {/* ── Player profile carousel ────────────────────────────────────────────
        One 1080×1350 Instagram slide per Rift Registry career: record, win
        rate, events, Day 2s, Top 8s, wins and Best Ofs. Slug-driven; rendered
        by `npm run players:render`. */}
    <Composition
      id="PlayerCard"
      component={PlayerCard}
      durationInFrames={1}
      fps={30}
      width={PLAYER_W}
      height={PLAYER_H}
      defaultProps={{ slug: PLAYER_PROFILES[0]?.slug ?? "" } as PlayerCardProps}
    />
    {/* The legend version: the Best Of race for one legend, plus one decklist
        slide per race winner. Rendered by `npm run legendcard:render`. */}
    <Composition
      id="LegendCard"
      component={LegendCard}
      durationInFrames={1}
      fps={30}
      width={PLAYER_W}
      height={PLAYER_H}
      defaultProps={{ slug: LEGEND_CARDS[0]?.slug ?? "" } as LegendCardProps}
    />
    <Composition
      id="LegendCardTall"
      component={LegendCard}
      durationInFrames={1}
      fps={30}
      width={PLAYER_W}
      height={LEGEND_TALL_H}
      defaultProps={{ slug: LEGEND_CARDS[0]?.slug ?? "", tall: true } as LegendCardProps}
    />
    <Composition
      id="LegendDeck"
      component={LegendDeckSlide}
      durationInFrames={1}
      fps={30}
      width={LEGEND_DECK_W}
      height={LEGEND_DECK_H}
      defaultProps={{ slug: LEGEND_CARDS[0]?.slug ?? "", event: LEGEND_CARDS[0]?.decks[0]?.event ?? "" } as LegendDeckProps}
    />
    <Composition
      id="LegendDeckTall"
      component={LegendDeckTall}
      durationInFrames={1}
      fps={30}
      width={LEGEND_DECK_W}
      height={LEGEND_DECK_TALL_H}
      defaultProps={{ slug: LEGEND_CARDS[0]?.slug ?? "", event: LEGEND_CARDS[0]?.decks[0]?.event ?? "", variant: "corner" } as LegendDeckTallProps}
    />
    {/* The animated version: one scene per winning list, NEW / OUT marked,
        the set plate switching as the circuit moves on. */}
    <Composition
      id="LegendEvolution"
      component={LegendEvolution}
      durationInFrames={evolutionFrames(LEGEND_CARDS[0]?.slug ?? "")}
      fps={EVO_FPS}
      width={EVO_W}
      height={EVO_H}
      defaultProps={{ slug: LEGEND_CARDS[0]?.slug ?? "" } as LegendEvolutionProps}
      calculateMetadata={({ props }: { props: LegendEvolutionProps }) => ({
        durationInFrames: evolutionFrames(props.slug),
      })}
    />
    {/* Endgame TCG sponsor read: original take untouched underneath, products
        and the TURN10 offer fly in as they are mentioned. */}
    <Composition
      id="EndgameAdRead"
      component={EndgameAdRead}
      durationInFrames={ENDGAME_FRAMES}
      fps={ENDGAME_FPS}
      width={ENDGAME_W}
      height={ENDGAME_H}
      defaultProps={{ overlayOnly: false } as EndgameAdReadProps}
    />
    {/* Blevins' Radiance Pre-Rift guide, 1080p rebuild: layout mocks for sign-off. */}
    <Composition
      id="PreRiftMock"
      component={PreRiftMock}
      durationInFrames={1}
      fps={60}
      width={PRERIFT_MOCK_W}
      height={PRERIFT_MOCK_H}
      defaultProps={{ layout: "row", moment: "commons" } as PreRiftMockProps}
    />
    {/* Blevins' Radiance Pre-Rift guide rebuilt at 1080p: legend rail on the TES arrow plate. 83,242 frames =
        the filler-cut edit (first_pass.mp4) whose cam and audio it carries. */}
    <Composition
      id="PreRiftGuide"
      component={PreRiftGuide}
      durationInFrames={83242}
      fps={60}
      width={PR_W}
      height={PR_H}
    />
    <Composition
      id="VodEndCard"
      component={VodEndCard}
      durationInFrames={END_FPS * END_SECONDS}
      fps={END_FPS}
      width={END_W}
      height={END_H}
      defaultProps={VOD_END_SAMPLE}
    />
  </>
);
