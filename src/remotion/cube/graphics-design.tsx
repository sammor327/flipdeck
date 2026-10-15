// Graphics for the "why it doesn't fall apart" stretch: the theme grid, the
// overlap claim, the deliberate spare cards, the fifteen pairings and the
// change log.
//
// Same copy rule as graphics-build: plain spoken English, no em dashes, no term
// a first-time drafter would have to look up.
import React from "react";
import { Img, staticFile } from "remotion";
import { INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Callout, Chip, GRADIENT, Scene, gradientText, useLayout, useRise } from "../kit/ui";
import { CHANGE_NOTES, DECK, DOMAINS, LEGEND_PAIRS, THEMES, UPDATES } from "./props";
import {
  ASSORTED_POOL,
  CUBE_TOTAL,
  PACK,
  filledLegends,
  openLegendSlots,
  planPod,
  sharedThemes,
  themeSpread,
} from "./timeline";
import {
  CardFan,
  CardImg,
  DomainChip,
  DotGrid,
  ON_BRAND,
  PairingCard,
  QuoteCard,
  SceneHead,
  StatBlock,
  ThemeMatrix,
  splitLegend,
} from "./ui";

type G = React.FC<{ duration: number }>;

const EIGHT = planPod(8, DECK.main, DECK.battlefields);

// ── The theme grid ──────────────────────────────────────────────────────────

export const ThemeGridGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="THE REAL DESIGN DOCUMENT" title="Twelve themes, six domains" size={68} />
    <ThemeMatrix domains={DOMAINS} rows={themeSpread()} delay={8} />
    <div style={{ ...useRise(46, 18), fontSize: 27, fontWeight: 500, color: MUTED, marginTop: 22, textAlign: "center" }}>
      Six themes in every domain. Each theme shows up in two to four of them.{" "}
      <span style={{ color: TES_BLUE, fontWeight: 800 }}>Empowered</span> is in four.{" "}
      <span style={{ color: INK_2, fontWeight: 800 }}>Conquer</span> is only in two.
    </div>
  </Scene>
);

// ── Every pairing overlaps ──────────────────────────────────────────────────

/**
 * One pairing: the legend that plays it, its two domains, and the themes both
 * of those domains support. All three rows use Vendetta's new legends, so the
 * graphic doubles as a look at what the launch update added.
 */
const OverlapRow: React.FC<{
  pair: (typeof LEGEND_PAIRS)[number];
  slug: string;
  delay: number;
}> = ({ pair, slug, delay }) => {
  const { landscape } = useLayout();
  const shared = sharedThemes(pair.domains[0], pair.domains[1]);
  return (
    <div
      style={{
        ...useRise(delay, 26),
        display: "flex",
        alignItems: "center",
        gap: landscape ? 24 : 18,
        padding: landscape ? "16px 26px" : "18px 20px",
        borderRadius: 20,
        border: "2px solid rgba(255,255,255,0.12)",
        backgroundColor: "rgba(10,10,10,0.86)",
      }}
    >
      <CardImg slug={slug} width={landscape ? 94 : 92} delay={delay + 2} />
      <div style={{ flex: "0 0 auto" }}>
        <div style={{ fontSize: 27, fontWeight: 800, color: INK, marginBottom: 9 }}>
          {splitLegend(pair.legends[0] ?? "")[0]}
        </div>
        <div style={{ display: "flex", gap: 9 }}>
          <DomainChip domain={pair.domains[0]} delay={delay + 4} size={20} />
          <DomainChip domain={pair.domains[1]} delay={delay + 6} size={20} />
        </div>
      </div>
      <div style={{ fontSize: 25, color: MUTED, fontWeight: 500 }}>both play</div>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap", flex: 1 }}>
        {shared.map((t, i) => (
          <div
            key={t}
            style={{
              ...useRise(delay + 8 + i * 3, 14),
              padding: "8px 17px",
              borderRadius: 999,
              background: GRADIENT,
              color: ON_BRAND,
              fontSize: 23,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </div>
  );
};

export const ThemeOverlapGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="WHY THE SPREAD MATTERS" title="No legend opens into a dead deck" size={64} />

    <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 26 }}>
      <OverlapRow pair={LEGEND_PAIRS[5]} slug="akali" delay={10} />
      <OverlapRow pair={LEGEND_PAIRS[10]} slug="kennen" delay={18} />
      <OverlapRow pair={LEGEND_PAIRS[0]} slug="jayce" delay={26} />
    </div>

    <Callout delay={38} code={`${LEGEND_PAIRS.length} OF ${LEGEND_PAIRS.length} PAIRINGS`}>
      All fifteen pairings share themes on both sides. Whichever two domains you end up in, something is already sitting
      there for you.
    </Callout>
  </Scene>
);

// ── The spare cards ─────────────────────────────────────────────────────────

export const ExcessGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="THE MOST IMPORTANT NUMBER" title={`${EIGHT.unopened} cards never leave the box`} size={66} />

    <div style={{ display: "flex", gap: 46, alignItems: "center" }}>
      <div style={{ flex: "0 0 300px", display: "flex", flexDirection: "column", gap: 24 }}>
        <StatBlock delay={10} value={ASSORTED_POOL} label="in the box" size={76} />
        <StatBlock delay={14} value={EIGHT.assorted.dealt} label="dealt at 8 players" accent={TES_BLUE} size={76} />
        <StatBlock delay={18} value={EIGHT.unopened} label="never opened" accent={MUTED} size={76} />
      </div>
      <div style={{ flex: 1 }}>
        <DotGrid total={ASSORTED_POOL} lit={EIGHT.assorted.dealt} columns={24} delay={12} size={26} />
      </div>
    </div>

    {/* No `code` here: the wordmark sits in the bottom-right of the content
        column, and this scene's body is tall enough that a right-aligned tag
        would land underneath it. */}
    <div style={{ marginTop: 30 }}>
      <Callout delay={44}>
        If the box held exactly {EIGHT.assorted.dealt}, every deck would come together every week and you would have it
        figured out in four sessions. The <strong style={{ fontWeight: 800 }}>{EIGHT.unopened} spare cards</strong> are
        what keep it interesting.
      </Callout>
    </div>
  </Scene>
);

// ── The fifteen pairings ────────────────────────────────────────────────────

export const LegendGridGraphic: G = ({ duration }) => {
  // Five across is the sheet's own arrangement and fits the landscape frame;
  // portrait can only hold three, so it runs five rows of three instead.
  const { landscape } = useLayout();
  const perRow = landscape ? 5 : 3;
  const starts = Array.from({ length: LEGEND_PAIRS.length / perRow }, (_, i) => i * perRow);
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="THE LEGEND GRID" title="Fifteen pairings, thirty slots" size={68} />

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {starts.map((start, row) => (
          <div key={start} style={{ display: "flex", gap: 14 }}>
            {LEGEND_PAIRS.slice(start, start + perRow).map((pair, i) => (
              <PairingCard
                key={pair.domains.join("/")}
                domains={pair.domains}
                legends={pair.legends}
                added={pair.added}
                delay={10 + row * 5 + i * 2}
              />
            ))}
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 14, marginTop: 26, alignItems: "center", flexWrap: "wrap" }}>
        <Chip delay={40}>{filledLegends()} of 30 filled</Chip>
        <Chip delay={43} accent={TES_BLUE}>
          {openLegendSlots()} still empty
        </Chip>
        <Chip delay={46}>{EIGHT.legends.dealt} needed for eight players</Chip>
        <div style={{ ...useRise(50, 14), fontSize: 26, fontWeight: 500, color: MUTED, marginLeft: 6 }}>
          The ??? are a wish list, not a hole.
        </div>
      </div>
    </Scene>
  );
};

// ── The change log ──────────────────────────────────────────────────────────

const UpdateCard: React.FC<{ update: (typeof UPDATES)[number]; delay: number; big?: boolean }> = ({
  update,
  delay,
  big = false,
}) => {
  const total = update.legends + update.battlefields + update.cards;
  const accent = big ? TES_BLUE : MUTED;
  return (
    <div
      style={{
        ...useRise(delay, 30),
        flex: big ? 1.35 : 1,
        padding: "28px 32px 32px",
        borderRadius: 22,
        border: `2px solid ${big ? `${TES_BLUE}66` : "rgba(255,255,255,0.14)"}`,
        backgroundColor: big ? `${TES_BLUE}10` : "rgba(10,10,10,0.86)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
        <div style={{ fontSize: 27, fontWeight: 800, letterSpacing: 3, color: accent }}>
          {update.label.toUpperCase()}
        </div>
        <div style={{ fontSize: 23, fontWeight: 500, color: MUTED }}>{update.date}</div>
      </div>

      <div style={{ fontSize: big ? 122 : 96, fontWeight: 800, lineHeight: 1, color: INK, marginTop: 12 }}>{total}</div>
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 3, color: MUTED, marginTop: 6 }}>CHANGES</div>

      <div style={{ display: "flex", gap: 26, marginTop: 22, flexWrap: "wrap" }}>
        {[
          ["Legends", update.legends],
          ["Battlefields", update.battlefields],
          ["Cards", update.cards],
        ].map(([label, n]) => (
          <div key={String(label)}>
            <div style={{ fontSize: 36, fontWeight: 800, color: INK_2, fontVariantNumeric: "tabular-nums" }}>{n}</div>
            <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: 2, color: MUTED, marginTop: 2 }}>
              {String(label).toUpperCase()}
            </div>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 25, fontWeight: 500, color: INK_2, marginTop: 24, lineHeight: 1.3 }}>{update.note}</div>
    </div>
  );
};

export const ChangeLogGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="A CUBE IS NEVER FINISHED" title="Two very different updates" size={70} />
    <div style={{ display: "flex", gap: 20, alignItems: "stretch" }}>
      <UpdateCard update={UPDATES[0]} delay={10} />
      <UpdateCard update={UPDATES[1]} delay={16} big />
    </div>
    <div style={{ ...useRise(34, 18), fontSize: 27, fontWeight: 500, color: MUTED, marginTop: 22, textAlign: "center" }}>
      A new set rebuilds a fifth of the box. A mid-set update fixes one strategy that was not working.
    </div>
  </Scene>
);

// ── How to cut a card ───────────────────────────────────────────────────────

/** Card art for the two swaps quoted, keyed to CHANGE_NOTES by the card leaving. */
const NOTE_ART: Record<string, { out: string; in: string }> = {
  "Lillia, Bashful Bloom": { out: "lillia", in: "nasus" },
  "Vex, Gloomist": { out: "vex", in: "yasuo" },
};

export const ChangeNoteGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="HOW TO THINK ABOUT A CUT" title="Not &ldquo;is it strong&rdquo;" size={72} />

    <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBottom: 28 }}>
      {CHANGE_NOTES.map((note, i) => (
        <QuoteCard
          key={note.out}
          out={note.out}
          in={note.in}
          note={note.note}
          delay={10 + i * 8}
          outSlug={NOTE_ART[note.out]?.out}
          inSlug={NOTE_ART[note.out]?.in}
        />
      ))}
    </div>

    <Callout delay={34} code="THE REAL QUESTION">
      <strong style={{ fontWeight: 800 }}>Is this card doing a job the box needs?</strong> Lillia is not a bad card.
      There just was not enough support for her yet. When there is, she comes back.
    </Callout>
  </Scene>
);

// ── Build it ────────────────────────────────────────────────────────────────

const CTA_FAN = ["akali", "kennen", "jayce", "nasus"];

export const CtaGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Img src={staticFile("brand/tes-logo.png")} style={{ ...useRise(0, 26), width: 250, marginBottom: 26 }} />
      <div style={{ ...useRise(4, 36), fontSize: landscape ? 98 : 88, fontWeight: 800, lineHeight: 1, ...gradientText }}>
        Copy the sheet.
        <br />
        Go break it.
      </div>
      <div
        style={{
          ...useRise(10, 28),
          fontSize: 34,
          fontWeight: 500,
          color: INK_2,
          marginTop: 24,
          maxWidth: landscape ? 1000 : undefined,
          lineHeight: 1.3,
        }}
      >
        Cut the cards you don&rsquo;t own. Add the ones you love. Then tell me which deck never came together, because
        that is how every change in the log started.
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 32, flexWrap: "wrap" }}>
        <Chip delay={18}>Card List</Chip>
        <Chip delay={21}>Breakdown</Chip>
        <Chip delay={24}>Change Log</Chip>
        <Chip delay={27} accent={TES_BLUE}>
          Linked below
        </Chip>
      </div>
      <div style={{ ...useRise(32, 16), fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 26 }}>
        {CUBE_TOTAL} cards, {PACK.assorted} plus {PACK.legend} plus {PACK.battlefield} packs, {THEMES.length} themes
      </div>
      <div
        style={{
          position: landscape ? "absolute" : "relative",
          right: landscape ? -30 : undefined,
          bottom: landscape ? 56 : undefined,
          marginTop: landscape ? 0 : 34,
        }}
      >
        <CardFan slugs={CTA_FAN} width={landscape ? 186 : 160} delay={22} overlap={landscape ? 84 : 70} />
      </div>
    </Scene>
  );
};
