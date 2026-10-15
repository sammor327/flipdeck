// One 1080×1350 Instagram slide per player, built to Sam's mockup
// (Downloads/Example.psd, 2026-10-12; a JPEG of it is vendored at
// public/brand/players/mockup-noveggies.jpg) plus his round-three notes.
// Every coordinate below is read off that PSD rather than designed here:
//
//   background.png      the owner's arrow plate, 1080×1350, drops in 1:1
//   the headshot        Registry tall cut-out at 1.39×, head top-left,
//                       bleeding off the bottom (left −160, top −53)
//   two grades          a right-hand one so the timeline reads over the
//                       cut-out's shoulder, a bottom one under the handle
//   foreground.png      green glow, bottom-left, over the headshot
//   the timeline        one row per event down the right edge: placement,
//                       city, tier, and the legend played inside a dot on a
//                       vertical rule at x≈1029. Rows grow with the finish
//                       (Top 8 +30%, Top 64 +15%, 128th+ −10%, 500th+ −30%)
//                       and the spacing follows; Top 8 placements read green,
//                       other Day 2 placements blue. A crowned portrait of one
//                       fixed size sits left of any row where the pilot was
//                       Best Of their legend.
//   the totals          match win rate as the hero stat at the lower left,
//                       the record tagged at its corner, the four counts in a
//                       2×2 grid to its right (Sam's round-four mock); green
//                       values on a drop shadow, no panels, the two labels on
//                       light highlight bars
//   the handle          180px condensed italic caps along the bottom, outlined
//   the team            spelled out in green, right-aligned under the handle
//
// The mockup is set in Akzidenz-Grotesk Next Condensed Italic, which this
// machine has only as an Adobe activation; the card squeezes the installed
// ExtraBold Italic to CND of its width instead (see ./fonts.ts).
//
// A still format: every slide renders at frame 0 and `renderStill` samples it.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { INK, TES_BLUE, TES_GREEN, VIDEO_FONT } from "../../lib/social/tokens";
import type { BestOf, ProfileResult } from "../../lib/players/shape";
import "./fonts";
import { PROFILES_BY_SLUG } from "./players.generated";

export const CARD_W = 1080;
export const CARD_H = 1350;

/** Width factor that stands in for the condensed cut. */
export const CND = 0.84;
export const GREEN = "#1aea2d"; // sampled off the mockup's labels and dots
export const GRADIENT = `linear-gradient(100deg, ${TES_BLUE}, ${TES_GREEN})`;
export const OUTLINE = "#0b0b0b";
export const DARK = "13,13,13";

/** Registry tall headshots are 700×1080; the mockup places one at 1.39×. */
export const HEADSHOT = { left: -160, top: -53, height: 1501 };

/** Timeline geometry from the PSD: dots at x≈1029 on a 5px rule, rows pitched 116. */
export const LINE_X = 1027;
export const LINE_W = 5;
export const DOT = 48;
export const ROW_TOP = 48;
export const ROW_LAST = 840;
export const ROW_PITCH = 116;
export const PLACE_X = 680;
export const CITY_X = 803;
export const TEXT_RIGHT = 980;
export const PORTRAIT_RIGHT = 660;
/** Best Of portraits keep one size whatever the row does (Sam, round four);
 * a crowded card shrinks that one size so neighbouring crowns never touch. */
export const BEST_OF_MAX = 80;
export const BEST_OF_MIN = 44;

/** How much a row grows or shrinks with the finish (Sam, round three). */
export function finishScale(rank: number | null): number {
  if (rank == null) return 0.9;
  if (rank <= 8) return 1.3;
  if (rank <= 64) return 1.15;
  if (rank < 128) return 1;
  if (rank < 500) return 0.9;
  return 0.7;
}

export const condensed = (origin: "left" | "right" | "center" = "left"): React.CSSProperties => ({
  display: "inline-block",
  transform: `scaleX(${CND})`,
  transformOrigin: `${origin} center`,
  whiteSpace: "nowrap",
});

export const display: React.CSSProperties = {
  fontFamily: VIDEO_FONT,
  fontStyle: "italic",
  fontWeight: 800,
  textTransform: "uppercase",
  lineHeight: 1,
};

export const shadow = "0 2px 4px rgba(0,0,0,0.95), 0 0 14px rgba(0,0,0,0.85)";
/** For the two figures that sit straight on the cut-out with no panel behind them. */
export const heavyShadow = "0 3px 6px rgba(0,0,0,0.95), 0 10px 22px rgba(0,0,0,0.8), 0 0 34px rgba(0,0,0,0.7)";

/** The light label bar under the hero stat and the record. */
export const highlight = (size: number): React.CSSProperties => ({
  display: "inline-block",
  padding: `${Math.round(size * 0.33)}px ${Math.round(size * 0.66)}px ${Math.round(size * 0.28)}px`,
  backgroundColor: "#ecece8",
  color: "#0d0d0d",
  fontSize: size,
  fontWeight: 800,
  letterSpacing: Math.round(size * 0.24),
  lineHeight: 1,
  textTransform: "uppercase",
  boxShadow: "0 6px 16px rgba(0,0,0,0.55)",
});

/** Rough advance widths for the ExtraBold Italic, per glyph, in ems. */
export function textWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    if (/[mwMW]/.test(ch)) w += 0.98;
    else if (/[A-Z]/.test(ch)) w += 0.74;
    else if (/[ilj1'.,:tfI ]/.test(ch)) w += 0.34;
    else if (/[0-9]/.test(ch)) w += 0.64;
    else w += 0.62;
  }
  return w;
}

/** Largest size at or under `max` that keeps `text` inside `maxWidth` once condensed. */
export function fitSize(text: string, maxWidth: number, max: number, min = 20): number {
  const w = textWidth(text) * CND * 1.04;
  return Math.max(min, Math.min(max, Math.floor(maxWidth / w)));
}

export function ordinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return "TH";
  switch (rank % 10) {
    case 1:
      return "ST";
    case 2:
      return "ND";
    case 3:
      return "RD";
    default:
      return "TH";
  }
}

function key(champion: string): string {
  return champion.toLowerCase().replace(/[^a-z]/g, "");
}

/** Outlined display text: a stroked copy underneath a clean fill. */
export const Outlined: React.FC<{ text: string; size: number; stroke?: number; color?: string; style?: React.CSSProperties }> = ({
  text,
  size,
  stroke = Math.round(size * 0.065),
  color = INK,
  style,
}) => (
  <div style={{ position: "relative", ...display, fontSize: size, ...style }}>
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        color: OUTLINE,
        WebkitTextStroke: `${stroke}px ${OUTLINE}`,
        filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.55))",
      }}
    >
      {text}
    </div>
    <div style={{ position: "relative", color }}>{text}</div>
  </div>
);

export const Crown: React.FC<{ width: number }> = ({ width }) => (
  <svg width={width} height={width * (25 / 34)} viewBox="0 0 34 25" style={{ display: "block" }}>
    <path
      d="M3 21 L2 7 L10.5 13.5 L17 2.5 L23.5 13.5 L32 7 L31 21 Z"
      fill="#f7c81c"
      stroke={OUTLINE}
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
    <rect x={3} y={19.5} width={28} height={3.5} fill="#e0a800" stroke={OUTLINE} strokeWidth={1.2} />
    <circle cx={2} cy={7} r={1.8} fill="#f7c81c" stroke={OUTLINE} strokeWidth={1} />
    <circle cx={17} cy={2.5} r={1.8} fill="#f7c81c" stroke={OUTLINE} strokeWidth={1} />
    <circle cx={32} cy={7} r={1.8} fill="#f7c81c" stroke={OUTLINE} strokeWidth={1} />
  </svg>
);

/** A circular legend portrait inside a ring; initials when the Registry has no art. */
export const Disc: React.FC<{ art: string | null; champion: string; size: number; ring: string; ringWidth: number }> = ({
  art,
  champion,
  size,
  ring,
  ringWidth,
}) => (
  <div style={{ width: size, height: size, borderRadius: 999, padding: ringWidth, background: ring, flex: "none" }}>
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: 999,
        overflow: "hidden",
        backgroundColor: "#141414",
        border: `${Math.max(2, Math.round(size * 0.03))}px solid ${OUTLINE}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {art ? (
        <Img src={staticFile(`players/legends/${art}`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <div style={{ fontSize: size * 0.34, fontWeight: 800, color: INK }}>{champion.slice(0, 2).toUpperCase()}</div>
      )}
    </div>
  </div>
);

/** A Best Of legend: ringed portrait with a crown. One per event, so no count. */
const BestOfMark: React.FC<{ item: BestOf; size: number }> = ({ item, size }) => (
  <div style={{ position: "relative", width: size, height: size }}>
    <Disc art={item.art} champion={item.champion} size={size} ring={GRADIENT} ringWidth={Math.max(3, size * 0.04)} />
    <div style={{ position: "absolute", left: size * 0.08, top: -size * 0.12 }}>
      <Crown width={size * 0.36} />
    </div>
  </div>
);

const Row: React.FC<{ r: ProfileResult; y: number; scale: number; bestOf: BestOf | null; bestOfSize: number }> = ({
  r,
  y,
  scale,
  bestOf,
  bestOfSize,
}) => {
  const placeSize = Math.round(56 * scale);
  const citySize = Math.round(44 * scale);
  const subSize = Math.round(14 * Math.max(scale, 0.9));
  const rank = r.rank;
  const top8 = rank != null && rank <= 8;
  const placeColor = top8 ? GREEN : r.day2 ? TES_BLUE : INK;
  // The city starts at the PSD's column unless a long placement pushes it, and
  // always stops short of the dot.
  const placeText = rank == null ? "DNF" : String(rank);
  const ordText = rank == null ? "" : ordinal(rank);
  const placeW = (textWidth(placeText) + 0.55 * textWidth(ordText)) * placeSize * CND * 1.04;
  const cityLeft = Math.max(CITY_X, PLACE_X + placeW + 14);
  const cityFit = fitSize(r.city, TEXT_RIGHT - cityLeft, citySize, Math.round(citySize * 0.6));
  const cityGap = Math.round(5 * scale);
  const cityH = cityFit + cityGap + subSize;
  return (
    <>
      {/* The legend played, inside the dot on the rule. */}
      <div style={{ position: "absolute", left: LINE_X + LINE_W / 2 - DOT / 2, top: y - DOT / 2 }}>
        {r.art ? (
          <Disc art={r.art} champion={r.champion ?? "?"} size={DOT} ring={GREEN} ringWidth={3} />
        ) : (
          <div style={{ width: DOT, height: DOT, borderRadius: 999, backgroundColor: GREEN }} />
        )}
      </div>
      {/* Best Of crown, right edge against the placement column. */}
      {bestOf ? (
        <div style={{ position: "absolute", left: PORTRAIT_RIGHT - bestOfSize, top: y - bestOfSize / 2 }}>
          <BestOfMark item={bestOf} size={bestOfSize} />
        </div>
      ) : null}
      {/* Placement, centred on the dot. */}
      <div style={{ position: "absolute", left: PLACE_X, top: y - placeSize / 2 }}>
        <div style={{ ...condensed("left"), ...display, fontSize: placeSize, color: placeColor, textShadow: shadow }}>
          {placeText}
          {ordText ? (
            <span style={{ fontSize: "0.55em", verticalAlign: "top", position: "relative", top: "0.04em" }}>{ordText}</span>
          ) : null}
        </div>
      </div>
      {/* City and tier, centred on the dot beside it. */}
      <div style={{ position: "absolute", left: cityLeft, top: y - cityH / 2 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: cityGap }}>
          <div style={{ ...condensed("left"), ...display, fontSize: cityFit, color: INK, textShadow: shadow }}>{r.city}</div>
          <div
            style={{
              ...condensed("left"),
              fontFamily: VIDEO_FONT,
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: subSize,
              letterSpacing: 0.4,
              color: GREEN,
              textTransform: "uppercase",
              lineHeight: 1,
              textShadow: shadow,
            }}
          >
            {r.kind}
          </div>
        </div>
      </div>
    </>
  );
};

/** One career total: a green value over a white, letterspaced, all-caps label. */
export const Stat: React.FC<{ value: string; label: string; size?: number }> = ({ value, label, size = 44 }) => (
  <div style={{ minWidth: 0 }}>
    <div
      style={{
        fontSize: size,
        fontWeight: 800,
        color: GREEN,
        lineHeight: 1,
        fontVariantNumeric: "tabular-nums",
        textShadow: shadow,
        whiteSpace: "nowrap",
        textTransform: "uppercase",
      }}
    >
      {value}
    </div>
    <div
      style={{
        marginTop: Math.round(size * 0.2),
        fontSize: Math.max(13, Math.round(size * 0.34)),
        fontWeight: 800,
        letterSpacing: 4,
        color: INK,
        lineHeight: 1,
        textShadow: shadow,
        whiteSpace: "nowrap",
        textTransform: "uppercase",
      }}
    >
      {label}
    </div>
  </div>
);

export interface PlayerCardProps {
  slug: string;
  /** false renders on a transparent canvas for compositing. */
  background?: boolean;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({ slug, background = true }) => {
  const p = PROFILES_BY_SLUG[slug];
  if (!p) throw new Error(`no built player profile for "${slug}" — run npm run players:build`);

  // Oldest event at the top, latest at the bottom, so the timeline ends next
  // to the career totals. Each row is sized by its finish, and the gap between
  // two rows follows their sizes, so a Top 8 gets room and a 1000th does not.
  const rows = p.results;
  const n = rows.length;
  const factors = rows.map((r) => finishScale(r.rank));
  // Spacing follows the sizes, except a Best Of row never pitches tighter than
  // a normal one: its crown keeps full size and needs the room.
  const weights = rows.map((r, i) => (r.bestOf ? Math.max(factors[i], 1) : factors[i]));
  const gaps = weights.slice(1).map((w, i) => (weights[i] + w) / 2);
  const span = gaps.reduce((t, g) => t + g, 0);
  const base = n > 1 ? Math.min(ROW_PITCH, (ROW_LAST - ROW_TOP) / span) : ROW_PITCH;
  const ys: number[] = [ROW_TOP];
  for (const g of gaps) ys.push(ys[ys.length - 1] + base * g);
  // A long career tightens the base pitch; the type and the crowns shrink
  // with it so nothing stacks. A crowned row is never pitched under 0.85×base
  // from a neighbour (see `weights`), which is what the crown size keys off.
  const scale = Math.max(0.7, Math.min(1, base / ROW_PITCH));
  const bestOfSize = Math.round(Math.max(BEST_OF_MIN, Math.min(BEST_OF_MAX, base * 0.85 - 6)));
  const bestOfByChampion = new Map(p.bestOf.map((b) => [key(b.champion), b]));

  const name = p.name.toUpperCase();
  const nameSize = fitSize(name, 940, 180, 90);
  const record = `${p.wins}-${p.losses}-${p.ties}`;
  const pct = `${(p.matchWinPct * 100).toFixed(1)}%`;
  // The hero stat is upright, so no condensing in the fit.
  const pctSize = Math.min(104, Math.floor(330 / (textWidth(pct) * 1.04)));

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: background ? "#0d0d0d" : "transparent" }}>
      {background ? (
        <AbsoluteFill>
          <Img src={staticFile("brand/players/background.png")} style={{ width: "100%", height: "100%" }} />
        </AbsoluteFill>
      ) : null}

      {/* Headshot, the main feature: bleeds off the bottom-left. */}
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <Img
          src={staticFile(`players/headshots/${p.headshot ?? "_default.png"}`)}
          style={{
            position: "absolute",
            left: HEADSHOT.left,
            top: HEADSHOT.top,
            height: HEADSHOT.height,
            opacity: p.headshot ? 1 : 0.5,
            filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.55))",
          }}
        />
      </AbsoluteFill>
      {background ? (
        <>
          {/* Grade the right-hand side so the timeline reads over the cut-out's
              shoulder, and the lower third so the handle and totals read. */}
          <AbsoluteFill
            style={{
              background: `linear-gradient(to right, rgba(${DARK},0) 40%, rgba(${DARK},0.72) 66%, rgba(${DARK},0.82) 100%)`,
            }}
          />
          <AbsoluteFill
            style={{ background: `linear-gradient(to bottom, rgba(${DARK},0) 60%, rgba(${DARK},0.72) 100%)` }}
          />
          <AbsoluteFill>
            <Img src={staticFile("brand/players/foreground.png")} style={{ width: "100%", height: "100%" }} />
          </AbsoluteFill>
        </>
      ) : null}

      {/* Timeline rule, then one row per event. */}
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
        <Row
          key={r.event}
          r={r}
          y={Math.round(ys[i])}
          scale={scale * factors[i]}
          bestOfSize={bestOfSize}
          bestOf={r.bestOf && r.champion ? bestOfByChampion.get(key(r.champion)) ?? null : null}
        />
      ))}

      {/* Match win rate as the hero stat, lower left, straight on the cut-out
          with a drop shadow doing the lifting; the label on a highlight bar. */}
      <div style={{ position: "absolute", left: 90, top: 904 }}>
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
      {/* The record, tagged at the hero stat's corner, same treatment. */}
      <div style={{ position: "absolute", left: 410, top: 1026 }}>
        <div
          style={{
            fontSize: 34,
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
      {/* The four counts, 2×2, to the right. */}
      <div style={{ position: "absolute", left: 683, top: 905, width: 350, display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: 28, columnGap: 20 }}>
        <Stat value={String(p.events)} label="Events" />
        <Stat value={String(p.day2s)} label="Day 2s" />
        <Stat value={String(p.top8s)} label="Top 8s" />
        <Stat value={String(p.titles)} label="Wins" />
      </div>

      {/* Handle along the bottom, outlined so it reads over the cut-out. */}
      <div style={{ position: "absolute", left: 52, top: 1237 - Math.round(nameSize * 0.86) }}>
        <div style={condensed("left")}>
          <Outlined text={name} size={nameSize} />
        </div>
      </div>
      {p.teamName ? (
        <div style={{ position: "absolute", right: CARD_W - 1029, top: 1294 - Math.round(44 * 0.86), textAlign: "right" }}>
          <div style={{ ...condensed("right"), ...display, fontSize: 44, color: GREEN, textShadow: shadow }}>{p.teamName}</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
