// The legend version of the Hero Social Card: the same 1080×1350 layout as
// PlayerCard, with the legend's full-body art where the player's headshot
// goes and the Best Of race down the right edge, one row per Regional
// Qualifier naming who was the top pilot on this legend there. The dot holds
// that pilot's headshot; a crown on it means they won the whole event.
//
// Totals are the legend's across every pilot who fielded it: record and win
// rate over all those matches, PILOTS in place of EVENTS (every OGN legend was
// at every event, so EVENTS said nothing), Day 2s, Top 8s and wins counted
// per pilot-event.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { INK, TES_BLUE, VIDEO_FONT } from "../../lib/social/tokens";
import type { LegendRaceRow } from "../../lib/players/legend-shape";
import "./fonts";
import { LEGEND_CARDS_BY_SLUG } from "./legends.generated";
import {
  CARD_H,
  CARD_W,
  CITY_X,
  CND,
  condensed,
  Crown,
  DARK,
  display,
  DOT,
  finishScale,
  fitSize,
  GREEN,
  heavyShadow,
  highlight,
  LINE_W,
  LINE_X,
  ordinal,
  OUTLINE,
  Outlined,
  PLACE_X,
  ROW_LAST,
  ROW_PITCH,
  ROW_TOP,
  shadow,
  Stat,
  TEXT_RIGHT,
  textWidth,
} from "./PlayerCard";

export { CARD_H, CARD_W };
/** The 9:16 variant: the same card re-laid for 1080×1920, for the animation's opener and its own still. */
export const CARD_TALL_H = 1920;

/**
 * Where things sit on each canvas. The 1350 numbers are the PSD's; the tall
 * card keeps the timeline's right column and the handle's left edge, uses the
 * extra height for bigger rows, moves the totals and handle down by `dy`, and
 * scales the art up around its head anchor so the helmet keeps its place.
 */
function layoutFor(tall: boolean, anchor: { x: number; y: number }) {
  // The tall card rescales the art around the roster's anchor, shifted by the
  // same offset for every legend (+40, +130), so a nudge on the roster entry
  // moves both cards. Master Yi's (600, 260) lands at (640, 390).
  return tall
    ? { h: CARD_TALL_H, rowTop: 64, rowLast: 1300, dy: 500, heroK: 1.42, heroAnchor: { x: anchor.x + 40, y: anchor.y + 130 } }
    : { h: CARD_H, rowTop: ROW_TOP, rowLast: ROW_LAST, dy: 0, heroK: 1, heroAnchor: null as { x: number; y: number } | null };
}

/** A pilot's square headshot in a green ring; crowned when they won the event. */
export const PhotoDisc: React.FC<{ file: string | null; size: number; crowned?: boolean; ring?: string }> = ({
  file,
  size,
  crowned = false,
  ring = GREEN,
}) => (
  <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
    <div style={{ width: size, height: size, borderRadius: 999, padding: Math.max(3, size * 0.05), background: ring }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 999,
          overflow: "hidden",
          backgroundColor: "#141414",
          border: `${Math.max(2, Math.round(size * 0.03))}px solid ${OUTLINE}`,
        }}
      >
        <Img
          src={staticFile(`players/headshots/${file ?? "_default-square.png"}`)}
          style={{ width: "100%", height: "100%", objectFit: "cover", opacity: file ? 1 : 0.6 }}
        />
      </div>
    </div>
    {crowned ? (
      <div style={{ position: "absolute", left: size * 0.06, top: -size * 0.16 }}>
        <Crown width={size * 0.46} />
      </div>
    ) : null}
  </div>
);

const RaceRow: React.FC<{ r: LegendRaceRow; y: number; scale: number }> = ({ r, y, scale }) => {
  const placeSize = Math.round(56 * scale);
  const citySize = Math.round(44 * scale);
  const tagSize = Math.round(19 * Math.max(scale, 0.9));
  const top8 = r.rank <= 8;
  const placeColor = top8 ? GREEN : r.day2 ? TES_BLUE : INK;
  const placeText = String(r.rank);
  const ordText = ordinal(r.rank);
  const placeW = (textWidth(placeText) + 0.55 * textWidth(ordText)) * placeSize * CND * 1.04;
  const cityLeft = Math.max(CITY_X, PLACE_X + placeW + 14);
  const cityFit = fitSize(r.city, TEXT_RIGHT - cityLeft, citySize, Math.round(citySize * 0.6));
  const tagFit = fitSize(r.tag.toUpperCase(), TEXT_RIGHT - cityLeft, tagSize, 13);
  const cityGap = Math.round(5 * scale);
  const cityH = cityFit + cityGap + tagFit;
  return (
    <>
      <div style={{ position: "absolute", left: LINE_X + LINE_W / 2 - DOT / 2, top: y - DOT / 2 }}>
        <PhotoDisc file={r.headshot} size={DOT} crowned={r.won} />
      </div>
      <div style={{ position: "absolute", left: PLACE_X, top: y - placeSize / 2 }}>
        <div style={{ ...condensed("left"), ...display, fontSize: placeSize, color: placeColor, textShadow: shadow }}>
          {placeText}
          <span style={{ fontSize: "0.55em", verticalAlign: "top", position: "relative", top: "0.04em" }}>{ordText}</span>
        </div>
      </div>
      <div style={{ position: "absolute", left: cityLeft, top: y - cityH / 2 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: cityGap }}>
          <div style={{ ...condensed("left"), ...display, fontSize: cityFit, color: INK, textShadow: shadow }}>{r.city}</div>
          <div style={{ ...condensed("left"), ...display, fontSize: tagFit, color: GREEN, textShadow: shadow, letterSpacing: 0.5 }}>
            {r.tag}
          </div>
        </div>
      </div>
    </>
  );
};

export interface LegendCardProps {
  slug: string;
  /** false renders on a transparent canvas for compositing. */
  background?: boolean;
  /** true lays the card out for 1080×1920. */
  tall?: boolean;
}

export const LegendCard: React.FC<LegendCardProps> = ({ slug, background = true, tall = false }) => {
  const l = LEGEND_CARDS_BY_SLUG[slug];
  if (!l) throw new Error(`no built legend card for "${slug}" — run npm run legendcard:build`);
  const L = layoutFor(tall, l.hero.anchor);
  const hero = L.heroAnchor
    ? {
        left: L.heroAnchor.x - (l.hero.anchor.x - l.hero.left) * L.heroK,
        top: L.heroAnchor.y - (l.hero.anchor.y - l.hero.top) * L.heroK,
        height: l.hero.height * L.heroK,
      }
    : l.hero;

  const rows = l.race;
  const n = rows.length;
  const factors = rows.map((r) => finishScale(r.rank));
  const gaps = factors.slice(1).map((f, i) => (factors[i] + f) / 2);
  const span = gaps.reduce((t, g) => t + g, 0);
  const base = n > 1 ? Math.min(ROW_PITCH, (L.rowLast - L.rowTop) / span) : ROW_PITCH;
  const ys: number[] = [L.rowTop];
  for (const g of gaps) ys.push(ys[ys.length - 1] + base * g);
  const scale = Math.max(0.7, Math.min(1, base / ROW_PITCH));

  const name = l.champion.toUpperCase();
  const nameSize = fitSize(name, 940, 180, 90);
  const record = `${l.wins}-${l.losses}-${l.ties}`;
  const pct = `${(l.matchWinPct * 100).toFixed(1)}%`;
  const pctSize = Math.min(104, Math.floor(330 / (textWidth(pct) * 1.04)));
  // The legend's record runs to four digits a side; keep it off the counts.
  const recordSize = Math.min(34, Math.floor(250 / (textWidth(record) * 1.04)));

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: background ? "#0d0d0d" : "transparent" }}>
      {background ? (
        <AbsoluteFill>
          <Img src={staticFile("brand/players/background.png")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      ) : null}

      {/* The legend's art where the player would stand. */}
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <Img
          src={staticFile(`legends/${l.hero.file}`)}
          style={{ position: "absolute", left: hero.left, top: hero.top, height: hero.height }}
        />
      </AbsoluteFill>
      {background ? (
        <>
          <AbsoluteFill
            style={{
              background: `linear-gradient(to right, rgba(${DARK},0) 40%, rgba(${DARK},0.72) 66%, rgba(${DARK},0.82) 100%)`,
            }}
          />
          <AbsoluteFill
            style={{ background: `linear-gradient(to bottom, rgba(${DARK},0) 60%, rgba(${DARK},0.72) 100%)` }}
          />
          <AbsoluteFill>
            <Img
              src={staticFile("brand/players/foreground.png")}
              style={{ position: "absolute", left: 0, top: L.h - CARD_H, width: CARD_W, height: CARD_H }}
            />
          </AbsoluteFill>
        </>
      ) : null}

      {n > 0 ? (
        <div
          style={{
            position: "absolute",
            left: LINE_X,
            top: ys[0] - 28,
            width: LINE_W,
            height: ys[n - 1] - ys[0] + 56,
            backgroundColor: GREEN,
          }}
        />
      ) : null}
      {rows.map((r, i) => (
        <RaceRow key={r.event} r={r} y={Math.round(ys[i])} scale={scale * factors[i]} />
      ))}

      <div style={{ position: "absolute", left: 90, top: 904 + L.dy }}>
        <div
          style={{
            fontSize: pctSize,
            fontWeight: 800,
            color: GREEN,
            lineHeight: 1,
            letterSpacing: -2,
            fontVariantNumeric: "tabular-nums",
            textShadow: heavyShadow,
            whiteSpace: "nowrap",
          }}
        >
          {pct}
        </div>
        <div style={{ marginTop: 10, ...highlight(21) }}>Match win rate</div>
      </div>
      <div style={{ position: "absolute", left: 410, top: 1026 + L.dy }}>
        <div
          style={{
            fontSize: recordSize,
            fontWeight: 800,
            color: GREEN,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            textShadow: heavyShadow,
            whiteSpace: "nowrap",
          }}
        >
          {record}
        </div>
        <div style={{ marginTop: 7, ...highlight(13) }}>Record (W-L-T)</div>
      </div>
      <div style={{ position: "absolute", left: 683, top: 905 + L.dy, width: 350, display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: 28, columnGap: 20 }}>
        <Stat value={l.pilots.toLocaleString("en-US")} label="Pilots" />
        <Stat value={String(l.day2s)} label="Day 2s" />
        <Stat value={String(l.top8s)} label="Top 8s" />
        <Stat value={String(l.titles)} label="Wins" />
      </div>

      <div style={{ position: "absolute", left: 52, top: 1237 + L.dy - Math.round(nameSize * 0.86) }}>
        <div style={condensed("left")}>
          <Outlined text={name} size={nameSize} />
        </div>
      </div>
      <div style={{ position: "absolute", right: CARD_W - 1029, top: 1294 + L.dy - Math.round(44 * 0.86), textAlign: "right" }}>
        <div style={{ ...condensed("right"), ...display, fontSize: 44, color: GREEN, textShadow: shadow }}>{l.title}</div>
      </div>
    </AbsoluteFill>
  );
};
