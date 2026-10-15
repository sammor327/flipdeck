// Composition root for the Promising Future set.
//
// `PFGraphic` renders one graphic on its own — the unit dropped over a talking
// head, and the unit a still export samples. `transparent` drops the brand
// background so the same components render to alpha PNGs/ProRes for overlay
// work; see scripts/pfuture/render.ts.
import React from "react";
import { AbsoluteFill } from "remotion";
import { INK, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import "../fonts";
import { PlateBg, useLayout } from "../kit/ui";
import {
  BuildChainGraphic,
  ErrataGraphic,
  FinalizeResolveGraphic,
  RevealGraphic,
  SixStepsGraphic,
  TitleGraphic,
  TriggersGraphic,
  WhoGraphic,
} from "./graphics-chain";
import { scenarioGraphic } from "./graphics-scenarios";
import { FaqGraphic, NightmareGraphic, StrategyGraphic, TldrGraphic } from "./graphics-wrap";
import { PF, type PFProps } from "./props";
import { frames, graphicById, type GraphicId } from "./timeline";

export const GRAPHIC_COMPONENTS: Record<GraphicId, React.FC<{ data: PFProps; duration: number }>> = {
  title: TitleGraphic,
  errata: ErrataGraphic,
  who: WhoGraphic,
  "six-steps": SixStepsGraphic,
  reveal: RevealGraphic,
  "build-chain": BuildChainGraphic,
  triggers: TriggersGraphic,
  "finalize-resolve": FinalizeResolveGraphic,
  "both-spells": scenarioGraphic("both-spells"),
  "both-units": scenarioGraphic("both-units"),
  "unit-then-spell": scenarioGraphic("unit-then-spell"),
  "spell-then-unit": scenarioGraphic("spell-then-unit"),
  "example-lux": scenarioGraphic("example-lux"),
  "example-salvage": scenarioGraphic("example-salvage"),
  "example-prefect": scenarioGraphic("example-prefect"),
  "example-star": scenarioGraphic("example-star"),
  strategy: StrategyGraphic,
  tldr: TldrGraphic,
  faq: FaqGraphic,
  nightmare: NightmareGraphic,
};

/** Brand plates — same corner-arrow framing as the 2v2 set. */
const Background: React.FC<{ hero?: boolean }> = ({ hero = false }) => {
  const { landscape } = useLayout();
  return (
    <>
      <PlateBg file="GenericBG3.png" cover />
      <PlateBg file="GenericBG1.png" left={landscape ? 0 : -620} top={landscape ? 0 : -280} opacity={landscape ? 0.55 : 0.85} />
      <PlateBg file="GenericBG2.png" left={landscape ? 0 : -840} top={landscape ? 0 : 860} opacity={landscape ? 0.5 : 0.9} />
      <AbsoluteFill style={{ backgroundColor: hero ? "rgba(13,13,13,0.20)" : "rgba(13,13,13,0.60)" }} />
    </>
  );
};

/** The statement cards, which carry the plates at full strength. */
const HERO: GraphicId[] = ["title", "nightmare"];

export interface PFGraphicProps {
  id: GraphicId;
  data?: PFProps;
  /** Drop the background for alpha renders meant to sit over footage. */
  transparent?: boolean;
}

export const PFGraphic: React.FC<PFGraphicProps> = ({ id, data = PF, transparent = false }) => {
  const spec = graphicById(id);
  const Component = GRAPHIC_COMPONENTS[id];
  return (
    <AbsoluteFill
      style={{
        backgroundColor: transparent ? undefined : PAGE,
        fontFamily: VIDEO_FONT,
        color: INK,
        // Bare copy (headlines, captions, footnotes) has no plate behind it in
        // transparent renders — a soft shadow keeps it legible over any
        // footage, and disappears into the plates in background renders.
        textShadow: transparent ? "0 2px 18px rgba(0,0,0,0.65), 0 0 4px rgba(0,0,0,0.5)" : undefined,
      }}
    >
      {transparent ? null : <Background hero={HERO.includes(id)} />}
      <Component data={data} duration={frames(spec)} />
    </AbsoluteFill>
  );
};
