// The tall (1080×1920) deck slide as a still, in the CORNER composition Sam
// chose from three candidates on 2026-10-12: bigger main deck cards, a bigger
// top bar, the pilot's full cut-out in the bottom-right instead of the circle,
// no battlefield names, the Swiss run across the slide and the battlefields
// under the OUT block. The list is diffed against the previous winner exactly
// as the animation does, so the still shows real marks. LegendEvolution.tsx
// animates the same geometry; keep the two in step.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { BAD, INK, INK_2, MUTED, VIDEO_FONT } from "../../lib/social/tokens";
import { CARD_ASPECT } from "../../lib/decks/first40-shape";
import type { LegendDeck, LegendDeckCard, TallVariant } from "../../lib/players/legend-shape";
import { BattlefieldArt, CardArt } from "../decks/ui";
import "./fonts";
import { LEGEND_CARDS_BY_SLUG } from "./legends.generated";
import { PhotoDisc } from "./LegendCard";
import { Run, SET_PLATES } from "./LegendDeck";
import { CND, condensed, DARK, display, GREEN, heavyShadow, ordinal, shadow, textWidth } from "./PlayerCard";

export const TALL_W = 1080;
export const TALL_H = 1920;
const AMBER = "#f5c518";
const RACE_H = 1350;

const ck = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const listOf = (d: LegendDeck) => [...(d.champion ? [d.champion] : []), ...d.main];

interface Layout {
  pad: number;
  cols: number;
  gridTop: number;
  railY: number;
  /** The OUT block's box: cards wrap inside it in rows. */
  out: { x: number; y: number; w: number; maxPerRow: number; cardW: number };
  pilot: { mode: "bleed" | "window"; x: number; y: number; w: number; h: number };
  /** When set, the battlefields leave the top bar for the bottom zone (under the
   *  OUT block) and the Swiss run crosses the slide at `runY`, above that zone. */
  bottom?: { runY: number; bfH: number };
}

function layoutFor(_v: TallVariant): Layout {
  // CORNER, Sam's pick (round 14). The top bar is tag, result, chips and the
  // rail; the grid runs to three rows; the Swiss run crosses the slide under
  // it; the bottom zone holds the OUT block and the battlefields on the left
  // and the pilot, large, on the right. LegendEvolution.tsx animates the same
  // geometry; keep the two in step.
  return {
    pad: 40,
    cols: 6,
    gridTop: 360,
    railY: 290,
    out: { x: 40, y: 1200, w: 580, maxPerRow: 5, cardW: 128 },
    pilot: { mode: "bleed", x: 620, y: 1200, w: 460, h: 720 },
    bottom: { runY: 1110, bfH: 128 },
  };
}

const Pill: React.FC<{ text: string; color: string; size?: number; dark?: boolean }> = ({ text, color, size = 20, dark = true }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      padding: `${Math.round(size * 0.32)}px ${Math.round(size * 0.65)}px ${Math.round(size * 0.26)}px`,
      borderRadius: 999,
      backgroundColor: color,
      color: dark ? "#07120a" : INK,
      fontSize: size,
      fontWeight: 800,
      letterSpacing: 2,
      lineHeight: 1,
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      boxShadow: "0 6px 16px rgba(0,0,0,0.5)",
    }}
  >
    {text}
  </div>
);

const Scan: React.FC<{ card: LegendDeckCard; w: number; h: number; edge?: string | null; glow?: boolean; dim?: boolean; pill?: { text: string; color: string; dark?: boolean } | null; showQty?: boolean }> = ({
  card,
  w,
  h,
  edge = null,
  glow = false,
  dim = false,
  pill = null,
  showQty = true,
}) => (
  <div style={{ position: "relative", width: w, height: h, flex: "none" }}>
    <div style={{ filter: dim ? "saturate(0.55) brightness(0.8)" : undefined }}>
      <CardArt art={card.art} name={card.card} height={h} radius={8} bare />
    </div>
    {edge ? (
      <div style={{ position: "absolute", inset: 0, borderRadius: 8, boxShadow: `inset 0 0 0 3px ${edge}${glow ? ", 0 0 24px 2px rgba(26,234,45,0.55)" : ""}` }} />
    ) : null}
    {showQty ? (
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
    {pill ? (
      <div style={{ position: "absolute", left: -6, top: -10 }}>
        <Pill text={pill.text} color={pill.color} dark={pill.dark} size={Math.max(14, Math.round(w * 0.13))} />
      </div>
    ) : null}
  </div>
);

export interface LegendDeckTallProps {
  slug: string;
  event: string;
  variant: TallVariant;
}

export const LegendDeckTall: React.FC<LegendDeckTallProps> = ({ slug, event, variant }) => {
  const legend = LEGEND_CARDS_BY_SLUG[slug];
  const index = legend?.decks.findIndex((d) => d.event === event) ?? -1;
  if (!legend || index < 0) throw new Error(`no built decklist for ${slug} at ${event} — run npm run legendcard:build`);
  const deck = legend.decks[index];
  const prev = index > 0 ? legend.decks[index - 1] : null;
  const L = layoutFor(variant);

  // The diff against the previous winner, as the animation computes it.
  const before = new Map(prev ? listOf(prev).map((c) => [ck(c.card), c]) : []);
  const cards = listOf(deck);
  const nowKeys = new Set(cards.map((c) => ck(c.card)));
  const removed = prev ? listOf(prev).filter((c) => !nowKeys.has(ck(c.card))) : [];
  const added = cards.filter((c) => prev && !before.has(ck(c.card))).length;
  const changed = cards.filter((c) => before.has(ck(c.card)) && (before.get(ck(c.card)) as LegendDeckCard).qty !== c.qty).length;
  const prevBf = new Set((prev?.battlefields ?? []).map((b) => ck(b.card)));
  const curBf = new Set(deck.battlefields.map((b) => ck(b.card)));

  const gridW = TALL_W - L.pad * 2;
  const gap = 8;
  // Columns are the variant's, but a long list (Barcelona's 21 cards) steps up a column
  // rather than running into the OUT block.
  const gridBudget = (L.bottom ? L.bottom.runY - 60 : L.out.y - 30) - L.gridTop;
  let cols = L.cols;
  for (; cols <= 8; cols++) {
    const w = (gridW - gap * (cols - 1)) / cols;
    const rows = Math.ceil(cards.length / cols);
    if (rows * (w / CARD_ASPECT) + (rows - 1) * gap <= gridBudget) break;
  }
  const cardW = (gridW - gap * (cols - 1)) / cols;
  const cardH = cardW / CARD_ASPECT;

  const tag = deck.tag.toUpperCase();
  const tagSize = Math.min(78, Math.floor(600 / (textWidth(tag) * CND * 1.04)));
  const line = `${deck.rank}${ordinal(deck.rank)} · ${deck.eventName.toUpperCase()} · ${deck.record}`;
  const known = !!deck.set && SET_PLATES.has(deck.set);

  // OUT block: wrap at maxPerRow, shrink when a row would not fit the box.
  const outN = removed.length;
  const perRow = Math.max(1, Math.min(L.out.maxPerRow, outN) >= outN ? Math.min(L.out.maxPerRow, outN) : Math.max(L.out.maxPerRow, Math.ceil(outN / 2)));
  const outW = Math.min(L.out.cardW, (L.out.w - gap * (perRow - 1)) / perRow);
  const outH = outW / CARD_ASPECT;
  const outRows = outN ? Math.ceil(outN / perRow) : 0;
  const outBottom = prev ? L.out.y + 32 + (outRows ? outRows * outH + (outRows - 1) * gap : 0) : L.out.y;
  // Battlefields in the bottom zone: the current three, plus any dropped one, wrapping if they must.
  const bfAll = [
    ...(prev?.battlefields ?? []).filter((b) => !curBf.has(ck(b.card))).map((b) => ({ b, state: "out" as const })),
    ...deck.battlefields.map((b) => ({ b, state: prev && !prevBf.has(ck(b.card)) ? ("new" as const) : ("same" as const) })),
  ];
  const bfH = L.bottom ? (bfAll.length > 3 ? Math.round(L.bottom.bfH * 0.78) : L.bottom.bfH) : 92;
  const bfW = Math.round(bfH * (1039 / 744));

  // Rail: the circuit across the top bar's foot.
  const railY = L.railY;
  const railLeft = L.pad + 10;
  const railWidth = TALL_W - L.pad * 2 - 20;
  const n = legend.decks.length;
  const dot = 36;
  const pitch = n > 1 ? (railWidth - dot) / (n - 1) : 0;

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: "#0d0d0d" }}>
      <AbsoluteFill>
        <Img src={staticFile(known ? `brand/sets/background-${deck.set}.png` : "brand/players/background.png")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: `rgba(${DARK},${(known && SET_PLATES.get(deck.set as string)) || 0.45})` }} />

      {/* The pilot, full cut-out, bottom-right. Behind everything else so cards never sit on a face. */}
      {L.pilot.mode === "bleed" ? (
        <div style={{ position: "absolute", left: L.pilot.x, top: L.pilot.y, width: L.pilot.w, height: L.pilot.h, overflow: "hidden" }}>
          <Img
            src={staticFile(`players/headshots/${deck.headshotTall ?? "_default.png"}`)}
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: L.pilot.w,
              height: L.pilot.h,
              objectFit: "contain",
              objectPosition: "center bottom",
              opacity: deck.headshotTall ? 1 : 0.5,
              filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.55))",
            }}
          />
        </div>
      ) : (
        <div
          style={{
            position: "absolute",
            left: L.pilot.x,
            top: L.pilot.y,
            width: L.pilot.w,
            height: L.pilot.h,
            borderRadius: 22,
            overflow: "hidden",
            border: `4px solid ${GREEN}`,
            backgroundColor: `rgba(${DARK},0.85)`,
            boxShadow: "0 18px 40px rgba(0,0,0,0.55)",
          }}
        >
          <Img
            src={staticFile(`players/headshots/${deck.headshotTall ?? "_default.png"}`)}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top", opacity: deck.headshotTall ? 1 : 0.5 }}
          />
        </div>
      )}

      <Img src={staticFile("brand/players/foreground.png")} style={{ position: "absolute", left: 0, top: TALL_H - RACE_H, width: TALL_W, height: RACE_H }} />

      {/* Top bar: tag, result, chips on the left; logo and battlefields on the right; the rail along its foot. */}
      <div style={{ position: "absolute", left: L.pad, top: 44, width: 600 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ ...condensed("left"), ...display, fontSize: tagSize, color: INK, textShadow: heavyShadow }}>{tag}</div>
          {deck.rank === 1 ? <Pill text="Winner" color={AMBER} size={22} /> : null}
        </div>
        <div style={{ marginTop: 10, ...condensed("left"), ...display, fontSize: 30, color: GREEN, textShadow: shadow }}>{line}</div>
        <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
          {prev ? (
            <>
              {added ? <Pill text={`+${added} in`} color={GREEN} size={22} /> : null}
              {removed.length ? <Pill text={`−${removed.length} out`} color={BAD} dark={false} size={22} /> : null}
              {changed ? <Pill text={`${changed} count change${changed === 1 ? "" : "s"}`} color={AMBER} size={22} /> : null}
              {!added && !removed.length && !changed ? <Pill text="Same 40" color="#d7d7d2" size={22} /> : null}
            </>
          ) : (
            <Pill text="The first list" color="#d7d7d2" size={22} />
          )}
        </div>
      </div>
      {known ? (
        <Img src={staticFile(`brand/sets/logo-${deck.set}.png`)} style={{ position: "absolute", right: L.pad, top: 44, height: 84, filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.7))" }} />
      ) : null}
      {L.bottom ? null : (
      <div style={{ position: "absolute", left: L.pad, top: 232, display: "flex", gap: 12 }}>
        {(prev?.battlefields ?? [])
          .filter((b) => !curBf.has(ck(b.card)))
          .map((b) => (
            <div key={`out-${b.card}`} style={{ position: "relative", width: Math.round(92 * (1039 / 744)), filter: "saturate(0.55) brightness(0.8)" }}>
              <BattlefieldArt art={b.art} name={b.card} height={92} bare rotate={!b.landscape} />
              <div style={{ position: "absolute", inset: 0, borderRadius: 12, boxShadow: `inset 0 0 0 3px ${BAD}` }} />
              <div style={{ position: "absolute", left: -6, top: -10 }}>
                <Pill text="Out" color={BAD} size={13} dark={false} />
              </div>
            </div>
          ))}
        {deck.battlefields.map((b) => {
          const isNew = !!prev && !prevBf.has(ck(b.card));
          return (
            <div key={b.card} style={{ position: "relative", width: Math.round(92 * (1039 / 744)) }}>
              <BattlefieldArt art={b.art} name={b.card} height={92} bare rotate={!b.landscape} />
              {isNew ? <div style={{ position: "absolute", inset: 0, borderRadius: 12, boxShadow: `inset 0 0 0 3px ${GREEN}` }} /> : null}
              {isNew ? (
                <div style={{ position: "absolute", left: -6, top: -10 }}>
                  <Pill text="New" color={GREEN} size={13} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      )}

      {/* The rail. */}
      <div style={{ position: "absolute", left: railLeft + dot / 2, top: railY - 2, width: railWidth - dot, height: 4, backgroundColor: "rgba(255,255,255,0.18)" }} />
      <div style={{ position: "absolute", left: railLeft + dot / 2, top: railY - 2, width: pitch * index, height: 4, backgroundColor: GREEN }} />
      {legend.decks.map((d, i) => {
        const x = railLeft + dot / 2 + pitch * i;
        const isCur = i === index;
        const size = isCur ? dot + 14 : dot;
        return (
          <div key={d.event} style={{ position: "absolute", left: x - size / 2, top: railY - size / 2, opacity: i > index ? 0.45 : 1 }}>
            <PhotoDisc file={d.headshot} size={size} crowned={isCur && d.rank === 1} ring={i <= index ? GREEN : "#5a5a5a"} />
          </div>
        );
      })}

      {/* The list. */}
      <div style={{ position: "absolute", left: L.pad, top: L.gridTop, width: gridW, display: "flex", flexWrap: "wrap", gap }}>
        {cards.map((card, i) => {
          const champion = i === 0 && !!deck.champion;
          const was = before.get(ck(card.card));
          const isNew = !!prev && !was;
          const diff = was && was.qty !== card.qty ? `${was.qty} → ${card.qty}` : null;
          return (
            <Scan
              key={`${card.card}-${i}`}
              card={card}
              w={cardW}
              h={cardH}
              edge={isNew ? GREEN : champion ? "rgba(255,255,255,0.35)" : null}
              glow={isNew}
              pill={isNew ? { text: "New", color: GREEN } : diff ? { text: diff, color: AMBER } : null}
              showQty={card.qty > 1 || !champion}
            />
          );
        })}
      </div>

      {/* The OUT block. */}
      {prev ? (
        <div style={{ position: "absolute", left: L.out.x, top: L.out.y, width: L.out.w }}>
          <div style={{ ...condensed("left"), ...display, fontSize: 20, color: removed.length ? BAD : MUTED, textShadow: shadow, marginBottom: 12 }}>
            {removed.length ? "Out" : "Nothing cut"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap }}>
            {removed.map((c, i) => (
              <Scan key={`${c.card}-${i}`} card={c} w={outW} h={outH} edge={BAD} dim pill={{ text: "Out", color: BAD, dark: false }} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Battlefields in the bottom zone, under whatever the OUT block used. */}
      {L.bottom ? (
        <div style={{ position: "absolute", left: L.out.x, top: outBottom + (prev ? 28 : 0), width: L.out.w, display: "flex", flexWrap: "wrap", gap: 12 }}>
          {bfAll.map(({ b, state }) => (
            <div key={`${state}-${b.card}`} style={{ position: "relative", width: bfW, filter: state === "out" ? "saturate(0.55) brightness(0.8)" : undefined }}>
              <BattlefieldArt art={b.art} name={b.card} height={bfH} bare rotate={!b.landscape} />
              {state !== "same" ? (
                <div style={{ position: "absolute", inset: 0, borderRadius: 12, boxShadow: `inset 0 0 0 3px ${state === "new" ? GREEN : BAD}` }} />
              ) : null}
              {state !== "same" ? (
                <div style={{ position: "absolute", left: -6, top: -10 }}>
                  <Pill text={state === "new" ? "New" : "Out"} color={state === "new" ? GREEN : BAD} size={13} dark={state === "new"} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* The Swiss run across the slide, between the list and the bottom zone. */}
      {L.bottom ? (
        <>
          <div style={{ position: "absolute", left: L.pad, top: L.bottom.runY - 11, ...condensed("left"), ...display, fontSize: 18, color: INK_2 }}>Run</div>
          <Run run={deck.run} left={L.pad + 70} width={gridW - 70} y={L.bottom.runY} />
        </>
      ) : null}

    </AbsoluteFill>
  );
};
