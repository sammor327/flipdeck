// Promising Future-specific furniture: seat chips, chain items, chain stacks
// and the state strips that walk a chain through time. The motion vocabulary
// (rise-ins, pops, exits, brand plates) comes from ../kit/ui so this set reads
// as the same brand as the 2v2 and Cube sets.
import React from "react";
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BAD, GOOD, INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { mixHex } from "../kit/color";
import { Cross, GRADIENT, HAIRLINE, PANEL, Scene as KitScene, Tick, useLayout, usePop, useRise } from "../kit/ui";
import { PF_CARDS } from "./cards.generated";
import type { ChainItemSpec, SeatId } from "./props";

// Scene chrome shared with the other sets. Panel, Callout and Chip are NOT
// re-exported from kit: this set's primary output is transparent overlays, so
// its versions below trade the kit's translucent accent washes for solid dark
// blends that hold their text over any footage.
export { Bullet, Cross, Footnote, PANEL, StepRow, Tick } from "../kit/ui";

/**
 * Every graphic in this set anchors to the top-left of frame (kit's Scene
 * centers vertically) so the overlays land at the same origin in the edit.
 */
export const Scene: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => (
  <KitScene duration={duration} justify="flex-start">
    {children}
  </KitScene>
);

/** Near-black the accent blends sit on — reads over light and dark footage. */
const BASE = "#101010";

/** Solid stand-in for the kit's `${accent}14`-style translucent washes. */
export function blend(accent: string, t: number): string {
  return mixHex(BASE, accent, t);
}

/** Surface card — kit Panel, but accent fills stay opaque for overlay work. */
export const Panel: React.FC<{
  children: React.ReactNode;
  delay: number;
  accent?: string;
  pad?: number;
}> = ({ children, delay, accent, pad = 32 }) => (
  <div
    style={{
      ...useRise(delay, 30),
      padding: pad,
      borderRadius: 24,
      border: `2px solid ${accent ?? HAIRLINE}`,
      backgroundColor: accent ? blend(accent, 0.1) : PANEL,
    }}
  >
    {children}
  </div>
);

/** Full-width emphasis strip: a plain bordered box, identical for every
 *  graphic. `tone` is accepted for call-site compatibility but no longer
 *  styles anything, by request. */
export const Callout: React.FC<{
  children: React.ReactNode;
  delay: number;
  tone?: "brand" | "deny";
}> = ({ children, delay }) => (
  <div
    style={{
      ...useRise(delay, 26),
      padding: "24px 30px",
      borderRadius: 14,
      border: "2px solid rgba(255,255,255,0.35)",
      backgroundColor: "rgba(12,12,12,0.92)",
      fontSize: 32,
      fontWeight: 500,
      color: INK,
      lineHeight: 1.3,
    }}
  >
    {children}
  </div>
);

/** Outlined fact chip — kit Chip on a solid dark pill. */
export const Chip: React.FC<{ children: React.ReactNode; delay: number; accent?: string }> = ({
  children,
  delay,
  accent,
}) => {
  const { landscape } = useLayout();
  return (
    <div
      style={{
        ...usePop(delay),
        display: "inline-flex",
        alignItems: "center",
        padding: landscape ? "12px 22px" : "14px 26px",
        borderRadius: 999,
        border: `2px solid ${accent ?? "rgba(255,255,255,0.3)"}`,
        backgroundColor: "rgba(12,12,12,0.92)",
        fontSize: landscape ? 26 : 30,
        fontWeight: 500,
        color: accent ?? INK,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
};

/**
 * Seat colors, keyed by team letter: every A-seat (the Turn Player's side) is
 * TES blue, B-seats are the purple the 2v2 set uses for "the other seat"; C
 * and D exist only in FFA. Green/red stay reserved for "may / may not".
 */
export const SEAT_COLORS: Record<string, string> = {
  A: TES_BLUE,
  B: "#b06cff",
  C: "#ff8f5e",
  D: "#ffd166",
};

export function seatColor(seat: SeatId): string {
  return SEAT_COLORS[seat[0]] ?? TES_BLUE;
}

/**
 * Section head with the gradient-pill eyebrow — the same label treatment as
 * the 2v2 set and the TES decklist plates.
 */
export const SceneHead: React.FC<{ eyebrow: string; title: string; delay?: number; size?: number }> = ({
  eyebrow,
  title,
  delay = 0,
  // One head size across the set, so the graphics read as one deck.
  size = 64,
}) => (
  <div style={{ marginBottom: 36 }}>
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

// ── Seats ───────────────────────────────────────────────────────────────────

/** A seat as a small colored token — the A/B/C/D of the article's notation. */
export const SeatChip: React.FC<{ seat: SeatId; delay: number; size?: number }> = ({ seat, delay, size = 64 }) => {
  const color = seatColor(seat);
  return (
    <div
      style={{
        ...usePop(delay),
        width: seat.length > 1 ? size * 1.25 : size,
        height: size,
        borderRadius: size * 0.24,
        border: `3px solid ${color}`,
        backgroundColor: blend(color, 0.14),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.44,
        fontWeight: 800,
        color,
        flex: "none",
      }}
    >
      {seat}
    </div>
  );
};

export const Chevron: React.FC<{ delay: number; size?: number }> = ({ delay, size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ ...usePop(delay), flex: "none" }}>
    <path d="M9 5l7 7-7 7" stroke={MUTED} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** "1V1 · A → B" as a labelled row of seat chips. */
export const OrderStrip: React.FC<{
  label: string;
  seats: SeatId[];
  note?: string;
  delay: number;
  chipSize?: number;
}> = ({ label, seats, note, delay, chipSize = 60 }) => (
  <div style={{ ...useRise(delay, 24), display: "flex", alignItems: "center", gap: 18 }}>
    <div style={{ width: 92, fontSize: 26, fontWeight: 800, letterSpacing: 3, color: MUTED, flex: "none" }}>{label}</div>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      {seats.map((seat, i) => (
        <React.Fragment key={`${seat}${i}`}>
          {i > 0 ? <Chevron delay={delay + 4 + i * 4} size={24} /> : null}
          <SeatChip seat={seat} delay={delay + 2 + i * 4} size={chipSize} />
        </React.Fragment>
      ))}
    </div>
    {note ? <div style={{ fontSize: 24, fontWeight: 500, color: INK_2, marginLeft: 10, lineHeight: 1.25 }}>{note}</div> : null}
  </div>
);

// ── Chain items ─────────────────────────────────────────────────────────────

const KIND_TAG: Record<string, string> = {
  card: "CARD",
  spell: "SPELL",
  unit: "UNIT / GEAR",
  trigger: "TRIGGER",
};

/**
 * One chain item as a bar: owner token, label, kind tag. Pending items render
 * the article's `~` — dashed border, washed fill, tilde badge; finalized items
 * go solid.
 */
export const ChainItemBar: React.FC<{
  item: ChainItemSpec;
  width: number;
  height?: number;
  fontScale?: number;
}> = ({ item, width, height = 58, fontScale = 1 }) => {
  const color = seatColor(item.owner);
  const pending = Boolean(item.pending);
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 14,
        border: pending ? `2.5px dashed ${color}99` : `2.5px solid ${color}`,
        backgroundColor: pending ? blend(color, 0.07) : blend(color, 0.2),
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 14px",
        opacity: pending ? 0.92 : 1,
      }}
    >
      <div
        style={{
          minWidth: height * 0.58,
          height: height * 0.58,
          padding: "0 6px",
          borderRadius: 9,
          backgroundColor: pending ? blend(color, 0.32) : color,
          color: pending ? color : "#07120a",
          fontSize: 21 * fontScale,
          fontWeight: 800,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
        }}
      >
        {item.owner}
      </div>
      <div
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: 24 * fontScale,
          fontWeight: 800,
          color: INK,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {item.label}
      </div>
      {/* The tag loses to the card name on narrow bars — captions carry the
          type there anyway. */}
      {width >= 310 ? (
        <div style={{ fontSize: 15 * fontScale, fontWeight: 800, letterSpacing: 2, color: MUTED, flex: "none" }}>
          {KIND_TAG[item.kind]}
        </div>
      ) : null}
      {pending ? (
        <div style={{ fontSize: 26 * fontScale, fontWeight: 800, color, flex: "none", lineHeight: 1 }}>~</div>
      ) : null}
    </div>
  );
};

/**
 * A chain as a pile: `items` run bottom → top exactly like the article's
 * brackets, so the last array entry renders as the TOP bar. An empty chain
 * draws the article's `[ ]`.
 */
export const ChainStack: React.FC<{
  items: ChainItemSpec[];
  width: number;
  barHeight?: number;
  fontScale?: number;
  /** Draw TOP / BOTTOM rail labels beside the pile. */
  rails?: boolean;
}> = ({ items, width, barHeight = 58, fontScale = 1, rails = false }) => {
  const gap = 8;
  const pile = [...items].reverse();
  const rail = (text: string) => (
    <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 3, color: MUTED }}>{text}</div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap, width }}>
      {rails && items.length ? rail("TOP: resolves first") : null}
      {pile.length ? (
        pile.map((item, i) => (
          <ChainItemBar key={`${item.owner}-${item.label}-${i}`} item={item} width={width} height={barHeight} fontScale={fontScale} />
        ))
      ) : (
        <div
          style={{
            width,
            height: barHeight,
            borderRadius: 14,
            border: `2.5px dashed rgba(255,255,255,0.3)`,
            backgroundColor: "rgba(10,10,10,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 20 * fontScale,
            fontWeight: 800,
            letterSpacing: 3,
            color: MUTED,
          }}
        >
          [ ] CHAIN EMPTY
        </div>
      )}
      {rails && items.length ? rail("BOTTOM: finalizes first") : null}
    </div>
  );
};

// ── State strips ────────────────────────────────────────────────────────────

export interface StripState {
  caption: string;
  items: ChainItemSpec[];
  tone?: "allow" | "deny";
}

/**
 * A chain walked through time: one mini pile per state, captions underneath,
 * chevrons between. Piles bottom-align so they grow upward like a real stack
 * of cards on the table.
 */
export const StateStrip: React.FC<{ states: StripState[]; delay?: number; step?: number }> = ({
  states,
  delay = 16,
  step = 16,
}) => {
  const { landscape } = useLayout();
  const n = states.length;
  const stateW = !landscape ? 280 : n <= 3 ? 440 : n === 4 ? 360 : 292;
  const barH = n <= 3 ? 62 : 54;
  const fontScale = n <= 3 ? 1 : 0.9;
  const maxItems = Math.max(1, ...states.map((s) => s.items.length));
  const stackH = maxItems * barH + (maxItems - 1) * 8;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flexWrap: "wrap", rowGap: 34 }}>
      {states.map((state, i) => {
        const d = delay + i * step;
        const ToneIcon = state.tone === "allow" ? Tick : state.tone === "deny" ? Cross : null;
        return (
          <React.Fragment key={i}>
            {i > 0 ? (
              <div style={{ height: stackH + 30, display: "flex", alignItems: "center" }}>
                <Chevron delay={d} size={26} />
              </div>
            ) : null}
            <div style={{ ...useRise(d, 26), width: stateW }}>
              <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 3, color: MUTED, marginBottom: 10 }}>
                STEP {i + 1}
              </div>
              <div style={{ height: stackH, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <ChainStack items={state.items} width={stateW} barHeight={barH} fontScale={fontScale} />
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 12 }}>
                {ToneIcon ? (
                  <div style={{ marginTop: 2 }}>
                    <ToneIcon size={22} color={state.tone === "allow" ? GOOD : BAD} />
                  </div>
                ) : null}
                <div style={{ fontSize: 21, fontWeight: 500, color: INK_2, lineHeight: 1.28 }}>{state.caption}</div>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ── Direction panels ────────────────────────────────────────────────────────

export const BigArrow: React.FC<{ dir: "up" | "down"; color?: string; size?: number }> = ({
  dir,
  color = TES_BLUE,
  size = 64,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ flex: "none", transform: dir === "down" ? "rotate(180deg)" : undefined }}
  >
    <path d="M12 21V5M12 5l-6.5 6.5M12 5l6.5 6.5" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** FINALIZE / RESOLVE panel: heading, direction line, bullet rows. */
export const DirectionPanel: React.FC<{
  heading: string;
  direction: string;
  rows: string[];
  dir: "up" | "down";
  accent: string;
  delay: number;
}> = ({ heading, direction, rows, dir, accent, delay }) => (
  <div
    style={{
      ...useRise(delay, 30),
      flex: 1,
      minWidth: 0,
      padding: 32,
      borderRadius: 24,
      border: `2px solid ${accent}66`,
      backgroundColor: PANEL,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <BigArrow dir={dir} color={accent} size={56} />
      <div>
        <div style={{ fontSize: 40, fontWeight: 800, color: INK, lineHeight: 1 }}>{heading}</div>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: accent, marginTop: 8 }}>{direction}</div>
      </div>
    </div>
    <div style={{ height: 2, backgroundColor: `${accent}44`, margin: "22px 0" }} />
    <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
      {rows.map((row) => (
        <div key={row} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div style={{ width: 9, height: 9, borderRadius: 999, backgroundColor: accent, marginTop: 10, flex: "none" }} />
          <div style={{ fontSize: 25, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{row}</div>
        </div>
      ))}
    </div>
  </div>
);

// ── Real card art ───────────────────────────────────────────────────────────

export function hasCard(slug: string): boolean {
  return Boolean(PF_CARDS[slug]);
}

/** A real Riftbound card, tilted and drop-shadowed like the TES plates. */
export const CardImg: React.FC<{
  slug: string;
  width: number;
  rotate?: number;
  delay: number;
  accent?: string;
  caption?: string;
}> = ({ slug, width, rotate = 0, delay, accent, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  const card = PF_CARDS[slug];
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
        src={staticFile(`pf-cards/${card.file}`)}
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
            marginTop: 12,
            textAlign: "center",
            fontSize: 22,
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

const FAN_TILTS = [-6, 4, -3, 6, -5];

/** Overlapping row of cards; slugs without vendored art are skipped. */
export const CardFan: React.FC<{
  slugs: string[];
  width: number;
  delay: number;
  overlap?: number;
  accent?: string;
}> = ({ slugs, width, delay, overlap = 0, accent }) => {
  const present = slugs.filter(hasCard);
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {present.map((slug, i) => (
        <div key={slug} style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: i, position: "relative" }}>
          <CardImg slug={slug} width={width} rotate={FAN_TILTS[i % FAN_TILTS.length]} delay={delay + i * 7} accent={accent} />
        </div>
      ))}
    </div>
  );
};

/** Corner fan on scenario graphics — landscape only, sits in the head's air. */
export const CornerCards: React.FC<{ slugs?: string[]; delay?: number }> = ({ slugs, delay = 26 }) => {
  const { landscape, padX } = useLayout();
  if (!landscape || !slugs?.some(hasCard)) return null;
  return (
    <div style={{ position: "absolute", right: padX, top: 84 }}>
      <CardFan slugs={slugs} width={148} overlap={54} delay={delay} />
    </div>
  );
};
