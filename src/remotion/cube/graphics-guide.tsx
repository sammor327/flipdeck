// The six domain guides: one graphic per domain, showing every Epic-rarity card
// in that domain's 55-card column. Epic is the highest rarity Riftbound prints
// (Promo and Showcase are printings, not rarities), so this is each domain's
// top shelf: the cards a drafter is happiest to see in a pack.
//
// Data comes from domains.generated.ts, which applies the Vendetta patch to the
// sheet's Card List before looking anything up, so the guides match the box as
// it exists today.
import React from "react";
import { INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Chip, Scene, useLayout, useRise } from "../kit/ui";
import { DOMAIN_EPICS, type DomainEpic } from "./domains.generated";
import { DOMAIN_COLORS, DOMAIN_THEMES, PER_DOMAIN, type Domain } from "./props";
import { CardImg, ON_BRAND } from "./ui";

/** "Volibear - Furious" or "Renekton, Brute" → ["Volibear", "Furious"]. */
function splitName(full: string): [string, string] {
  const m = full.match(/^(.*?)\s*[-,–]\s+(.*)$/);
  return m ? [m[1], m[2]] : [full, ""];
}

/** One epic: the card, then its name split across two small lines. */
const EpicCard: React.FC<{ epic: DomainEpic; width: number; delay: number; accent: string }> = ({
  epic,
  width,
  delay,
  accent,
}) => {
  const [name, title] = splitName(epic.name);
  return (
    <div style={{ width, flex: "none" }}>
      <CardImg slug={epic.slug} file={epic.file} width={width} delay={delay} />
      <div style={{ ...useRise(delay + 5, 12), textAlign: "center", marginTop: 10 }}>
        {/* Two lines reserved whether the name wraps or not, so the cost pips
            land on one line across the whole row. */}
        <div style={{ fontSize: 21, fontWeight: 800, color: "#fff", lineHeight: 1.15, minHeight: 50 }}>{name}</div>
        <div style={{ fontSize: 17, fontWeight: 500, color: title ? MUTED : "transparent", marginTop: 2 }}>
          {title || " "}
        </div>
      </div>
      <div style={{ ...useRise(delay + 7, 10), display: "flex", justifyContent: "center", marginTop: 6 }}>
        <div
          style={{
            padding: "3px 12px",
            borderRadius: 999,
            backgroundColor: accent,
            color: ON_BRAND,
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: 1,
          }}
        >
          {epic.energy}
        </div>
      </div>
    </div>
  );
};

export const DomainGuideGraphic: React.FC<{ domain: Domain; duration: number }> = ({ domain, duration }) => {
  const { landscape, padX } = useLayout();
  const color = DOMAIN_COLORS[domain];
  const epics = DOMAIN_EPICS[domain];
  const themes = DOMAIN_THEMES[domain];

  // Two rows in landscape, three or four columns in portrait; card width comes
  // from whatever the frame gives each column, capped so a 7-epic domain does
  // not blow its cards up larger than the 12-epic one.
  const frameW = landscape ? 1920 : 1080;
  const gap = landscape ? 20 : 16;
  const available = frameW - padX * 2;
  // Landscape: one full-size row when it fits, otherwise two balanced rows a
  // size down — never a full row with an orphan wrapped under it, and never two
  // full-size rows, which push the footer off the bottom edge.
  const singleRow = landscape && epics.length * 182 + (epics.length - 1) * gap <= available;
  const cols = landscape ? (singleRow ? epics.length : Math.ceil(epics.length / 2)) : epics.length > 9 ? 4 : 3;
  const cap = landscape ? (singleRow ? 182 : 158) : 236;
  const cardW = Math.min(cap, Math.floor((available - gap * (cols - 1)) / cols));
  const gridWidth = cols * cardW + (cols - 1) * gap;

  return (
    <Scene duration={duration}>
      {/* Head: the domain's own colour does the work SceneHead's gradient pill
          usually does, so the six guides read as a family with one variable. */}
      <div style={{ marginBottom: landscape ? 30 : 36 }}>
        <div
          style={{
            ...useRise(0, 24),
            display: "inline-flex",
            alignItems: "center",
            padding: "9px 20px",
            borderRadius: 10,
            backgroundColor: color,
            color: ON_BRAND,
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: 5,
          }}
        >
          DOMAIN GUIDE
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26, flexWrap: "wrap" }}>
          <div style={{ ...useRise(3, 30), fontSize: landscape ? 96 : 88, fontWeight: 800, color, lineHeight: 1.05, marginTop: 12 }}>
            {domain}
          </div>
          <div style={{ ...useRise(6, 20), fontSize: landscape ? 40 : 36, fontWeight: 500, color: INK_2 }}>
            {epics.length} of its {PER_DOMAIN} cards are Epic. This is the top shelf.
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
          {themes.map((t, i) => (
            <Chip key={t} delay={8 + i * 2} accent={color}>
              {t}
            </Chip>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: `${landscape ? 22 : 26}px ${gap}px`,
          justifyContent: "center",
          maxWidth: gridWidth,
          margin: "0 auto",
        }}
      >
        {epics.map((epic, i) => (
          <EpicCard key={epic.slug} epic={epic} width={cardW} delay={14 + i * 3} accent={color} />
        ))}
      </div>

      {/* Portrait runs a narrower measure so the line clears the corner
          wordmark, which the tall 12-card grids push the footer down into. */}
      <div
        style={{
          ...useRise(20 + epics.length * 3, 16),
          fontSize: 24,
          fontWeight: 500,
          color: MUTED,
          marginTop: landscape ? 22 : 30,
          textAlign: "center",
          padding: landscape ? undefined : "0 190px",
        }}
      >
        Epic is the highest rarity in Riftbound. One copy of each in the box. The number is energy cost.
      </div>
    </Scene>
  );
};

/** The six wrappers CubeGraphic's component map points at. */
export const GuideFury: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Fury" duration={duration} />;
export const GuideCalm: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Calm" duration={duration} />;
export const GuideMind: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Mind" duration={duration} />;
export const GuideBody: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Body" duration={duration} />;
export const GuideChaos: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Chaos" duration={duration} />;
export const GuideOrder: React.FC<{ duration: number }> = ({ duration }) => <DomainGuideGraphic domain="Order" duration={duration} />;
