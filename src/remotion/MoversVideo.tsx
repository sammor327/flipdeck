import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { gameBySlug } from "../lib/constants";
import { arrow, directionOf, formatMoney, formatSignedPercent } from "../lib/format";
import { areaPath, buildChart, linePath } from "../lib/social/chart";
import {
  BAD,
  BORDER,
  GOOD,
  INK,
  INK_2,
  MUTED,
  PAGE,
  SURFACE_2,
  TES_BLUE,
  TES_GREEN,
  VIDEO_FONT,
} from "../lib/social/tokens";
import { CardFace } from "./CardFace";
import "./fonts";
import type { MoversVideoProps, RecapEntry, VideoMover } from "./props";
import { cardScene, DURATION_FRAMES, INTRO_FRAMES, OUTRO_FRAMES, SCENE_OUT_FRAMES } from "./timeline";

// The 20s daily-movers video, Turn'em Sideways branded: intro → one scene per
// mover (art, price count-up from yesterday's implied price, delta pill pop,
// sparkline draw-on) → recap outro. Brand chrome uses the TES purple gradient
// + Aktiv Grotesk; per-game accents stay on the card art; deltas keep the
// arrow + sign accessibility rule.

const MARGIN = 72;

const TES_GRADIENT = `linear-gradient(100deg, ${TES_BLUE}, ${TES_GREEN})`;

/** Gradient-filled text, the CSS way (background-clip). */
const gradientText: React.CSSProperties = {
  background: TES_GRADIENT,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
};

function deltaColor(delta: number): string {
  const dir = directionOf(delta);
  return dir === "up" ? GOOD : dir === "down" ? BAD : MUTED;
}

/** Fade+rise-in driven by a no-overshoot spring, delayed by `delay` frames. */
function useRise(delay: number, distance = 60): React.CSSProperties {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return { opacity: s, transform: `translateY(${(1 - s) * distance}px)` };
}

/** Whole-scene exit: fade and drift up over the final `outFrames`. */
function useExit(durationInFrames: number, outFrames = SCENE_OUT_FRAMES): React.CSSProperties {
  const frame = useCurrentFrame();
  const start = durationInFrames - outFrames;
  const opacity = interpolate(frame, [start, durationInFrames - 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [start, durationInFrames - 1], [0, -50], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return { opacity, transform: `translateY(${y}px)` };
}

const Intro: React.FC<{ gameName: string; dateLabel: string }> = ({ gameName, dateLabel }) => {
  const exit = useExit(INTRO_FRAMES);
  return (
    <AbsoluteFill style={{ padding: MARGIN, justifyContent: "center", ...exit }}>
      <div style={useRise(0)}>
        <Img src={staticFile("brand/tes-logo.png")} style={{ width: 640, display: "block" }} />
      </div>
      <div style={{ ...useRise(8), fontSize: 104, fontWeight: 800, color: INK, lineHeight: 1, marginTop: 64 }}>
        {gameName.toUpperCase()}
      </div>
      <div style={{ ...useRise(14), fontSize: 82, fontWeight: 800, marginTop: 26, ...gradientText }}>
        DAILY TOP MOVERS
      </div>
      <div style={{ ...useRise(20), fontSize: 38, fontWeight: 500, color: MUTED, marginTop: 30 }}>
        {dateLabel} · Biggest 1-week average moves
      </div>
      <div style={{ ...useRise(24), fontSize: 32, fontWeight: 500, color: MUTED, marginTop: 10 }}>
        TCGplayer market · Near Mint
      </div>
    </AbsoluteFill>
  );
};

/**
 * The full stock chart: gridlines + price labels in a left gutter, area fill,
 * line that draws on, markers that pop in as the line passes them, date ticks
 * along the bottom.
 */
const PriceChart: React.FC<{ series: { t: number; p: number }[]; color: string; width: number; height: number }> = ({
  series,
  color,
  width,
  height,
}) => {
  const frame = useCurrentFrame();
  const GUTTER = 96;
  const LABEL_ROW = 40;
  const plot = { x: GUTTER, y: 0, w: width - GUTTER, h: height - LABEL_ROW };
  const chart = buildChart(series, plot, { maxLinePoints: 140, markerCount: 8 });
  if (!chart) return null;

  const progress = interpolate(frame, [16, 66], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const axisIn = interpolate(frame, [10, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const last = chart.markers[chart.markers.length - 1];

  return (
    <svg width={width} height={height} style={{ overflow: "visible", display: "block" }}>
      <g opacity={axisIn}>
        {chart.yTicks.map((t) => (
          <g key={t.label}>
            <line x1={plot.x} y1={t.y} x2={plot.x + plot.w} y2={t.y} stroke={BORDER} strokeWidth={2} />
            <text x={GUTTER - 16} y={t.y + 8} fontSize={24} fill={MUTED} textAnchor="end" fontWeight={500}>
              {t.label}
            </text>
          </g>
        ))}
        {chart.xTicks.map((t) => (
          <text
            key={t.label + t.x}
            x={t.x}
            y={plot.h + 34}
            fontSize={24}
            fill={MUTED}
            textAnchor={t.anchor}
            fontWeight={500}
          >
            {t.label}
          </text>
        ))}
      </g>
      <path d={areaPath(chart.line, plot)} fill={color} opacity={0.12 * progress} />
      <path
        d={linePath(chart.line)}
        fill="none"
        stroke={color}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - progress}
      />
      {chart.markers.map((m, i) => {
        // Each marker pops once the draw-on front passes its position.
        const at = (m.x - plot.x) / plot.w;
        const visible = progress >= at - 0.02;
        return <circle key={m.t} cx={m.x} cy={m.y} r={i === chart.markers.length - 1 ? 0 : 6.5} fill={color} opacity={visible ? 1 : 0} />;
      })}
      {progress > 0.97 ? <circle cx={last.x} cy={last.y} r={11} fill={color} stroke={INK} strokeWidth={3} /> : null}
    </svg>
  );
};

const CardScene: React.FC<{ mover: VideoMover; accent: string; durationInFrames: number }> = ({
  mover,
  accent,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const exit = useExit(durationInFrames);
  const color = deltaColor(mover.movePct);

  // The price counts up (or down) from yesterday's implied price to today's —
  // the number tells the story of the move before the pill lands.
  const prevPrice = mover.price / (1 + mover.movePct / 100);
  const countedPrice = interpolate(frame, [12, 42], [prevPrice, mover.price], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const pillPop = spring({ frame: frame - 40, fps, config: { damping: 11, stiffness: 130, mass: 0.8 } });

  const deltaText = `${arrow(directionOf(mover.movePct))} ${formatSignedPercent(mover.movePct)}`;
  const setLine = `${mover.setName} · ${mover.setCode} #${mover.collectorNumber} · ${mover.rarity}${
    mover.finish !== "nonfoil" ? ` · ${mover.finish}` : ""
  }`;

  const dirColor = mover.directionLabel === "DROP" ? BAD : GOOD;

  return (
    <AbsoluteFill style={{ padding: `120px ${MARGIN}px`, alignItems: "center", ...exit }}>
      <div style={{ ...useRise(0, 40), display: "flex", alignItems: "center", gap: 18 }}>
        <span
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            border: `3px solid ${dirColor}`,
            backgroundColor: SURFACE_2,
            display: "grid",
            placeItems: "center",
            fontSize: 34,
            fontWeight: 800,
            color: dirColor,
          }}
        >
          {mover.rank}
        </span>
        <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: 6, color: dirColor }}>
          {mover.directionLabel === "DROP" ? "TOP DROP" : "TOP GAINER"}
        </span>
        <span
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: 2,
            color: INK_2,
            border: `2px solid ${BORDER}`,
            borderRadius: 20,
            padding: "6px 18px",
          }}
        >
          {mover.categoryLabel}
        </span>
      </div>

      <div style={{ ...useRise(4, 80), marginTop: 36 }}>
        <CardFace mover={mover} accent={accent} width={460} />
      </div>

      <div
        style={{
          ...useRise(10),
          fontSize: 54,
          fontWeight: 800,
          color: INK,
          marginTop: 40,
          textAlign: "center",
          maxWidth: 920,
          lineHeight: 1.15,
        }}
      >
        {mover.name}
      </div>
      <div style={{ ...useRise(14), fontSize: 31, fontWeight: 500, color: MUTED, marginTop: 14, textAlign: "center" }}>
        {setLine}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 34, marginTop: 32 }}>
        <div style={{ ...useRise(12), fontSize: 100, fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>
          {formatMoney(countedPrice)}
        </div>
        <div
          style={{
            opacity: Math.min(1, pillPop),
            transform: `scale(${0.4 + 0.6 * pillPop})`,
            border: `4px solid ${color}`,
            backgroundColor: SURFACE_2,
            color,
            borderRadius: 60,
            padding: "16px 36px",
            fontSize: 48,
            fontWeight: 800,
          }}
        >
          {deltaText}
        </div>
      </div>
      <div style={{ ...useRise(16), fontSize: 28, fontWeight: 500, color: MUTED, marginTop: 16 }}>
        prior week avg {formatMoney(prevPrice)} · 1-week average move
      </div>

      <div style={{ ...useRise(18, 40), marginTop: 48 }}>
        <PriceChart series={mover.series} color={color} width={930} height={300} />
      </div>
    </AbsoluteFill>
  );
};

const RecapRow: React.FC<{ entry: RecapEntry; index: number; delay: number }> = ({ entry, index, delay }) => {
  const color = deltaColor(entry.movePct);
  return (
    <div
      style={{
        ...useRise(delay, 30),
        display: "flex",
        alignItems: "center",
        gap: 12,
        backgroundColor: "#161615",
        border: `2px solid ${BORDER}`,
        borderRadius: 12,
        padding: "9px 16px",
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 800, color: TES_BLUE, width: 26, flex: "none", fontVariantNumeric: "tabular-nums" }}>
        {index + 1}
      </div>
      <div
        style={{
          fontSize: 23,
          fontWeight: 800,
          color: INK,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          flex: 1,
        }}
      >
        {entry.name}
      </div>
      <div style={{ fontSize: 23, fontWeight: 800, color, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", flex: "none" }}>
        {arrow(directionOf(entry.movePct))} {formatSignedPercent(entry.movePct)}
      </div>
    </div>
  );
};

const RecapHeader: React.FC<{ label: string; color: string; delay: number }> = ({ label, color, delay }) => {
  const t = 20;
  const up = label.includes("GAINER");
  return (
    <div style={{ ...useRise(delay, 30), display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
      <svg width={t} height={t} style={{ display: "block" }}>
        {up ? (
          <path d={`M${t / 2} 0 L${t} ${t} L0 ${t} Z`} fill={color} />
        ) : (
          <path d={`M0 0 L${t} 0 L${t / 2} ${t} Z`} fill={color} />
        )}
      </svg>
      <span style={{ fontSize: 25, fontWeight: 800, letterSpacing: 4, color }}>{label}</span>
    </div>
  );
};

// Two columns (Gainers | Drops), 6 rows each — the recap of the full 6↑/6↓
// board, which won't fit as a single stacked list.
const RecapColumn: React.FC<{ label: string; color: string; rows: RecapEntry[]; baseDelay: number }> = ({
  label,
  color,
  rows,
  baseDelay,
}) => (
  <div style={{ flex: 1, minWidth: 0 }}>
    <RecapHeader label={label} color={color} delay={baseDelay} />
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {rows.slice(0, 6).map((entry, i) => (
        <RecapRow key={entry.name} entry={entry} index={i} delay={baseDelay + 3 + i * 2} />
      ))}
    </div>
  </div>
);

const Outro: React.FC<{ recap: MoversVideoProps["recap"]; metaEvents: string[]; dateLabel: string }> = ({
  recap,
  metaEvents,
  dateLabel,
}) => {
  const credit = metaEvents.length
    ? `Prices: TCGplayer · Prioritized by last ${metaEvents.length} RQs (Rift Registry)`
    : "Data: TCGplayer via tcgcsv";
  return (
    <AbsoluteFill style={{ padding: MARGIN, justifyContent: "center" }}>
      <div style={{ ...useRise(0), fontSize: 50, fontWeight: 800, color: INK }}>Today&apos;s top movers</div>
      <div style={{ ...useRise(3), fontSize: 27, fontWeight: 500, color: MUTED, marginTop: 6, marginBottom: 26 }}>
        {dateLabel} · 1-week average
      </div>
      <div style={{ display: "flex", gap: 28 }}>
        <RecapColumn label="GAINERS" color={GOOD} rows={recap.gainers} baseDelay={6} />
        <RecapColumn label="DROPS" color={BAD} rows={recap.losers} baseDelay={10} />
      </div>
      <div style={{ ...useRise(30), marginTop: 40 }}>
        <Img src={staticFile("brand/tes-logo.png")} style={{ width: 300, display: "block" }} />
      </div>
      <div style={{ ...useRise(34), fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 16 }}>
        {credit} · Not financial advice
      </div>
    </AbsoluteFill>
  );
};

export const MoversVideo: React.FC<MoversVideoProps> = ({ gameSlug, dateLabel, movers, recap, metaEvents }) => {
  const game = gameBySlug(gameSlug);
  const accent = game?.accentColor ?? "#199e70"; // per-game accent, card art only
  const gameName = game?.name ?? gameSlug;
  const shown = movers.slice(0, 4); // 3 gainers + 1 drop

  return (
    <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      {/* The brand's own background plates (public/brand/bg/GenericBG*.png):
          cover-cropped grain everywhere; the arrow plates composited at NATIVE
          scale so the arrow shapes stay exactly as drawn — same offsets as the
          static graphic (render.ts). */}
      <PlateBg file="GenericBG3.png" cover drift={false} />
      <Sequence durationInFrames={INTRO_FRAMES}>
        <PlateBg file="GenericBG1.png" left={-740} top={0} />
      </Sequence>
      <Sequence from={DURATION_FRAMES - OUTRO_FRAMES} durationInFrames={OUTRO_FRAMES}>
        <PlateBg file="GenericBG2.png" left={-840} top={840} />
      </Sequence>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 16, background: TES_GRADIENT }} />
      <Sequence durationInFrames={INTRO_FRAMES}>
        <Intro gameName={gameName} dateLabel={dateLabel} />
      </Sequence>
      {shown.map((m, i) => {
        const w = cardScene(i, shown.length);
        return (
          <Sequence key={`${m.setCode}-${m.collectorNumber}`} from={w.from} durationInFrames={w.duration}>
            <CardScene mover={m} accent={accent} durationInFrames={w.duration} />
          </Sequence>
        );
      })}
      <Sequence from={DURATION_FRAMES - OUTRO_FRAMES} durationInFrames={OUTRO_FRAMES}>
        <Outro recap={recap} metaEvents={metaEvents} dateLabel={dateLabel} />
      </Sequence>
    </AbsoluteFill>
  );
};

/**
 * A background plate. `cover` stretches the grain plate over the canvas;
 * otherwise the plate renders at native 1920×1080 with explicit offsets so
 * the arrow art keeps its exact drawn scale. Bookends drift very slowly.
 */
const PlateBg: React.FC<{ file: string; cover?: boolean; left?: number; top?: number; drift?: boolean }> = ({
  file,
  cover = false,
  left = 0,
  top = 0,
  drift = true,
}) => {
  const frame = useCurrentFrame();
  const scale = drift ? 1 + 0.00045 * frame : 1;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Img
        src={staticFile(`brand/bg/${file}`)}
        style={
          cover
            ? { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` }
            : { position: "absolute", left, top, width: 1920, height: 1080, transform: `scale(${scale})` }
        }
      />
    </AbsoluteFill>
  );
};
