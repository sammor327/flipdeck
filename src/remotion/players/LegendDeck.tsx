// One carousel slide per Best Of race winner: the decklist they registered on
// the legend, under the event and their headshot. Same plates and type as the
// cards; the card grid borrows the First 40 visual-list grammar (every card
// as a scan with a big quantity over it) because that slide was the one
// interior slide of those carousels that measurably lifted engagement.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { BAD, INK, INK_2, MUTED, TES_BLUE, VIDEO_FONT } from "../../lib/social/tokens";
import { CARD_ASPECT } from "../../lib/decks/first40-shape";
import type { LegendDeck, LegendDeckCard, LegendRunRound } from "../../lib/players/legend-shape";
import { BattlefieldArt, CardArt, DOMAIN_COLOR } from "../decks/ui";
import "./fonts";
import { LEGEND_CARDS_BY_SLUG } from "./legends.generated";
import { PhotoDisc } from "./LegendCard";
import { CND, condensed, DARK, Disc, display, GRADIENT, GREEN, heavyShadow, ordinal, OUTLINE, shadow, textWidth } from "./PlayerCard";

/** The six domains the official rune glyphs exist for (public/brand/runes/). */
const RUNE_DOMAINS = ["Body", "Calm", "Chaos", "Fury", "Mind", "Order"];

/** One domain's rune glyph and count, the deck-tech plate's treatment. */
const RuneIcon: React.FC<{ domain: string; qty: number; size?: number }> = ({ domain, qty, size = 46 }) => {
  const known = RUNE_DOMAINS.find((d) => d.toLowerCase() === domain.toLowerCase());
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {known ? (
        <Img
          src={staticFile(`brand/runes/${known.toLowerCase()}.png`)}
          style={{ width: size, height: size, maxWidth: "none", flex: "none", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" }}
        />
      ) : (
        <div style={{ width: size - 2, height: size - 2, borderRadius: 999, backgroundColor: DOMAIN_COLOR[domain] ?? MUTED }} />
      )}
      <div style={{ fontSize: Math.round(size * 0.7), fontWeight: 800, color: INK, lineHeight: 1, textShadow: shadow, fontVariantNumeric: "tabular-nums" }}>
        {qty}
      </div>
    </div>
  );
};

const RESULT_RING: Record<LegendRunRound["result"], string> = { win: GREEN, loss: BAD, draw: TES_BLUE, bye: "#5a5a5a", unknown: "#5a5a5a" };

/** Sets with a plate and a logo under public/brand/sets/ (Sam, 2026-10-12),
 * with how much to darken each plate: Spiritforged's is near-white petals on
 * cream and needs more than the others for white type to read. */
export const SET_PLATES = new Map<string, number>([
  ["origins", 0.45],
  ["spiritforged", 0.66],
  ["unleashed", 0.45],
  ["vendetta", 0.45],
]);

/**
 * The pilot's run along the bottom: a rule with one dot per round in the
 * style of the race card's timeline, the opponent's legend inside each dot,
 * the ring saying how it went (green win, red loss, blue draw, grey bye), a
 * break between Day 1 and Day 2.
 */
export const Run: React.FC<{ run: LegendRunRound[]; left: number; width: number; y: number }> = ({ run, left, width, y }) => {
  const n = run.length;
  if (n === 0) return null;
  const dot = n > 14 ? 44 : 50;
  const dayBreak = run.findIndex((r) => r.round === 9);
  const gaps = n - 1 + (dayBreak > 0 ? 0.6 : 0);
  const pitch = gaps > 0 ? (width - dot) / gaps : 0;
  const xs = run.map((r, i) => left + dot / 2 + pitch * (i + (dayBreak > 0 && i >= dayBreak ? 0.6 : 0)));
  return (
    <>
      <div style={{ position: "absolute", left: xs[0], top: y - 2, width: xs[n - 1] - xs[0], height: 5, backgroundColor: GREEN }} />
      {dayBreak > 0 ? (
        <div
          style={{
            position: "absolute",
            left: (xs[dayBreak - 1] + xs[dayBreak]) / 2 - 1,
            top: y - 20,
            width: 3,
            height: 40,
            backgroundColor: GREEN,
          }}
        />
      ) : null}
      {run.map((r, i) => (
        <div key={r.round} style={{ position: "absolute", left: xs[i] - dot / 2, top: y - dot / 2, width: dot }}>
          <div style={{ width: dot, height: dot, borderRadius: 999, padding: 3, background: RESULT_RING[r.result] }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 999,
                overflow: "hidden",
                backgroundColor: "#141414",
                border: `2px solid ${OUTLINE}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {r.opponent?.art ? (
                <Img src={staticFile(`players/legends/${r.opponent.art}`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div style={{ fontSize: dot * 0.26, fontWeight: 800, color: INK_2, letterSpacing: 1 }}>{r.result === "bye" ? "BYE" : "?"}</div>
              )}
            </div>
          </div>
          {/* The round number, in the result's colour: the ring already says
              how it went, the number says when. */}
          <div
            style={{
              marginTop: 6,
              textAlign: "center",
              fontSize: 15,
              fontWeight: 800,
              color: r.result === "bye" || r.result === "unknown" ? MUTED : RESULT_RING[r.result],
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
              // The glow plate is green too; without this a round-one win disappears into it.
              textShadow: "0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.9)",
            }}
          >
            {r.round}
          </div>
        </div>
      ))}
    </>
  );
};

export const DECK_W = 1080;
export const DECK_H = 1350;
const PAD = 60;
const GAP = 8;
const GRID_TOP = 236;
/** The grid may use this much height; battlefields, sideboard and the run take the rest. */
const GRID_MAX_H = 690;

/**
 * A registered list is 15 to 25 distinct cards with quantities, not 40 cards,
 * so the grid picks the fewest columns whose rows still fit the budget: a
 * 17-card list gets six big scans across, a 25-card list seven smaller ones.
 */
function gridFor(count: number, width: number) {
  for (const cols of [4, 5, 6, 7, 8]) {
    const cardW = (width - GAP * (cols - 1)) / cols;
    const cardH = cardW / CARD_ASPECT;
    const rows = Math.ceil(count / cols);
    const h = rows * cardH + (rows - 1) * GAP;
    if (h <= GRID_MAX_H || cols === 8) return { cols, cardW, cardH, rows, h };
  }
  throw new Error("unreachable");
}

const GridCard: React.FC<{ card: LegendDeckCard; w: number; h: number; champion?: boolean }> = ({ card, w, h, champion = false }) => (
  <div style={{ position: "relative", width: w, height: h, flex: "none" }}>
    <CardArt art={card.art} name={card.card} height={h} radius={8} bare />
    {champion ? (
      <div style={{ position: "absolute", inset: 0, borderRadius: 8, boxShadow: `inset 0 0 0 3px ${GREEN}` }} />
    ) : null}
    {card.qty > 1 || !champion ? (
      <div
        style={{
          position: "absolute",
          top: h * 0.1,
          left: 0,
          width: "100%",
          textAlign: "center",
          fontSize: w * 0.5,
          fontWeight: 800,
          color: INK,
          lineHeight: 1,
          textShadow: "0 4px 14px rgba(0,0,0,0.85), 0 0 4px rgba(0,0,0,0.9)",
        }}
      >
        {card.qty}
      </div>
    ) : null}
  </div>
);

export interface LegendDeckProps {
  slug: string;
  event: string;
  /** false renders on a transparent canvas for compositing. */
  background?: boolean;
}

export const LegendDeckSlide: React.FC<LegendDeckProps> = ({ slug, event, background = true }) => {
  const legend = LEGEND_CARDS_BY_SLUG[slug];
  const deck: LegendDeck | undefined = legend?.decks.find((d) => d.event === event);
  if (!legend || !deck) throw new Error(`no built decklist for ${slug} at ${event} — run npm run legendcard:build`);

  const gridW = DECK_W - PAD * 2;
  const cards: { card: LegendDeckCard; champion: boolean }[] = [
    ...(deck.champion ? [{ card: deck.champion, champion: true }] : []),
    ...deck.main.map((card) => ({ card, champion: false })),
  ];
  const grid = gridFor(cards.length, gridW);
  const { cardW, cardH } = grid;
  const gridTop = GRID_TOP;
  const bandTop = gridTop + grid.h + 26;
  const sideTop = bandTop + 150 + 18;
  const sideH = 104;
  const sideW = sideH * CARD_ASPECT;
  const runY = DECK_H - 92;

  const tag = deck.tag.toUpperCase();
  const tagSize = Math.min(60, Math.floor(620 / (textWidth(tag) * CND * 1.04)));
  const line = `${deck.rank}${ordinal(deck.rank)} · ${deck.eventName.toUpperCase()} · ${deck.record}`;

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: background ? "#0d0d0d" : "transparent" }}>
      {background ? (
        <>
          {/* The set's own plate when Sam has made one, the arrow plate otherwise. */}
          <AbsoluteFill>
            <Img
              src={staticFile(deck.set && SET_PLATES.has(deck.set) ? `brand/sets/background-${deck.set}.png` : "brand/players/background.png")}
              style={{ width: "100%", height: "100%" }}
            />
          </AbsoluteFill>
          <AbsoluteFill style={{ backgroundColor: `rgba(${DARK},${(deck.set && SET_PLATES.get(deck.set)) ?? 0.45})` }} />
          <AbsoluteFill>
            <Img src={staticFile("brand/players/foreground.png")} style={{ width: "100%", height: "100%" }} />
          </AbsoluteFill>
        </>
      ) : null}

      {/* Pilot, event, result. */}
      <div style={{ position: "absolute", left: PAD, top: 58, display: "flex", alignItems: "center", gap: 26, width: DECK_W - PAD * 2 }}>
        <PhotoDisc file={deck.headshot} size={140} crowned={deck.rank === 1} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...condensed("left"), ...display, fontSize: tagSize, color: INK, textShadow: heavyShadow }}>{tag}</div>
          <div style={{ marginTop: 10, ...condensed("left"), ...display, fontSize: 27, color: GREEN, textShadow: shadow }}>{line}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flex: "none" }}>
          <Disc art={legend.portrait} champion={legend.champion} size={110} ring={GRADIENT} ringWidth={4} />
          <div style={{ ...condensed("center"), ...display, fontSize: 16, color: INK_2, whiteSpace: "nowrap" }}>{legend.legend}</div>
        </div>
      </div>

      {/* The list: champion first, then the 39. */}
      <div style={{ position: "absolute", left: PAD, top: gridTop, width: gridW, display: "flex", flexWrap: "wrap", gap: GAP }}>
        {cards.map(({ card, champion }, i) => (
          <GridCard key={`${card.card}-${i}`} card={card} w={cardW} h={cardH} champion={champion} />
        ))}
      </div>

      {/* Battlefields and runes. */}
      <div style={{ position: "absolute", left: PAD, top: bandTop, width: gridW, display: "flex", alignItems: "flex-start", gap: 28 }}>
        <div style={{ display: "flex", gap: 12 }}>
          {deck.battlefields.map((b) => (
            <div key={b.card} style={{ display: "flex", flexDirection: "column", gap: 6, width: Math.round(108 * (1039 / 744)) }}>
              <BattlefieldArt art={b.art} name={b.card} height={108} bare rotate={!b.landscape} />
              <div style={{ fontSize: 15, fontWeight: 500, color: INK_2, lineHeight: 1.15 }}>{b.card}</div>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 26, paddingTop: 30 }}>
          {deck.runes.map((r) => (
            <RuneIcon key={r.domain} domain={r.domain} qty={r.qty} />
          ))}
        </div>
      </div>

      {/* The sideboard, small, so the whole registration is on the slide. */}
      {deck.sideboard.length ? (
        <div style={{ position: "absolute", left: PAD, top: sideTop, width: gridW, display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ ...condensed("left"), ...display, fontSize: 18, color: INK_2, marginRight: 10 }}>Side</div>
          {deck.sideboard.map((card, i) => (
            <GridCard key={`${card.card}-${i}`} card={card} w={sideW} h={sideH} />
          ))}
        </div>
      ) : null}
      {/* The set the event was played in, right of the sideboard. */}
      {deck.set && SET_PLATES.has(deck.set) ? (
        <Img
          src={staticFile(`brand/sets/logo-${deck.set}.png`)}
          style={{
            position: "absolute",
            right: PAD,
            top: sideTop + sideH / 2 - 60,
            height: 120,
            filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.7))",
          }}
        />
      ) : null}

      {/* The Swiss run along the bottom. */}
      <div style={{ position: "absolute", left: PAD, top: runY - 11, ...condensed("left"), ...display, fontSize: 18, color: INK_2 }}>Run</div>
      <Run run={deck.run} left={PAD + 70} width={gridW - 70} y={runY} />
    </AbsoluteFill>
  );
};
