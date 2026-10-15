// Composition root for the Winning Point news graphics set.
//
// `WPNewsGraphic` renders one graphic on its own: the unit dropped over the
// podcast feed, and the unit a still export samples. `transparent` drops the
// background so the same components render to alpha PNGs/ProRes for overlay
// work; see scripts/wpnews/render.ts.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { PlateBg, useLayout } from "../kit/ui";
import {
  AgendaGraphic,
  DraftGraphic,
  GiftOfTheRiftGraphic,
  Lineup2027Graphic,
  PacksGraphic,
  ProvingGroundsGraphic,
  SecretGardenGraphic,
  Set5Graphic,
  Set6Graphic,
  Set7Graphic,
  Sets89Graphic,
  T1BundleGraphic,
  TemplatingGraphic,
  type G,
} from "./graphics-sets";
import {
  CreatorsGraphic,
  EuRegionalGraphic,
  Op2027Graphic,
  PlatformGraphic,
  PrizePoolGraphic,
  QuotesGraphic,
  RcRewardsGraphic,
  RoadmapGraphic,
  ShowdownsGraphic,
} from "./graphics-play";
import { WPNEWS, type WPNewsProps } from "./props";
import { frames, graphicById, type GraphicId } from "./timeline";

export const GRAPHIC_COMPONENTS: Record<GraphicId, G> = {
  agenda: AgendaGraphic,
  packs: PacksGraphic,
  draft: DraftGraphic,
  templating: TemplatingGraphic,
  "lineup-2027": Lineup2027Graphic,
  set5: Set5Graphic,
  set6: Set6Graphic,
  set7: Set7Graphic,
  sets89: Sets89Graphic,
  "proving-grounds": ProvingGroundsGraphic,
  "secret-garden": SecretGardenGraphic,
  "t1-bundle": T1BundleGraphic,
  "gift-of-the-rift": GiftOfTheRiftGraphic,
  "eu-regional": EuRegionalGraphic,
  "rc-rewards": RcRewardsGraphic,
  "prize-pool": PrizePoolGraphic,
  showdowns: ShowdownsGraphic,
  "op-2027": Op2027Graphic,
  platform: PlatformGraphic,
  creators: CreatorsGraphic,
  quotes: QuotesGraphic,
  roadmap: RoadmapGraphic,
};

/**
 * Background for the --bg render only. Near-black with the brand grain plate on
 * top at low strength, so a still that has to stand alone (article image,
 * pinned comment, thumbnail base) is not flat black.
 */
const Background: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: PAGE }} />
    <PlateBg file="GenericBG3.png" cover opacity={0.32} />
    <AbsoluteFill
      style={{
        background: "radial-gradient(120% 90% at 12% 0%, rgba(242,169,59,0.14), rgba(13,13,13,0) 62%)",
      }}
    />
    <AbsoluteFill style={{ backgroundColor: "rgba(10,10,10,0.55)" }} />
  </>
);

/** Corner wordmark. Sits opposite the copy column so it never collides. */
const WpMark: React.FC = () => {
  const { padX, landscape } = useLayout();
  return (
    <Img
      src={staticFile("brand/wp-logo.png")}
      style={{
        position: "absolute",
        right: padX,
        bottom: landscape ? 30 : 92,
        width: 150,
        opacity: 0.88,
      }}
    />
  );
};

export interface WPNewsGraphicProps {
  id: GraphicId;
  data?: WPNewsProps;
  /** Drop the background for alpha renders meant to sit over footage. */
  transparent?: boolean;
}

export const WPNewsGraphic: React.FC<WPNewsGraphicProps> = ({ id, data = WPNEWS, transparent = false }) => {
  const spec = graphicById(id);
  const Component = GRAPHIC_COMPONENTS[id];
  return (
    <AbsoluteFill
      style={{
        backgroundColor: transparent ? undefined : PAGE,
        fontFamily: VIDEO_FONT,
        color: INK,
        // Bare copy (headlines, notes, footnotes) has no plate behind it in
        // transparent renders. A soft shadow keeps it legible over any footage,
        // and disappears into the background in --bg renders.
        textShadow: transparent ? "0 2px 18px rgba(0,0,0,0.7), 0 0 4px rgba(0,0,0,0.55)" : undefined,
      }}
    >
      {transparent ? null : <Background />}
      <Component data={data} duration={frames(spec)} />
      <WpMark />
    </AbsoluteFill>
  );
};
