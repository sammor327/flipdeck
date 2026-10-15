// How a legend's winning list changed, as a 1080×1920 animation, in the
// CORNER composition Sam chose on 2026-10-12 (see LegendDeckTall.tsx for the
// still of the same layout).
//
// It opens on the legend's race card in its tall layout, which pushes up and
// away into the first winner's list. From there every list flows into the
// next without a cut: cards both lists share stay on screen and slide to
// their new slot, cards the next winner dropped travel down into the OUT
// block and later leave to the left, and cards the next winner added slide
// in from the left. Battlefields get the same treatment in their row under
// the OUT block, art only. The set plate, the header and the Swiss run
// crossfade as the circuit moves on; the pilot's cut-out in the bottom-right
// corner steps down and the next one rises in. A rail of the winners'
// headshots under the header shows where in the run we are.
//
// Everything is driven by the frame inside a scene, so any frame can be
// rendered alone for checking (`--frames=`).
import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BAD, INK, MUTED, VIDEO_FONT } from "../../lib/social/tokens";
import { CARD_ASPECT } from "../../lib/decks/first40-shape";
import type { LegendBattlefield, LegendCardData, LegendDeck, LegendDeckCard } from "../../lib/players/legend-shape";
import { BattlefieldArt, CardArt } from "../decks/ui";
import "./fonts";
import { LEGEND_CARDS_BY_SLUG } from "./legends.generated";
import { CARD_H as RACE_H, LegendCard, PhotoDisc } from "./LegendCard";
import { Run, SET_PLATES } from "./LegendDeck";
import { CND, condensed, DARK, display, GREEN, heavyShadow, ordinal, shadow, textWidth } from "./PlayerCard";

export const EVO_W = 1080;
export const EVO_H = 1920;
export const EVO_FPS = 30;
/** The race card holds, then pushes away over its last PUSH frames. */
export const INTRO_FRAMES = 100;
const PUSH = 26;
/** Each list: about two seconds of motion, two of reading, then the OUT block leaves. */
export const SCENE_FRAMES = 150;

export function evolutionFrames(slug: string): number {
  const l = LEGEND_CARDS_BY_SLUG[slug];
  return INTRO_FRAMES + Math.max(1, l?.decks.length ?? 1) * SCENE_FRAMES;
}

// ── Geometry: the CORNER layout, shared with LegendDeckTall ─────────────────

const PAD = 40;
const GRID_W = EVO_W - PAD * 2;
const GAP = 8;
const RAIL_Y = 290;
const GRID_TOP = 360;
/** The Swiss run crosses the slide here; the grid stops short of it. */
const RUN_Y = 1110;
const GRID_MAX_H = RUN_Y - 60 - GRID_TOP;
/** The bottom zone: OUT block and battlefields on the left, the pilot on the right. */
const ZONE_Y = 1200;
const OUT = { x: PAD, w: 580, maxPerRow: 5, cardW: 128 };
const OUT_CARDS_Y = ZONE_Y + 32;
const BF_H = 128;
const BF_W = Math.round(BF_H * (1039 / 744));
const BF_GAP = 12;
const PILOT = { x: 620, y: 1200, w: 460, h: 720 };
const AMBER = "#f5c518";
/** Where sliding cards start and end: fully off the left edge. */
const OFF_LEFT = -260;

const ck = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const listOf = (d: LegendDeck) => [...(d.champion ? [d.champion] : []), ...d.main];

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface GridLayout {
  slots: Map<string, Slot>;
  order: string[];
}

/** Six columns, stepping up until the rows fit above the run; the slot of every card by key. */
function gridLayout(deck: LegendDeck): GridLayout {
  const cards = listOf(deck);
  let pick = { cols: 8, cardW: 0, cardH: 0 };
  for (const cols of [6, 7, 8]) {
    const cardW = (GRID_W - GAP * (cols - 1)) / cols;
    const cardH = cardW / CARD_ASPECT;
    const rows = Math.ceil(cards.length / cols);
    pick = { cols, cardW, cardH };
    if (rows * cardH + (rows - 1) * GAP <= GRID_MAX_H) break;
  }
  const slots = new Map<string, Slot>();
  const order: string[] = [];
  cards.forEach((c, i) => {
    const key = ck(c.card);
    order.push(key);
    slots.set(key, {
      x: PAD + (i % pick.cols) * (pick.cardW + GAP),
      y: GRID_TOP + Math.floor(i / pick.cols) * (pick.cardH + GAP),
      w: pick.cardW,
      h: pick.cardH,
    });
  });
  return { slots, order };
}

/** The OUT block for `n` dropped cards: never more than two rows, cards shrinking to fit. */
function outShape(n: number) {
  const perRow = n <= OUT.maxPerRow ? Math.max(1, n) : Math.max(OUT.maxPerRow, Math.ceil(n / 2));
  const w = Math.min(OUT.cardW, (OUT.w - GAP * (perRow - 1)) / perRow);
  const h = w / CARD_ASPECT;
  const rows = n ? Math.ceil(n / perRow) : 0;
  const bottom = OUT_CARDS_Y + (rows ? rows * h + (rows - 1) * GAP : 0);
  return { perRow, w, h, rows, bottom };
}

function outLayout(keys: string[]): Map<string, Slot> {
  const { perRow, w, h } = outShape(keys.length);
  const slots = new Map<string, Slot>();
  keys.forEach((k, i) => slots.set(k, { x: OUT.x + (i % perRow) * (w + GAP), y: OUT_CARDS_Y + Math.floor(i / perRow) * (h + GAP), w, h }));
  return slots;
}

/** How many cards `deck` dropped from `prev`. */
function droppedCount(deck: LegendDeck, prev: LegendDeck | null): number {
  if (!prev) return 0;
  const now = new Set(listOf(deck).map((c) => ck(c.card)));
  return listOf(prev).filter((c) => !now.has(ck(c.card))).length;
}

/** Where the battlefield row sits for a list: under its OUT block, or at the zone's top for the first list. */
function bfRowY(deck: LegendDeck, prev: LegendDeck | null): number {
  if (!prev) return ZONE_Y;
  return outShape(droppedCount(deck, prev)).bottom + 28;
}

function bfSlot(i: number, y: number): Slot {
  return { x: PAD + i * (BF_W + BF_GAP), y, w: BF_W, h: BF_H };
}

// ── Timing inside a scene ───────────────────────────────────────────────────

const ease = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.cubic);
const T = {
  fade: [0, 22] as const,
  /** Dropped cards travel to the OUT block. */
  out: [6, 36] as const,
  /** Shared cards slide to their new slot. */
  move: [14, 46] as const,
  /** Added cards come in from the left. */
  in: 38,
  inDur: 24,
  inStep: 2.5,
  /** The OUT block leaves to the left at the end. */
  exit: SCENE_FRAMES - 30,
  exitDur: 20,
  exitStep: 2,
};

/** 0..1 progress of a window, eased. */
function prog(frame: number, from: number, to: number, fn = ease): number {
  return interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: fn });
}

function lerpSlot(a: Slot, b: Slot, t: number): Slot {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t };
}

// ── Furniture ───────────────────────────────────────────────────────────────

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

/** A card scan at an absolute slot, with its quantity, an optional edge and a corner pill. */
const Card: React.FC<{
  card: LegendDeckCard;
  slot: Slot;
  opacity?: number;
  edge?: string | null;
  glow?: number;
  dim?: boolean;
  pill?: { text: string; color: string; dark?: boolean; t: number } | null;
  showQty?: boolean;
}> = ({ card, slot, opacity = 1, edge = null, glow = 0, dim = false, pill = null, showQty = true }) => (
  <div style={{ position: "absolute", left: slot.x, top: slot.y, width: slot.w, height: slot.h, opacity }}>
    <div style={{ filter: dim ? "saturate(0.55) brightness(0.8)" : undefined }}>
      <CardArt art={card.art} name={card.card} height={slot.h} radius={8} bare />
    </div>
    {edge ? (
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 8,
          boxShadow: `inset 0 0 0 3px ${edge}${glow > 0 ? `, 0 0 ${24 * glow}px ${2 * glow}px rgba(26,234,45,${0.55 * glow})` : ""}`,
        }}
      />
    ) : null}
    {showQty ? (
      <div
        style={{
          position: "absolute",
          top: slot.h * 0.1,
          left: 0,
          width: "100%",
          textAlign: "center",
          fontSize: slot.w * 0.5,
          fontWeight: 800,
          color: INK,
          lineHeight: 1,
          textShadow: "0 4px 14px rgba(0,0,0,0.85), 0 0 4px rgba(0,0,0,0.9)",
        }}
      >
        {card.qty}
      </div>
    ) : null}
    {pill && pill.t > 0 ? (
      <div style={{ position: "absolute", left: -6, top: -10, transform: `scale(${0.6 + 0.4 * pill.t})`, opacity: Math.min(1, pill.t * 1.5) }}>
        <Pill text={pill.text} color={pill.color} dark={pill.dark} size={Math.max(14, Math.round(slot.w * 0.13))} />
      </div>
    ) : null}
  </div>
);

/** A set's plate scaled to the tall frame, under its scrim. */
const Plate: React.FC<{ set: string | null; opacity?: number }> = ({ set, opacity = 1 }) => {
  const known = !!set && SET_PLATES.has(set);
  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill>
        <Img
          src={staticFile(known ? `brand/sets/background-${set}.png` : "brand/players/background.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: `rgba(${DARK},${(known && SET_PLATES.get(set as string)) || 0.45})` }} />
    </AbsoluteFill>
  );
};

/** The brand's green glow, pinned to the bottom-left as on the cards. */
const Glow: React.FC = () => (
  <Img
    src={staticFile("brand/players/foreground.png")}
    style={{ position: "absolute", left: 0, top: EVO_H - RACE_H, width: EVO_W, height: RACE_H, pointerEvents: "none" }}
  />
);

/** The pilot's full cut-out in the corner, clipped to its box so it can rise from below the frame. */
const Pilot: React.FC<{ file: string | null; opacity: number; dy: number }> = ({ file, opacity, dy }) => (
  <div style={{ position: "absolute", left: PILOT.x, top: PILOT.y, width: PILOT.w, height: PILOT.h, overflow: "hidden", opacity }}>
    <Img
      src={staticFile(`players/headshots/${file ?? "_default.png"}`)}
      style={{
        position: "absolute",
        left: 0,
        bottom: 0,
        width: PILOT.w,
        height: PILOT.h,
        objectFit: "contain",
        objectPosition: "center bottom",
        transform: `translateY(${dy}px)`,
        opacity: file ? 1 : 0.5,
        filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.55))",
      }}
    />
  </div>
);

function diffCounts(prev: LegendDeck, cur: LegendDeck) {
  const before = new Map(listOf(prev).map((c) => [ck(c.card), c]));
  const now = listOf(cur);
  const nowKeys = new Set(now.map((c) => ck(c.card)));
  return {
    added: now.filter((c) => !before.has(ck(c.card))).length,
    gone: [...before.keys()].filter((k) => !nowKeys.has(k)).length,
    changed: now.filter((c) => before.has(ck(c.card)) && (before.get(ck(c.card)) as LegendDeckCard).qty !== c.qty).length,
  };
}

/** The top bar: tag (WINNER pill on a 1st), result line, in/out chips, the set logo. */
const Header: React.FC<{ deck: LegendDeck; prev: LegendDeck | null; opacity: number; rise: number }> = ({ deck, prev, opacity, rise }) => {
  const tag = deck.tag.toUpperCase();
  const tagSize = Math.min(78, Math.floor(600 / (textWidth(tag) * CND * 1.04)));
  const line = `${deck.rank}${ordinal(deck.rank)} · ${deck.eventName.toUpperCase()} · ${deck.record}`;
  const d = prev ? diffCounts(prev, deck) : null;
  return (
    <div style={{ position: "absolute", left: PAD, top: 44, width: GRID_W, opacity, transform: `translateY(${(1 - rise) * 24}px)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ ...condensed("left"), ...display, fontSize: tagSize, color: INK, textShadow: heavyShadow }}>{tag}</div>
        {deck.rank === 1 ? <Pill text="Winner" color={AMBER} size={22} /> : null}
      </div>
      <div style={{ marginTop: 10, ...condensed("left"), ...display, fontSize: 30, color: GREEN, textShadow: shadow }}>{line}</div>
      <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        {d ? (
          <>
            {d.added ? <Pill text={`+${d.added} in`} color={GREEN} size={22} /> : null}
            {d.gone ? <Pill text={`−${d.gone} out`} color={BAD} dark={false} size={22} /> : null}
            {d.changed ? <Pill text={`${d.changed} count change${d.changed === 1 ? "" : "s"}`} color={AMBER} size={22} /> : null}
            {!d.added && !d.gone && !d.changed ? <Pill text="Same 40" color="#d7d7d2" size={22} /> : null}
          </>
        ) : (
          <Pill text="The first list" color="#d7d7d2" size={22} />
        )}
      </div>
      {deck.set && SET_PLATES.has(deck.set) ? (
        <Img src={staticFile(`brand/sets/logo-${deck.set}.png`)} style={{ position: "absolute", right: 0, top: 0, height: 84, filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.7))" }} />
      ) : null}
    </div>
  );
};

/** The circuit under the header: winners' headshots, the current one lit. */
const Rail: React.FC<{ decks: LegendDeck[]; current: number }> = ({ decks, current }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const left = PAD + 10;
  const width = GRID_W - 20;
  const n = decks.length;
  const dot = 36;
  const pitch = n > 1 ? (width - dot) / (n - 1) : 0;
  const xs = decks.map((_, i) => left + dot / 2 + pitch * i);
  const lit = spring({ frame: frame - 6, fps, config: { damping: 14, stiffness: 160 } });
  return (
    <>
      <div style={{ position: "absolute", left: xs[0], top: RAIL_Y - 2, width: xs[n - 1] - xs[0], height: 4, backgroundColor: "rgba(255,255,255,0.18)" }} />
      <div style={{ position: "absolute", left: xs[0], top: RAIL_Y - 2, width: Math.max(0, xs[current] - xs[0]), height: 4, backgroundColor: GREEN }} />
      {decks.map((d, i) => {
        const isCur = i === current;
        const size = isCur ? dot + 14 * lit : dot;
        return (
          <div key={d.event} style={{ position: "absolute", left: xs[i] - size / 2, top: RAIL_Y - size / 2, opacity: i > current ? 0.45 : 1 }}>
            <PhotoDisc file={d.headshot} size={size} crowned={isCur && d.rank === 1} ring={i <= current ? GREEN : "#5a5a5a"} />
          </div>
        );
      })}
    </>
  );
};

/** The Swiss run with its label, as one layer so it can crossfade. */
const RunLayer: React.FC<{ deck: LegendDeck; opacity: number }> = ({ deck, opacity }) => (
  <div style={{ position: "absolute", inset: 0, opacity, pointerEvents: "none" }}>
    <div style={{ position: "absolute", left: PAD, top: RUN_Y - 11, ...condensed("left"), ...display, fontSize: 18, color: "#c3c2b7" }}>Run</div>
    <Run run={deck.run} left={PAD + 70} width={GRID_W - 70} y={RUN_Y} />
  </div>
);

// ── Scenes ──────────────────────────────────────────────────────────────────

/** The race card in its tall layout, full frame, pushing up and away at the end. */
const Intro: React.FC<{ legend: LegendCardData }> = ({ legend }) => {
  const frame = useCurrentFrame();
  const push = prog(frame, INTRO_FRAMES - PUSH, INTRO_FRAMES, easeIn);
  const first = legend.decks[0];
  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: "#0d0d0d" }}>
      {first ? <Plate set={first.set} /> : null}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: EVO_W,
          height: EVO_H,
          overflow: "hidden",
          transform: `translateY(${-push * (EVO_H + 40)}px)`,
          boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
        }}
      >
        <LegendCard slug={legend.slug} tall />
      </div>
    </AbsoluteFill>
  );
};

const Scene: React.FC<{ legend: LegendCardData; index: number; deck: LegendDeck; prev: LegendDeck | null }> = ({ legend, index, deck, prev }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prev2 = index > 1 ? legend.decks[index - 2] : null;

  const cur = gridLayout(deck);
  const old = prev ? gridLayout(prev) : null;
  const curCards = new Map(listOf(deck).map((c) => [ck(c.card), c]));
  const oldCards = prev ? new Map(listOf(prev).map((c) => [ck(c.card), c])) : new Map<string, LegendDeckCard>();
  const removedKeys = old ? old.order.filter((k) => !cur.slots.has(k)) : [];
  const outSlots = outLayout(removedKeys);
  const newKeys = cur.order.filter((k) => !old || !old.slots.has(k));
  const bfY = bfRowY(deck, prev);
  const oldBfY = prev ? bfRowY(prev, prev2) : bfY;

  const fade = prog(frame, T.fade[0], T.fade[1]);
  const moveT = prog(frame, T.move[0], T.move[1]);
  const changePill = spring({ frame: frame - T.move[1] - 2, fps, config: { damping: 12, stiffness: 160 } });
  // The last pilot steps down and is gone before this one rises, so two faces never overlap.
  const pilotOut = prog(frame, 0, 14, easeIn);
  const pilotIn = prog(frame, prev ? 14 : 4, prev ? 40 : 30);
  const headIn = prog(frame, prev ? 10 : 4, prev ? 28 : 24);

  // Battlefields: the same three categories in their row under the OUT block.
  const curBf = deck.battlefields.map((b) => ({ b, key: ck(b.card) }));
  const oldBf = (prev?.battlefields ?? []).map((b) => ({ b, key: ck(b.card) }));
  const curBfKeys = new Set(curBf.map((x) => x.key));
  const oldBfKeys = new Set(oldBf.map((x) => x.key));

  const bfNode = (b: LegendBattlefield, slot: Slot, opacity: number, edge: string | null, pill: React.ReactNode, dim = false) => (
    <div key={b.card} style={{ position: "absolute", left: slot.x, top: slot.y, width: slot.w, height: slot.h, opacity }}>
      <div style={{ filter: dim ? "saturate(0.55) brightness(0.8)" : undefined }}>
        <BattlefieldArt art={b.art} name={b.card} height={slot.h} bare rotate={!b.landscape} />
      </div>
      {edge ? <div style={{ position: "absolute", inset: 0, borderRadius: 12, boxShadow: `inset 0 0 0 3px ${edge}` }} /> : null}
      {pill}
    </div>
  );

  const outLabelOpacity = removedKeys.length
    ? prog(frame, T.out[0], T.out[1]) * (1 - prog(frame, T.exit, T.exit + 10))
    : prev
      ? prog(frame, 20, 40) * 0.7
      : 0;

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK }}>
      {/* Plate crossfades from the previous list's. */}
      {prev ? <Plate set={prev.set} /> : null}
      <Plate set={deck.set} opacity={prev ? fade : 1} />

      {/* The pilots, behind everything: the last one steps down, this one rises in. */}
      {prev ? <Pilot file={prev.headshotTall} opacity={1 - pilotOut} dy={pilotOut * 140} /> : null}
      <Pilot file={deck.headshotTall} opacity={pilotIn} dy={(1 - pilotIn) * 160} />
      <Glow />

      {/* Header: the old one leaves first, the new one arrives after. */}
      {prev ? <Header deck={prev} prev={prev2} opacity={1 - prog(frame, 0, 10)} rise={1} /> : null}
      <Header deck={deck} prev={prev} opacity={headIn} rise={headIn} />
      <Rail decks={legend.decks} current={index} />

      {/* The Swiss run: the old one gone before the new one lands, since their dots never line up. */}
      {prev ? <RunLayer deck={prev} opacity={1 - prog(frame, 0, 10)} /> : null}
      <RunLayer deck={deck} opacity={prog(frame, prev ? 12 : 10, prev ? 30 : 30)} />

      {/* OUT label at the block's top. */}
      <div
        style={{
          position: "absolute",
          left: OUT.x,
          top: ZONE_Y,
          ...condensed("left"),
          ...display,
          fontSize: 20,
          color: removedKeys.length ? BAD : MUTED,
          textShadow: shadow,
          opacity: outLabelOpacity,
        }}
      >
        {removedKeys.length ? "Out" : "Nothing cut"}
      </div>

      {/* The cards both lists share: slide from their old slot to the new one. */}
      {cur.order.map((k) => {
        const card = curCards.get(k) as LegendDeckCard;
        const before = oldCards.get(k);
        if (!before || !old) return null;
        const to = cur.slots.get(k) as Slot;
        const champion = k === cur.order[0] && !!deck.champion;
        const slot = lerpSlot(old.slots.get(k) as Slot, to, moveT);
        const changed = before.qty !== card.qty;
        // Show the old quantity until the move completes, then the new one.
        const shown = moveT < 1 ? before : card;
        return (
          <Card
            key={k}
            card={shown}
            slot={slot}
            edge={champion ? "rgba(255,255,255,0.35)" : null}
            pill={changed ? { text: `${before.qty} → ${card.qty}`, color: AMBER, t: changePill } : null}
            showQty={shown.qty > 1 || !champion}
          />
        );
      })}

      {/* Dropped cards: grid slot → OUT slot, then out to the left. */}
      {removedKeys.map((k, i) => {
        const card = oldCards.get(k) as LegendDeckCard;
        const from = (old as GridLayout).slots.get(k) as Slot;
        const to = outSlots.get(k) as Slot;
        const t = prog(frame, T.out[0] + i * 3, T.out[1] + i * 3);
        const exit = prog(frame, T.exit + i * T.exitStep, T.exit + i * T.exitStep + T.exitDur, easeIn);
        const slot = lerpSlot(from, to, t);
        slot.x = slot.x + (OFF_LEFT - slot.x - slot.w) * exit;
        return (
          <Card
            key={`out-${k}`}
            card={card}
            slot={slot}
            dim={t > 0.5}
            edge={t > 0.2 ? BAD : null}
            pill={t >= 1 ? { text: "Out", color: BAD, dark: false, t: prog(frame, T.out[1] + i * 3, T.out[1] + i * 3 + 8) } : null}
          />
        );
      })}

      {/* Added cards arrive from the left, over everything that stayed. */}
      {cur.order.map((k) => {
        const card = curCards.get(k) as LegendDeckCard;
        const to = cur.slots.get(k) as Slot;
        const champion = k === cur.order[0] && !!deck.champion;
        if (oldCards.has(k) && old) return null;
        const i = newKeys.indexOf(k);
        const start = prev ? T.in + i * T.inStep : 12 + i * T.inStep;
        const t = prog(frame, start, start + T.inDur);
        const pop = spring({ frame: frame - start - T.inDur, fps, config: { damping: 12, stiffness: 160 } });
        const slot = { ...to, x: OFF_LEFT - to.w + (to.x - OFF_LEFT + to.w) * t };
        return (
          <Card
            key={k}
            card={card}
            slot={slot}
            edge={prev ? GREEN : champion ? "rgba(255,255,255,0.35)" : null}
            glow={prev ? pop : 0}
            pill={prev ? { text: "New", color: GREEN, t: pop } : null}
            showQty={card.qty > 1 || !champion}
          />
        );
      })}

      {/* Battlefields: dropped ones leave left, shared ones slide to their slot, added ones arrive from the left. */}
      {oldBf
        .filter((x) => !curBfKeys.has(x.key))
        .map((x, i) => {
          const from = bfSlot(oldBf.indexOf(x), oldBfY);
          const exit = prog(frame, T.out[0] + i * 3, T.out[1] + i * 3, easeIn);
          const slot = { ...from, x: from.x + (OFF_LEFT - from.x - from.w) * exit };
          return bfNode(x.b, slot, 1 - exit * 0.4, BAD, null, true);
        })}
      {curBf.map((x, i) => {
        const to = bfSlot(i, bfY);
        const oldIndex = oldBf.findIndex((o) => o.key === x.key);
        if (oldIndex >= 0) {
          return bfNode(x.b, lerpSlot(bfSlot(oldIndex, oldBfY), to, moveT), 1, null, null);
        }
        const j = curBf.filter((c, idx) => idx < i && !oldBfKeys.has(c.key)).length;
        const start = prev ? T.in + 6 + j * 4 : 20 + j * 4;
        const t = prog(frame, start, start + T.inDur);
        const pop = spring({ frame: frame - start - T.inDur, fps, config: { damping: 12, stiffness: 160 } });
        const slot = { ...to, x: OFF_LEFT - to.w + (to.x - OFF_LEFT + to.w) * t };
        return bfNode(
          x.b,
          slot,
          1,
          prev ? GREEN : null,
          prev ? (
            <div style={{ position: "absolute", left: -6, top: -10, transform: `scale(${0.6 + 0.4 * pop})`, opacity: Math.min(1, pop * 1.5) }}>
              <Pill text="New" color={GREEN} size={13} />
            </div>
          ) : null
        );
      })}
    </AbsoluteFill>
  );
};

export interface LegendEvolutionProps {
  slug: string;
}

export const LegendEvolution: React.FC<LegendEvolutionProps> = ({ slug }) => {
  const legend = LEGEND_CARDS_BY_SLUG[slug];
  if (!legend) throw new Error(`no built legend card for "${slug}" — run npm run legendcard:build`);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0d0d0d" }}>
      <Sequence from={0} durationInFrames={INTRO_FRAMES}>
        <Intro legend={legend} />
      </Sequence>
      {legend.decks.map((deck, i) => (
        <Sequence key={deck.event} from={INTRO_FRAMES + i * SCENE_FRAMES} durationInFrames={SCENE_FRAMES}>
          <Scene legend={legend} index={i} deck={deck} prev={i > 0 ? legend.decks[i - 1] : null} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
