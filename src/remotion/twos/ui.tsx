// 2v2-specific furniture: battlefield tiles, the turn cycle, the score track,
// rule rows and legend plates. The motion vocabulary (rise-ins, pops, exits,
// Split, brand plates) comes from ../kit/ui so these read as the same brand as
// the Convergence explainer.
import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig, spring } from "remotion";
import { BAD, GOOD, INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Bullet, Cross, GRADIENT, PANEL, ramp, Tick, useLayout, usePop, useRise } from "../kit/ui";
import { TWOS_CARDS } from "./cards.generated";
import type { LegendRef, Rule, Seat } from "./props";

// Scene, Panel, the icons, StepRow and Callout now live in kit/ui so the Cube
// set can share them; re-exported here so this set's imports are unchanged.
export { Bullet, Callout, Cross, PANEL, Panel, Scene, StepRow, Tick } from "../kit/ui";

/** Shadows kit's translucent SURFACE for every 2v2 graphic. */
export const SURFACE = PANEL;

/** You vs your partner, and by extension Team 1 vs Team 2. Deliberately not
 *  green/red — those stay reserved for "you may" / "you may not". */
export const YOU = TES_BLUE;
export const PARTNER = "#b06cff";
export const TEAM_COLORS: Record<1 | 2, string> = { 1: YOU, 2: PARTNER };

const TONE_ICON = { allow: Tick, deny: Cross, note: Bullet } as const;
const TONE_COLOR = { allow: GOOD, deny: BAD, note: TES_BLUE } as const;

/** A single "you may / you may not" line. */
export const RuleRow: React.FC<{ rule: Rule; delay: number; size?: number }> = ({ rule, delay, size = 34 }) => {
  const Icon = TONE_ICON[rule.tone];
  return (
    <div style={{ ...useRise(delay, 26), display: "flex", alignItems: "flex-start", gap: 20 }}>
      <div style={{ marginTop: size * 0.12 }}>
        <Icon size={size} color={TONE_COLOR[rule.tone]} />
      </div>
      <div style={{ fontSize: size, fontWeight: 500, color: INK, lineHeight: 1.28 }}>{rule.text}</div>
    </div>
  );
};

// ── Battlefields ────────────────────────────────────────────────────────────

export type TileState = "open" | "you" | "partner" | "new";

const TILE_STYLE: Record<TileState, { border: string; fill: string; ink: string }> = {
  open: { border: "rgba(255,255,255,0.22)", fill: "rgba(255,255,255,0.05)", ink: INK },
  you: { border: YOU, fill: `${YOU}1f`, ink: YOU },
  partner: { border: PARTNER, fill: `${PARTNER}1f`, ink: PARTNER },
  new: { border: "transparent", fill: "transparent", ink: "#07120a" },
};

/**
 * A battlefield as a flag tile. `state` says who controls it (or marks the extra
 * one 2v2 adds); `struck` is the separate question of whether you may score it,
 * so a tile can stay visibly your teammate's while being crossed out for you.
 */
export const BattlefieldTile: React.FC<{
  label: string;
  caption?: string;
  state?: TileState;
  struck?: boolean;
  delay: number;
  width?: number;
}> = ({ label, caption, state = "open", struck = false, delay, width = 250 }) => {
  const s = TILE_STYLE[state];
  const isNew = state === "new";
  return (
    <div
      style={{
        ...usePop(delay),
        width,
        padding: "28px 22px",
        borderRadius: 22,
        border: `3px solid ${struck ? BAD : s.border}`,
        background: isNew ? GRADIENT : s.fill,
        textAlign: "center",
        position: "relative",
        opacity: struck ? 0.72 : 1,
      }}
    >
      <svg width={44} height={44} viewBox="0 0 24 24" fill="none" style={{ marginBottom: 10 }}>
        <path d="M6 21V4" stroke={s.ink} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M6 4.6h11.5l-2.6 4.2 2.6 4.2H6z" fill={s.ink} opacity={0.95} />
      </svg>
      <div style={{ fontSize: 30, fontWeight: 800, color: s.ink, letterSpacing: 1 }}>{label}</div>
      {caption ? (
        <div style={{ fontSize: 22, fontWeight: 500, color: isNew ? "rgba(7,18,10,0.75)" : MUTED, marginTop: 8 }}>
          {caption}
        </div>
      ) : null}
      {struck ? (
        // Corner to corner across the whole tile, so it reads as "not this one"
        // rather than as a line through the label.
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        >
          <path d="M6 94 L94 6" stroke={BAD} strokeWidth={5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
    </div>
  );
};

// ── Score track ─────────────────────────────────────────────────────────────

/**
 * The point track. `filled` pips are lit; pips past `soloTarget` are drawn as
 * the extra distance 2v2 adds, so the 8 → 11 change reads without a caption.
 */
export const ScoreTrack: React.FC<{
  total: number;
  soloTarget: number;
  filled: number;
  delay: number;
  extraReveal: number;
  /** Sits after the last pip, e.g. "+3 TO WIN" — fades in with the extras. */
  extraLabel?: string;
}> = ({ total, soloTarget, filled, delay, extraReveal, extraLabel }) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  const size = landscape ? 88 : 78;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: landscape ? 10 : 12, flexWrap: "wrap" }}>
      {Array.from({ length: total }, (_, i) => {
        const extra = i >= soloTarget;
        const appear = ramp(frame, delay + i * 3, delay + i * 3 + 8) * (extra ? extraReveal : 1);
        const lit = i < filled;
        return (
          <div
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: size * 0.44,
              fontWeight: 800,
              opacity: appear,
              transform: `scale(${0.6 + 0.4 * appear})`,
              background: lit ? GRADIENT : "rgba(255,255,255,0.05)",
              border: `2px solid ${lit ? "transparent" : extra ? YOU : "rgba(255,255,255,0.16)"}`,
              color: lit ? "#07120a" : extra ? YOU : MUTED,
            }}
          >
            {i + 1}
          </div>
        );
      })}
      {extraLabel ? (
        <div
          style={{
            marginLeft: 16,
            opacity: extraReveal,
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: 4,
            color: YOU,
            whiteSpace: "nowrap",
          }}
        >
          {extraLabel}
        </div>
      ) : null}
    </div>
  );
};

// ── Turn order ──────────────────────────────────────────────────────────────

export const SeatToken: React.FC<{ seat: Seat; active: boolean; delay: number }> = ({ seat, active, delay }) => {
  const color = TEAM_COLORS[seat.team];
  return (
    <div
      style={{
        ...usePop(delay),
        minWidth: 210,
        padding: "22px 18px",
        borderRadius: 20,
        textAlign: "center",
        border: `3px solid ${color}`,
        backgroundColor: active ? color : `${color}14`,
        boxShadow: active ? `0 0 42px ${color}66` : "none",
        transition: "none",
      }}
    >
      <div
        style={{
          fontSize: 24,
          fontWeight: 800,
          letterSpacing: 4,
          color: active ? "#07120a" : color,
        }}
      >
        TEAM {seat.team}
      </div>
      <div
        style={{
          fontSize: 52,
          fontWeight: 800,
          lineHeight: 1.1,
          color: active ? "#07120a" : INK,
        }}
      >
        {seat.slot}
      </div>
    </div>
  );
};

/** Chevron between seats in the turn strip. */
export const Chevron: React.FC<{ delay: number }> = ({ delay }) => (
  <svg width={34} height={34} viewBox="0 0 24 24" fill="none" style={{ ...usePop(delay), flex: "none" }}>
    <path d="M9 5l7 7-7 7" stroke={MUTED} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ── Lists and plates ────────────────────────────────────────────────────────

/**
 * A legend as a card-shaped plate. Tags are the script's own role descriptors
 * — never an inferred domain, because the script only ever names one (Ruin
 * Runner, Body).
 */
export const LegendPlate: React.FC<{
  legend: LegendRef;
  role?: string;
  accent?: string;
  delay: number;
  width?: number;
}> = ({ legend, role, accent = TES_BLUE, delay, width = 320 }) => (
  <div
    style={{
      ...useRise(delay, 34),
      width,
      borderRadius: 22,
      border: `2px solid ${accent}66`,
      backgroundColor: `${accent}12`,
      overflow: "hidden",
    }}
  >
    {role ? (
      <div
        style={{
          padding: "12px 20px",
          backgroundColor: accent,
          color: "#07120a",
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: 5,
        }}
      >
        {role}
      </div>
    ) : null}
    <div style={{ padding: "22px 24px 26px" }}>
      <div style={{ fontSize: 40, fontWeight: 800, color: INK, lineHeight: 1.08 }}>{legend.name}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        {legend.tags.map((tag) => (
          <div
            key={tag}
            style={{
              padding: "7px 14px",
              borderRadius: 999,
              border: `1.5px solid ${accent}55`,
              fontSize: 21,
              fontWeight: 500,
              color: INK_2,
              whiteSpace: "nowrap",
            }}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  </div>
);

/**
 * Section head for the 2v2 set. Shadows kit's SceneHead so the eyebrow renders
 * as a filled gradient pill — the same label treatment as the BATTLEFIELDS /
 * CHAMPION / SIDEBOARD tabs on the TES decklist plates.
 */
export const SceneHead: React.FC<{ eyebrow: string; title: string; delay?: number; size?: number }> = ({
  eyebrow,
  title,
  delay = 0,
  size = 82,
}) => (
  <div style={{ marginBottom: 40 }}>
    <div
      style={{
        ...useRise(delay, 24),
        display: "inline-flex",
        alignItems: "center",
        padding: "9px 20px",
        borderRadius: 10,
        background: GRADIENT,
        color: "#07120a",
        fontSize: 26,
        fontWeight: 800,
        letterSpacing: 5,
      }}
    >
      {eyebrow}
    </div>
    <div style={{ ...useRise(delay + 3), fontSize: size, fontWeight: 800, color: INK, lineHeight: 1.02, marginTop: 16 }}>
      {title}
    </div>
  </div>
);

const CompareItem: React.FC<{
  text: string;
  Icon: React.FC<{ size?: number; color?: string }> | null;
  delay: number;
}> = ({ text, Icon, delay }) => (
  <div style={{ ...useRise(delay, 18), display: "flex", gap: 14, alignItems: "flex-start" }}>
    {Icon ? (
      <div style={{ marginTop: 3 }}>
        <Icon size={26} />
      </div>
    ) : null}
    <div style={{ fontSize: 28, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{text}</div>
  </div>
);

/** Heading + list column, used wherever two ideas are set against each other. */
export const CompareColumn: React.FC<{
  heading: string;
  sub?: string;
  items: string[];
  accent: string;
  delay: number;
  icon?: "tick" | "cross" | "none";
  /** Card slugs shown beneath the list — the examples, as the actual cards. */
  cards?: string[];
  cardWidth?: number;
}> = ({ heading, sub, items, accent, delay, icon = "none", cards, cardWidth = 150 }) => {
  const Icon = icon === "tick" ? Tick : icon === "cross" ? Cross : null;
  return (
    <div
      style={{
        ...useRise(delay, 32),
        flex: 1,
        minWidth: 0,
        padding: 34,
        borderRadius: 24,
        border: `2px solid ${accent}55`,
        backgroundColor: `${accent}10`,
      }}
    >
      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 4, color: accent }}>{heading}</div>
      {sub ? (
        <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, marginTop: 12, lineHeight: 1.3 }}>{sub}</div>
      ) : null}
      <div style={{ height: 2, backgroundColor: `${accent}44`, margin: "24px 0" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {items.map((item, i) => (
          <CompareItem key={item} text={item} Icon={Icon} delay={delay + 8 + i * 5} />
        ))}
      </div>
      {cards?.some(hasCard) ? (
        <div style={{ display: "flex", gap: 14, marginTop: 26, flexWrap: "wrap" }}>
          {cards.filter(hasCard).map((slug, i) => (
            <CardImg key={slug} slug={slug} width={cardWidth} rotate={i % 2 ? 3 : -3} delay={delay + 18 + i * 6} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

// ── Real card art ───────────────────────────────────────────────────────────

/** 716×1000 is what the TCGplayer CDN serves — see scripts/twos/sync-cards.ts. */
export const CARD_ASPECT = 716 / 1000;

export function hasCard(slug: string): boolean {
  return Boolean(TWOS_CARDS[slug]);
}

export function cardName(slug: string): string | null {
  return TWOS_CARDS[slug]?.name ?? null;
}

/**
 * A real Riftbound card, tilted and drop-shadowed the way the TES thumbnails
 * and decklist plates present them. Renders nothing when the slug has no
 * vendored art, so callers can fall back to a text plate.
 */
export const CardImg: React.FC<{
  slug: string;
  width: number;
  /** Final tilt in degrees; the card rotates into it as it rises. */
  rotate?: number;
  delay: number;
  accent?: string;
  caption?: string;
}> = ({ slug, width, rotate = 0, delay, accent, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  const card = TWOS_CARDS[slug];
  if (!card) return null;
  return (
    <div
      style={{
        width,
        flex: "none",
        opacity: s,
        transform: `translateY(${(1 - s) * 44}px) rotate(${rotate * s}deg)`,
      }}
    >
      <Img
        src={staticFile(`twos-cards/${card.file}`)}
        style={{
          width: "100%",
          display: "block",
          borderRadius: width * 0.052,
          boxShadow: `0 26px 64px rgba(0,0,0,0.7)${accent ? `, 0 0 0 3px ${accent}` : ""}`,
        }}
      />
      {caption ? (
        <div
          style={{
            marginTop: 14,
            textAlign: "center",
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 3,
            color: accent ?? INK_2,
          }}
        >
          {caption}
        </div>
      ) : null}
    </div>
  );
};

const FAN_TILTS = [-7, 4, -3, 6, -5];

/**
 * Overlapping row of cards, alternately tilted — the "hand of cards" treatment
 * from the TES card-reveal plates. Slugs without art are skipped rather than
 * leaving a hole.
 */
export const CardFan: React.FC<{
  slugs: string[];
  width: number;
  delay: number;
  /** Pixels each card laps over the previous one. */
  overlap?: number;
  accent?: string;
}> = ({ slugs, width, delay, overlap = 0, accent }) => {
  const present = slugs.filter(hasCard);
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {present.map((slug, i) => (
        <div key={slug} style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: i, position: "relative" }}>
          <CardImg
            slug={slug}
            width={width}
            rotate={FAN_TILTS[i % FAN_TILTS.length]}
            delay={delay + i * 7}
            accent={accent}
          />
        </div>
      ))}
    </div>
  );
};

