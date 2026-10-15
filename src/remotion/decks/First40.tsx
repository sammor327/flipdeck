// The First 40 Instagram carousel — 1080×1350 slides, PNG only.
//
// The slide spine is the show's own script spine (hook · 3 strengths · 2
// weaknesses · 3 battlefields with their roles · core cards · the 40 · the rest
// of the deck · maybeboard · community question), so the carousel and the video
// make the same argument in the same order.
//
// Card-group slides paginate from the data — a deck with five groups to explain
// gets an extra slide rather than a cramped one.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import "../fonts";
import type { F40Card, F40Group, First40Piece, F40SlideId } from "../../lib/decks/first40-shape";
import { CARD_ASPECT, fitGroups, groupsForSlide, priceBand, visualColumns } from "../../lib/decks/first40-shape";
import { CAROUSEL_H, CAROUSEL_W } from "./timeline";
import { INK, INK_2, MUTED, VIDEO_FONT } from "../../lib/social/tokens";
import { F40_PIECES_BY_SLUG } from "./first40.generated";
import {
  BattlefieldArt,
  CardArt,
  GroupHeading,
  HAIRLINE,
  Head,
  ListRow,
  PANEL,
  Pip,
  Wordmark,
} from "./ui";

const PAD = 76;
/** Eyebrow + headline + its bottom margin, as laid out by Head. */
const HEAD_HEIGHT = 190;
/** The lockup row plus the padding above it. */
const FOOT_HEIGHT = 102;

/**
 * The design comes from the owner's own Photoshop pass over the first alpha
 * render (out/first40-transparent/f40-akali/Renders). Two things it changed
 * that matter everywhere:
 *
 *   - the accent is ONE pure green on every deck, not the deck's own domain
 *     colour, so the series reads as a series;
 *   - the background is flat dark grain, with the brand's arrow plates dropped
 *     entirely. The cards carry the colour.
 */
const F40_GREEN = "#06ff00";
const F40_BG = "#0d0d0d";

/**
 * Whether the slide paints its own background. `false` drops the fill and the
 * grain so nothing opaque is drawn behind the content, which is what makes
 * renderStill emit a true-alpha PNG for compositing.
 *
 * Carried on context rather than passed down: every slide renders through
 * Frame, so threading a prop through a dozen components would only be a longer
 * way of saying the same thing.
 */
const BackgroundContext = React.createContext(true);

/**
 * The series background plate, supplied by the owner at exactly 1080×1350 so it
 * drops in one-to-one. It replaced a procedural grain that was close but not
 * the same texture; using the artwork removes the guesswork.
 */
const Backdrop: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: F40_BG }} />
    {/* The plate must be absolutely positioned, not just sized 100%. As an
        in-flow sibling it painted BENEATH the absolutely-positioned fill above
        it, so every content slide silently rendered the flat fallback colour
        instead of the artwork. */}
    <AbsoluteFill>
      <Img src={staticFile("brand/f40/background.png")} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  </>
);

/**
 * The series lockup: a vertical FIRST on a green bar, a huge 40, and the
 * standing call to action. `arrow` draws the long green rule across the rest of
 * the slide, which the reference uses on every content slide; the cover runs
 * the big version without it.
 */
/** The supplied FIRST|40 mark. 854×463 in the source, so 1.844:1. */
const LOGO_ASPECT = 854 / 463;

const Lockup: React.FC<{ size?: number; arrow?: boolean }> = ({ size = 72, arrow = false }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.26, width: "100%" }}>
    <Img
      src={staticFile("brand/f40/logo.png")}
      style={{ height: size, width: size * LOGO_ASPECT, flex: "none" }}
    />
    <div style={{ lineHeight: 1.04 }}>
      <div style={{ fontSize: size * 0.38, fontWeight: 800, color: "#ffffff", letterSpacing: 0.5 }}>HOW TO PLAY</div>
      <div style={{ fontSize: size * 0.38, fontWeight: 800, color: F40_GREEN, letterSpacing: 0.5 }}>SWIPE RIGHT</div>
    </div>
    {arrow ? (
      <div style={{ flex: 1, display: "flex", alignItems: "center", minWidth: 0, paddingLeft: size * 0.24 }}>
        <div style={{ flex: 1, height: 4, backgroundColor: F40_GREEN }} />
        <svg width={26} height={26} viewBox="0 0 26 26" style={{ marginLeft: -2, flex: "none" }}>
          <path d="M2 3l20 10L2 23z" fill={F40_GREEN} />
        </svg>
      </div>
    ) : null}
  </div>
);

/** Official domain icons, sized to sit beside the deck name on the cover. */
const DomainIcons: React.FC<{ domains: string[]; size: number }> = ({ domains, size }) => (
  <div style={{ display: "flex", gap: size * 0.18, alignItems: "center" }}>
    {domains.map((d) => (
      <Img key={d} src={staticFile(`brand/runes/${d.toLowerCase()}.png`)} style={{ height: size, width: size }} />
    ))}
  </div>
);

/**
 * `head` is pinned to the top of the slide; `children` justify inside whatever
 * height is left. Keeping the heading inside the justified column instead
 * pushed it down the slide whenever the body was short, so every slide started
 * its title at a different height.
 */
const Frame: React.FC<{
  children: React.ReactNode;
  head?: React.ReactNode;
  footer?: React.ReactNode;
  scrim?: number;
  justify?: React.CSSProperties["justifyContent"];
}> = ({ children, head, footer, justify = "flex-start" }) => {
  const background = React.useContext(BackgroundContext);
  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK }}>
      {background ? <Backdrop /> : null}
      <AbsoluteFill style={{ padding: PAD, display: "flex", flexDirection: "column" }}>
        {head ?? null}
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: justify }}>
          {children}
        </div>
        {footer ? <div style={{ paddingTop: 30 }}>{footer}</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** The standing footer on every content slide. */
const Foot: React.FC = () => <Lockup size={72} arrow />;

/** A numbered strength/weakness row. */
const Point: React.FC<{ n: number; title: string; body: string; accent: string; size?: number }> = ({
  n,
  title,
  body,
  accent,
  size = 32,
}) => (
  <div style={{ display: "flex", gap: 22, alignItems: "flex-start" }}>
    <div
      style={{
        width: size * 1.5,
        height: size * 1.5,
        borderRadius: 999,
        flex: "none",
        backgroundColor: accent,
        color: "#07120a",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.82,
        fontWeight: 800,
      }}
    >
      {n}
    </div>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: size * 1.06, fontWeight: 800, color: INK, lineHeight: 1.15 }}>{title}</div>
      <div style={{ fontSize: size * 0.92, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginTop: 6 }}>{body}</div>
    </div>
  </div>
);

/** A row of card art with the group's copy beneath — the workhorse block. */
const GROUP_GAP = 14;

const GroupBlock: React.FC<{ group: F40Group; accent: string; artHeight: number; bodySize?: number }> = ({
  group,
  accent,
  artHeight,
  bodySize = 27,
}) => {
  // Shrink to fit rather than overflow. A lone group gets a generous art
  // height, but a group of four cards at that height is wider than the slide
  // and the last card ran off the right edge.
  const available = CAROUSEL_W - PAD * 2 - GROUP_GAP * (group.cards.length - 1);
  const height = Math.min(artHeight, available / group.cards.length / CARD_ASPECT);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
        <div style={{ fontSize: 34, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{group.title}</div>
      </div>
      <div style={{ display: "flex", gap: GROUP_GAP }}>
        {group.cards.map((c) => (
          <CardArt key={c.card} art={c.art} name={c.card} height={height} radius={14} />
        ))}
      </div>
      <div style={{ fontSize: bodySize, fontWeight: 500, color: INK_2, lineHeight: 1.34 }}>{group.body}</div>
    </div>
  );
};

// ── Slides ──────────────────────────────────────────────────────────────────

/**
 * The cover is a four-layer composite of the owner's own plates:
 *
 *   1. cover-background.png  arrow cluster on dark grain
 *   2. the legend's full-body cut-out from public/legends
 *   3. cover-foreground.png  teal wash over the top half, heavy grade below,
 *                            and the FIRST 40 lockup already baked in
 *   4. the deck name, domain icons and hook
 *
 * The foreground carries the lockup, so this slide must NOT draw its own; and
 * the copy has to land in the band between where the grade turns opaque (~55%)
 * and where the baked-in lockup starts (~79%).
 */
const LOCKUP_BAND = 0.235 * 1350;

const Cover: React.FC<{ piece: First40Piece }> = ({ piece }) => (
  <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: F40_BG }}>
    {/* Every layer absolutely positioned, so paint order is the JSX order and
        nothing can slip behind a positioned sibling (see Backdrop). */}
    <AbsoluteFill>
      <Img src={staticFile("brand/f40/cover-background.png")} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Img
        src={staticFile(`legends/${piece.cover.file}`)}
        style={{
          position: "absolute",
          height: piece.cover.height,
          left: piece.cover.left,
          top: piece.cover.top,
          // Mirrors about the element's own centre, which is the assumption
          // cover_crop.py --flip bakes into `left`. Do not add a
          // transform-origin here without redoing that arithmetic.
          ...(piece.cover.flip ? { transform: "scaleX(-1)" } : null),
        }}
      />
    </AbsoluteFill>
    <Img
      src={staticFile("brand/f40/cover-foreground.png")}
      style={{ position: "absolute", width: "100%", height: "100%" }}
    />
    <AbsoluteFill
      style={{
        padding: `0 ${PAD}px ${LOCKUP_BAND}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 26, marginBottom: 14 }}>
        <div style={{ fontSize: 112, fontWeight: 800, lineHeight: 0.92, letterSpacing: -2 }}>{piece.name}</div>
        <DomainIcons domains={piece.domains} size={58} />
      </div>
      {piece.hook ? (
        <div style={{ fontSize: 36, fontWeight: 800, color: INK, lineHeight: 1.28 }}>{piece.hook}</div>
      ) : null}
    </AbsoluteFill>
  </AbsoluteFill>
);

/**
 * Slide 2, the at-a-glance board.
 *
 * The slide it replaces was 107 words of prose naming eight cards and mechanics
 * before the viewer had seen a single card, and it measured 17 likes against
 * the cover's 57. This one answers "what kind of deck is this" in about a
 * second: archetype, difficulty, speed, cost, and three phrases. The block sits
 * condensed in the vertical centre rather than spread edge to edge
 * (owner-directed, 2026-08-05).
 */
// TO BUILD renders as a band, not the exact total (owner-directed 2026-08-05):
// singles prices swing week to week, so an exact figure is stale by the time a
// post has been up a few days. The band is still derived from the live
// cheapest-printing market total, so it can't drift from the data. The
// boundaries live in first40-shape.ts next to the reasoning for where they sit.
const Identity: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => {
  const main = piece.list.flatMap((g) => g.cards);
  const total = main.reduce((t, c) => t + c.qty, 0);
  const avg = total ? main.reduce((t, c) => t + (c.energy ?? 0) * c.qty, 0) / total : 0;
  // Speed derives from the main deck's mean energy cost, so it can't drift from
  // the decklist. It is overridable because the mean misreads decks whose whole
  // gimmick is playing an expensive curve early: Renekton's average says Slow
  // while the Legend is cheating six-drops out on turn 2. Override only when
  // the curve genuinely lies about the deck (owner-directed 2026-08-05).
  const speed = piece.identity.speed ?? (avg <= 2.4 ? "Fast" : avg <= 3.2 ? "Steady" : "Slow");

  const Stat: React.FC<{ label: string; value: string; valueSize?: number }> = ({ label, value, valueSize = 52 }) => (
    <div style={{ flex: 1, padding: "26px 28px", borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
      <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: 4, color: MUTED }}>{label}</div>
      <div style={{ fontSize: valueSize, fontWeight: 800, color: accent, lineHeight: 1.1, marginTop: 4 }}>{value}</div>
    </div>
  );

  return (
    <Frame footer={<Foot />} justify="center">
      <div style={{ display: "flex", flexDirection: "column", gap: 54 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ fontSize: 86, fontWeight: 800, color: INK, lineHeight: 1, letterSpacing: -1 }}>
            {piece.identity.archetype}
          </div>
          <DomainIcons domains={piece.domains} size={54} />
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          <Stat label="DIFFICULTY" value={piece.identity.difficulty} />
          <Stat label="SPEED" value={speed} />
          {/* A band like "$100-$175" is longer than the exact totals were, and
              52px clips it against the panel's width. */}
          <Stat label="TO BUILD" value={priceBand(piece.price.total)} valueSize={46} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {piece.identity.short.map((line) => (
            <div key={line} style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <svg width={40} height={40} viewBox="0 0 24 24" style={{ flex: "none" }}>
                <path
                  d="M4 12.5l5.5 5.5L20 6.5"
                  stroke={accent}
                  strokeWidth={3.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
              <div style={{ fontSize: 44, fontWeight: 800, color: INK, lineHeight: 1.16 }}>{line}</div>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

/**
 * The remaining card groups as art only. The three slides this replaces were
 * the floor of the Akali post (11, 5 and 3 likes) and carried the most body
 * copy in the carousel; that copy is now the caption's job.
 */
const DeckRest: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => {
  const cards = piece.deck.flatMap((g) => g.cards);
  const cols = Math.min(5, Math.max(4, Math.ceil(cards.length / 3)));
  const gap = 14;
  const cardW = (CAROUSEL_W - PAD * 2 - gap * (cols - 1)) / cols;
  return (
    <Frame
      head={<Head eyebrow="The rest of the deck" title={`The other ${cards.length} pieces`} accent={accent} size={62} />}
      footer={<Foot />}
      justify="center"
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap, justifyContent: "flex-start" }}>
        {cards.map((c) => (
          <div key={c.card} style={{ width: cardW }}>
            <CardArt art={c.art} name={c.card} height={cardW / CARD_ASPECT} radius={10} bare />
          </div>
        ))}
      </div>
    </Frame>
  );
};

const Strengths: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Foot />} justify="space-evenly">
    {piece.strengths.map((s, i) => (
      <Point key={s.title} n={i + 1} title={s.title} body={s.body} accent={accent} size={33} />
    ))}
  </Frame>
);

const Weaknesses: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Foot />} justify="space-between">
    <div style={{ display: "flex", flexDirection: "column", gap: 46 }}>
      {piece.weaknesses.map((w, i) => (
        <Point key={w.title} n={i + 1} title={w.title} body={w.body} accent={accent} size={35} />
      ))}
    </div>
    <div style={{ display: "flex", gap: 20 }}>
      <CardArt art={piece.champion.art} name={piece.champion.card} height={300} />
      <div style={{ flex: 1, minWidth: 0, padding: 26, borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
        <GroupHeading accent={accent}>Chosen champion</GroupHeading>
        <div style={{ fontSize: 32, fontWeight: 800, color: INK, marginBottom: 10 }}>{piece.champion.card}</div>
        <div style={{ fontSize: 24, fontWeight: 500, color: INK_2, lineHeight: 1.3, fontStyle: "italic" }}>
          {piece.champion.text}
        </div>
      </div>
    </div>
  </Frame>
);

const Battlefields: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => (
  <Frame
    head={<Head eyebrow="Battlefields" title="Which one, and when" accent={accent} size={66} />}
    footer={<Foot />}
    justify="space-evenly"
  >
    {/* Direct children of the justified column, so space-evenly spreads the
        three rows down the slide instead of centring one wrapper. */}
    {piece.battlefields.map((b) => (
      <div key={b.card} style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        <BattlefieldArt art={b.art} name={b.card} height={172} rotate={!b.landscape} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
            <div style={{ fontSize: 34, fontWeight: 800, color: INK }}>{b.card}</div>
            {b.role ? (
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 3, color: accent }}>
                {b.role.toUpperCase()}
              </div>
            ) : null}
          </div>
          <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, lineHeight: 1.32, marginTop: 8 }}>{b.note}</div>
        </div>
      </div>
    ))}
  </Frame>
);

const Groups: React.FC<{
  piece: First40Piece;
  accent: string;
  slide: F40SlideId;
  eyebrow?: string;
  title?: string;
}> = ({ piece, accent, slide, eyebrow, title }) => {
  const groups = groupsForSlide(piece, slide);
  const hasHead = Boolean(eyebrow && title);
  // Measure and shrink rather than trusting fixed sizes: how much copy a group
  // carries varies per deck, and the overflow lands on the lockup where it is
  // easy to miss.
  const { artHeight, bodySize } = fitGroups(groups, {
    width: CAROUSEL_W - PAD * 2,
    available: CAROUSEL_H - PAD * 2 - (hasHead ? HEAD_HEIGHT : 0) - FOOT_HEIGHT,
    maxArt: groups.length > 1 ? 250 : 380,
    maxBody: groups.length > 1 ? 25 : 30,
  });
  return (
    <Frame
      head={hasHead ? <Head eyebrow={eyebrow as string} title={title as string} accent={accent} size={62} /> : undefined}
      footer={<Foot />}
      justify="space-evenly"
    >
      {groups.map((g) => (
        <GroupBlock key={g.title} group={g} accent={accent} artHeight={artHeight} bodySize={bodySize} />
      ))}
    </Frame>
  );
};

const List: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => {
  const groups = piece.list;
  const rows = (g: (typeof groups)[number]) => g.cards.length + 2;
  const total = groups.reduce((t, g) => t + rows(g), 0);
  const left: typeof groups = [];
  const right: typeof groups = [];
  let acc = 0;
  for (const g of groups) {
    (acc < total / 2 ? left : right).push(g);
    acc += rows(g);
  }
  const Column: React.FC<{ groups: typeof left; extra?: React.ReactNode }> = ({ groups, extra }) => (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
      {groups.map((g) => (
        <div key={g.group}>
          <GroupHeading count={g.cards.reduce((t, c) => t + c.qty, 0)} accent={accent}>
            {g.group}
          </GroupHeading>
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {g.cards.map((c) => (
              <ListRow key={c.card} card={c} size={27} accent={accent} />
            ))}
          </div>
        </div>
      ))}
      {extra}
    </div>
  );
  const side = (
    <>
      <div>
        <GroupHeading accent={accent}>Champion</GroupHeading>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 27, fontWeight: 500, color: INK }}>
          <div style={{ fontSize: 27, fontWeight: 800, color: accent, width: 30, flex: "none" }}>1</div>
          <Pip value={piece.champion.energy} size={31} accent={accent} />
          <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {piece.champion.card}
          </span>
        </div>
      </div>
      <div>
        <GroupHeading accent={accent}>Battlefields</GroupHeading>
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {piece.battlefields.map((b) => (
            <div key={b.card} style={{ fontSize: 27, fontWeight: 500, color: INK }}>
              {b.card}
            </div>
          ))}
        </div>
      </div>
      <div>
        <GroupHeading accent={accent}>Runes</GroupHeading>
        <div style={{ display: "flex", gap: 22 }}>
          {piece.runes.map(([domain, count]) => (
            <div key={domain} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <div style={{ fontSize: 36, fontWeight: 800, color: accent }}>{count}</div>
              <div style={{ fontSize: 25, fontWeight: 500, color: INK }}>{domain}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
  return (
    <Frame
      head={<Head eyebrow="The list" title={`${piece.mainCount} + your champion`} accent={accent} size={58} />}
      footer={<Foot />}
    >
      <div style={{ display: "flex", gap: 32, flex: 1, minHeight: 0 }}>
        <Column groups={left} />
        <Column groups={right} extra={side} />
      </div>
    </Frame>
  );
};

/**
 * The visual decklist: the whole 40 as card scans, the way the video's deck
 * plate shows it. The text list slide says what the cards ARE; this one shows
 * what the deck LOOKS like, which is the version people screenshot.
 */
const VisualList: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => {
  const main = piece.list.flatMap((g) => g.cards);
  const cols = visualColumns(main.length);
  const gap = 10;
  const gridWidth = CAROUSEL_W - PAD * 2;
  const cardW = (gridWidth - gap * (cols - 1)) / cols;
  const cardH = cardW / CARD_ASPECT;

  /** A card scan with the video's big white quantity overlay. */
  const GridCard: React.FC<{ card: F40Card }> = ({ card }) => (
    <div style={{ position: "relative", width: cardW, height: cardH }}>
      <CardArt art={card.art} name={card.card} height={cardH} radius={8} bare />
      <div
        style={{
          position: "absolute",
          top: cardH * 0.12,
          left: 0,
          width: "100%",
          textAlign: "center",
          fontSize: cardW * 0.5,
          fontWeight: 800,
          color: "#ffffff",
          lineHeight: 1,
          // A hard shadow rather than a plate, so the art stays visible under it.
          textShadow: "0 4px 14px rgba(0,0,0,0.85), 0 0 4px rgba(0,0,0,0.9)",
        }}
      >
        {card.qty}
      </div>
    </div>
  );

  return (
    <Frame
      head={<Head eyebrow="The list" title="Every card, on one screen" accent={accent} size={56} />}
      footer={<Foot />}
      justify="space-evenly"
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap, width: gridWidth }}>
        {main.map((c) => (
          <GridCard key={c.card} card={c} />
        ))}
      </div>
      {/* Champion, battlefields and runes on one baseline. Battlefields run
          across rather than stacked: they are landscape cards, so a column of
          them shrank each to an unreadable sliver. */}
      <div style={{ display: "flex", gap: 30, alignItems: "flex-start" }}>
        <div>
          <GroupHeading accent={accent}>Champion</GroupHeading>
          <CardArt art={piece.champion.art} name={piece.champion.card} height={cardH * 0.92} radius={8} bare />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <GroupHeading accent={accent}>Battlefields</GroupHeading>
          <div style={{ display: "flex", gap: 12 }}>
            {piece.battlefields.map((b) => (
              <div key={b.card} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <BattlefieldArt art={b.art} name={b.card} height={cardH * 0.4} bare rotate={!b.landscape} />
                <div style={{ fontSize: 19, fontWeight: 500, color: INK_2, lineHeight: 1.15, maxWidth: cardH * 0.4 * (1039 / 744) }}>
                  {b.card}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <GroupHeading accent={accent}>Runes</GroupHeading>
          {/* The official domain icon rather than the domain's name: the icon
              is what a player reads off a real rune, and it keeps the block
              narrow whatever the domain is called. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {piece.runes.map(([domain, count]) => (
              <div key={domain} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ fontSize: 46, fontWeight: 800, color: accent, lineHeight: 1 }}>{count}</div>
                <Img
                  src={staticFile(`brand/runes/${domain.toLowerCase()}.png`)}
                  style={{ height: 46, width: 46 }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
};

const Maybeboard: React.FC<{ piece: First40Piece; accent: string }> = ({ piece, accent }) => (
  <Frame
    head={<Head eyebrow="Considered, then cut" title="The maybeboard" accent={accent} size={66} />}
    footer={<Foot />}
    justify="space-evenly"
  >
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      {piece.maybeboard.map((c) => (
        <div key={c.card} style={{ display: "flex", gap: 26, alignItems: "center" }}>
          <CardArt art={c.art} name={c.card} height={300} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Pip value={c.energy} size={38} accent={accent} />
              <div style={{ fontSize: 34, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{c.card}</div>
            </div>
            <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginTop: 12 }}>{c.note}</div>
          </div>
        </div>
      ))}
    </div>
  </Frame>
);

// The outro footer names the set, read off the legend's card id so a Radiance
// deck does not ship stamped Vendetta (which it did, 2026-10-11).
const SET_NAMES: Record<string, string> = {
  OGN: "Origins",
  OGS: "Origins",
  SFD: "Spiritforged",
  UNL: "Unleashed",
  VEN: "Vendetta",
  RAD: "Radiance",
};
const setNameFor = (piece: First40Piece): string => SET_NAMES[(piece.legend.cardId ?? "").slice(0, 3)] ?? "Vendetta";

const Outro: React.FC<{ piece: First40Piece }> = ({ piece }) => (
  <Frame justify="center">
    <div style={{ fontSize: 46, fontWeight: 800, color: INK, lineHeight: 1.26 }}>
      {piece.question ?? `That's ${piece.name}, ${piece.epithet}. 40 cards, ready for release day.`}
    </div>
    <div style={{ marginTop: 74, display: "flex", flexDirection: "column", gap: 14 }}>
      <Wordmark size={28} />
      <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, lineHeight: 1.35 }}>
        Full breakdown on the channel · follow for the rest of the First 40 series
      </div>
      <div style={{ fontSize: 22, fontWeight: 500, color: MUTED, marginTop: 8 }}>First 40 · Riftbound: {setNameFor(piece)}</div>
    </div>
  </Frame>
);

// ── Composition ─────────────────────────────────────────────────────────────

export interface First40Props {
  slug: string;
  slide: F40SlideId;
  /** false renders the slide on a transparent canvas for compositing. */
  background?: boolean;
}

export const First40Carousel: React.FC<First40Props> = ({ slug, slide, background = true }) => {
  const piece = F40_PIECES_BY_SLUG[slug];
  if (!piece) throw new Error(`no built First 40 piece for "${slug}" — run npm run f40:build`);
  // One green for every deck in the series, rather than the deck's own domain
  // colour: the reference design treats First 40 as a single recognisable
  // format and lets the card art supply the variety.
  const accent = F40_GREEN;

  return (
    <BackgroundContext.Provider value={background}>
      <Slide piece={piece} accent={accent} slide={slide} />
    </BackgroundContext.Provider>
  );
};

const Slide: React.FC<{ piece: First40Piece; accent: string; slide: F40SlideId }> = ({ piece, accent, slide }) => {
  if (slide === "cover") return <Cover piece={piece} />;
  if (slide === "identity") return <Identity piece={piece} accent={accent} />;
  if (slide === "deck-rest") return <DeckRest piece={piece} accent={accent} />;
  if (slide === "strengths") return <Strengths piece={piece} accent={accent} />;
  if (slide === "weaknesses") return <Weaknesses piece={piece} accent={accent} />;
  if (slide === "battlefields") return <Battlefields piece={piece} accent={accent} />;
  if (slide === "list") return <List piece={piece} accent={accent} />;
  if (slide === "list-visual") return <VisualList piece={piece} accent={accent} />;
  if (slide === "maybeboard") return <Maybeboard piece={piece} accent={accent} />;
  if (slide === "outro") return <Outro piece={piece} />;
  if (slide.startsWith("core-")) {
    return <Groups piece={piece} accent={accent} slide={slide} eyebrow="Core cards" title="The pieces it's built on" />;
  }
  if (slide.startsWith("deck-")) {
    return <Groups piece={piece} accent={accent} slide={slide} />;
  }
  throw new Error(`unknown First 40 slide "${slide}"`);
};

export type { F40Card };
