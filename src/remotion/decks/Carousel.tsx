// The Instagram carousel: eleven 1080×1350 slides per deck, rendered as stills.
//
// This is a beginner's guide, not a meta report — there are no win rates or
// field shares anywhere in it. Slide order is a teaching order: what the deck
// is, what your legend does, how it wins, how fast it is, the cards that carry
// it, the list, the pieces around the list, the vocabulary, the cost, and what
// to do in your first game. Each slide is self-contained, because a viewer can
// enter the carousel at any index.
import React from "react";
import { AbsoluteFill } from "remotion";
import "../fonts";
import type { BeginnerPiece } from "../../lib/decks/shape";
import { averageCost } from "../../lib/decks/shape";
import { INK, INK_2, MUTED, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import { PIECE_BY_SLUG } from "./pieces.generated";
import { CAROUSEL_H, CAROUSEL_W, SLIDES, type SlideId } from "./timeline";
import {
  accentOf,
  Backdrop,
  Badge,
  CardArt,
  Credit,
  Curve,
  DomainChips,
  GroupHeading,
  HAIRLINE,
  Head,
  KeywordRow,
  ListRow,
  money,
  PANEL,
  Pip,
  RulesPlate,
  Step,
  Wordmark,
} from "./ui";

const PAD = 76;

/**
 * `justify` decides where a slide's leftover height goes. Slides whose content
 * is shorter than the frame push their tail block to the foot; dense slides
 * start at the top and let the remainder fall to the footer.
 */
const Frame: React.FC<{
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrim?: number;
  justify?: React.CSSProperties["justifyContent"];
}> = ({ children, footer, scrim, justify = "flex-start" }) => (
  <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
    <Backdrop width={CAROUSEL_W} height={CAROUSEL_H} scrim={scrim} />
    <AbsoluteFill style={{ padding: PAD, display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: justify }}>
        {children}
      </div>
      {footer ? <div style={{ paddingTop: 26 }}>{footer}</div> : null}
    </AbsoluteFill>
  </AbsoluteFill>
);

const SwipeCue: React.FC<{ accent: string }> = ({ accent }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 800, letterSpacing: 6, color: accent }}>
    SWIPE
    <svg width={34} height={20} viewBox="0 0 34 20" fill="none">
      <path d="M2 10h28M22 2l8 8-8 8" stroke={accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

// ── Slides ──────────────────────────────────────────────────────────────────

const Cover: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame
    scrim={0.62}
    justify="space-between"
    footer={
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Wordmark />
        <SwipeCue accent={accent} />
      </div>
    }
  >
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <Badge text="BEGINNER'S GUIDE" color={accent} size={30} />
      <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 0.92, letterSpacing: -2 }}>{piece.name}</div>
      <DomainChips domains={piece.domains} size={30} />
    </div>
    <div style={{ display: "flex", alignItems: "flex-end", gap: 36 }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 26 }}>
        {piece.tagline ? (
          <div style={{ fontSize: 44, fontWeight: 800, color: INK, lineHeight: 1.2 }}>{piece.tagline}</div>
        ) : null}
        <div style={{ display: "flex", gap: 30 }}>
          {piece.difficulty ? (
            <div>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: MUTED }}>DIFFICULTY</div>
              <div style={{ fontSize: 54, fontWeight: 800, color: accent }}>{piece.difficulty}</div>
            </div>
          ) : null}
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: MUTED }}>COST TO BUILD</div>
            <div style={{ fontSize: 54, fontWeight: 800, color: accent }}>{money(piece.price.total)}</div>
          </div>
        </div>
      </div>
      <CardArt art={piece.legend.art} name={piece.legend.card} height={480} />
    </div>
  </Frame>
);

const Legend: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Credit />}>
    <Head eyebrow="Your legend" title={piece.legend.card} accent={accent} size={58} />
    <div style={{ display: "flex", gap: 34, flex: 1, minHeight: 0, alignItems: "center" }}>
      <CardArt art={piece.legend.art} name={piece.legend.card} height={700} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 24 }}>
        {piece.legend.text ? <RulesPlate text={piece.legend.text} size={26} /> : null}
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: MUTED }}>WHAT THAT MEANS</div>
        <div style={{ fontSize: 34, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{piece.legendPlain}</div>
      </div>
    </div>
  </Frame>
);

const Plan: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Credit />} justify="space-between">
    <Head eyebrow="How it wins" title={`Playing ${piece.name}, in three steps`} accent={accent} size={56} />
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      {piece.plan.map((step, i) => (
        <Step key={step} n={i + 1} accent={accent} size={36}>
          {step}
        </Step>
      ))}
    </div>
    <div />
  </Frame>
);

const CurveSlide: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => {
  const main = piece.list.flatMap((g) => g.cards);
  const avg = averageCost(main);
  const cheap = piece.curve.filter((b) => b.cost <= 2).reduce((t, b) => t + b.cards, 0);
  return (
    <Frame footer={<Credit />} justify="space-between">
      <Head eyebrow="How fast is it?" title="What the deck costs to cast" accent={accent} size={56} />
      <Curve buckets={piece.curve} accent={accent} height={420} />
      <div style={{ display: "flex", gap: 22 }}>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: MUTED }}>AVERAGE COST</div>
          <div style={{ fontSize: 60, fontWeight: 800, color: accent }}>{avg.toFixed(1)}</div>
        </div>
        <div style={{ flex: 2, padding: 28, borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: MUTED }}>WHAT THAT MEANS</div>
          <div style={{ fontSize: 30, fontWeight: 500, color: INK, lineHeight: 1.3, marginTop: 8 }}>
            {cheap} of the {piece.mainCount} cards cost 2 or less, so you should have something to do on almost every
            early turn.
          </div>
        </div>
      </div>
    </Frame>
  );
};

const Keys: React.FC<{ piece: BeginnerPiece; accent: string; from: number }> = ({ piece, accent, from }) => (
  <Frame
    footer={
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Credit />
        <SwipeCue accent={accent} />
      </div>
    }
  >
    <Head
      eyebrow={from === 0 ? "Cards that carry it" : "Cards that carry it, cont."}
      title={from === 0 ? "Know these four" : "And these two"}
      accent={accent}
      size={62}
    />
    <div style={{ display: "flex", flexDirection: "column", gap: 30, flex: 1, minHeight: 0, justifyContent: "center" }}>
      {piece.keyCards.slice(from, from + 2).map((c) => (
        <div key={c.card} style={{ display: "flex", gap: 28, alignItems: "center" }}>
          <CardArt art={c.art} name={c.card} height={330} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Pip value={c.energy} size={40} accent={accent} />
              <div style={{ fontSize: 36, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{c.card}</div>
            </div>
            <div style={{ display: "flex", gap: 18, marginTop: 12, fontSize: 24, fontWeight: 800, letterSpacing: 3, color: MUTED }}>
              <span>{c.qty}× IN THE DECK</span>
              {c.each != null ? <span style={{ color: accent }}>{money(c.each)} EACH</span> : null}
            </div>
            {c.note ? (
              <div style={{ fontSize: 30, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginTop: 14 }}>{c.note}</div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  </Frame>
);

const List: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => {
  // Two columns balanced by row count, not by group count — the Spell group is
  // usually twice the size of every other and would otherwise stack.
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
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 22 }}>
      {groups.map((g) => (
        <div key={g.group}>
          <GroupHeading count={g.cards.reduce((t, c) => t + c.qty, 0)} accent={accent}>
            {g.group}
          </GroupHeading>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {g.cards.map((c) => (
              <ListRow key={c.card} card={c} size={28} accent={accent} />
            ))}
          </div>
        </div>
      ))}
      {extra}
    </div>
  );
  return (
    <Frame footer={<Credit />}>
      <Head eyebrow="The full list" title={`${piece.mainCount} cards`} accent={accent} size={62} />
      <div style={{ display: "flex", gap: 34, flex: 1, minHeight: 0 }}>
        <Column groups={left} />
        <Column
          groups={right}
          extra={
            piece.sideboard.length ? (
              <div>
                <GroupHeading count={piece.sideboard.reduce((t, c) => t + c.qty, 0)} accent={accent}>
                  Sideboard
                </GroupHeading>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {piece.sideboard.map((c) => (
                    <ListRow key={c.card} card={c} size={28} accent={accent} />
                  ))}
                </div>
              </div>
            ) : null
          }
        />
      </div>
    </Frame>
  );
};

const Support: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Credit />} justify="space-between">
    <Head eyebrow="The rest of the kit" title="Champion, battlefields, runes" accent={accent} size={56} />
    <div style={{ display: "flex", gap: 30 }}>
      <CardArt art={piece.champion.art} name={piece.champion.card} height={400} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <GroupHeading accent={accent}>Champion</GroupHeading>
        <div style={{ fontSize: 34, fontWeight: 800, color: INK, marginBottom: 12 }}>{piece.champion.card}</div>
        {piece.champion.text ? <RulesPlate text={piece.champion.text} size={24} /> : null}
      </div>
    </div>
    <div style={{ display: "flex", gap: 22 }}>
      <div style={{ flex: 2, padding: 28, borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
        <GroupHeading accent={accent}>Battlefields</GroupHeading>
        {piece.battlefields.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {piece.battlefields.map((b) => (
              <div key={b.card}>
                <div style={{ fontSize: 29, fontWeight: 800, color: INK }}>{b.card}</div>
                <div style={{ fontSize: 24, fontWeight: 500, color: INK_2, lineHeight: 1.26 }}>{b.text}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 28, fontWeight: 500, color: MUTED, lineHeight: 1.3 }}>
            Not listed on this build. Pick three that suit the plan.
          </div>
        )}
      </div>
      <div style={{ flex: 1, padding: 28, borderRadius: 22, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
        <GroupHeading accent={accent}>Runes</GroupHeading>
        {piece.runes.map(([domain, count]) => (
          <div key={domain} style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 6 }}>
            <div style={{ fontSize: 46, fontWeight: 800, color: accent }}>{count}</div>
            <div style={{ fontSize: 28, fontWeight: 500, color: INK }}>{domain}</div>
          </div>
        ))}
        <div style={{ fontSize: 23, fontWeight: 500, color: MUTED, lineHeight: 1.3, marginTop: 10 }}>
          Runes are your Energy. Turn one sideways to pay for a card.
        </div>
      </div>
    </div>
  </Frame>
);

const Keywords: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Credit />}>
    <Head eyebrow="Words on the cards" title="What they actually mean" accent={accent} size={58} />
    {/* Spread rather than stacked: a deck with six keywords would otherwise
        leave the bottom third of the slide empty. */}
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, minHeight: 0 }}>
      {piece.keywords.slice(0, 8).map((k) => (
        <KeywordRow key={k.term} term={k.term} plain={k.plain} reminder={k.reminder} accent={accent} size={27} />
      ))}
    </div>
  </Frame>
);

const Price: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame footer={<Credit />} justify="space-between">
    <Head eyebrow="Cost to build" title="Cheapest printing, every card" accent={accent} size={56} />
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
        <div style={{ fontSize: 160, fontWeight: 800, lineHeight: 1, color: accent }}>{money(piece.price.total)}</div>
        <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, lineHeight: 1.4 }}>
          deck {money(piece.price.main)}
          <br />
          sideboard {money(piece.price.sideboard)}
          <br />
          legend + champion + battlefields {money(piece.price.fixtures)}
        </div>
      </div>
      <div style={{ padding: 34, borderRadius: 24, border: `2px solid ${HAIRLINE}`, backgroundColor: PANEL }}>
        <GroupHeading accent={accent}>Where the money goes</GroupHeading>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 12 }}>
          {piece.price.topCards.map((c) => (
            <div key={c.card} style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ fontSize: 30, fontWeight: 500, color: INK, width: 400, flex: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {c.qty}× {c.card}
              </div>
              <div style={{ flex: 1, height: 22, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${(c.line / piece.price.topCards[0].line) * 100}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: accent,
                  }}
                />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: INK, width: 116, textAlign: "right", flex: "none" }}>
                {money(c.line)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    <div />
  </Frame>
);

const Tips: React.FC<{ piece: BeginnerPiece; accent: string }> = ({ piece, accent }) => (
  <Frame scrim={0.62} footer={<Credit />} justify="space-between">
    <Head eyebrow="Your first game" title="Three things to remember" accent={accent} size={58} />
    <div style={{ display: "flex", flexDirection: "column", gap: 38 }}>
      {piece.tips.map((tip, i) => (
        <Step key={tip} n={i + 1} accent={accent} size={34}>
          {tip}
        </Step>
      ))}
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
      <Wordmark size={30} />
      <div style={{ fontSize: 28, fontWeight: 500, color: INK_2 }}>Follow for the next deck guide</div>
    </div>
  </Frame>
);

// ── Composition ─────────────────────────────────────────────────────────────

export interface CarouselProps {
  slug: string;
  slide: SlideId;
}

export const DeckCarousel: React.FC<CarouselProps> = ({ slug, slide }) => {
  const piece = PIECE_BY_SLUG[slug];
  if (!piece) throw new Error(`no built deck guide for "${slug}" — run npm run decks:build`);
  const accent = accentOf(piece.domains);

  switch (slide) {
    case "cover":
      return <Cover piece={piece} accent={accent} />;
    case "legend":
      return <Legend piece={piece} accent={accent} />;
    case "plan":
      return <Plan piece={piece} accent={accent} />;
    case "curve":
      return <CurveSlide piece={piece} accent={accent} />;
    case "keys-1":
      return <Keys piece={piece} accent={accent} from={0} />;
    case "keys-2":
      return <Keys piece={piece} accent={accent} from={2} />;
    case "list":
      return <List piece={piece} accent={accent} />;
    case "support":
      return <Support piece={piece} accent={accent} />;
    case "keywords":
      return <Keywords piece={piece} accent={accent} />;
    case "price":
      return <Price piece={piece} accent={accent} />;
    case "tips":
      return <Tips piece={piece} accent={accent} />;
    default:
      throw new Error(`unknown slide "${slide}" (expected one of ${SLIDES.join(", ")})`);
  }
};
