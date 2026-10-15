// Cube-specific furniture: domain chips, the composition bar, the pack stack,
// the theme matrix, the dot grid and legend pairing plates. Motion vocabulary
// (rise-ins, pops, exits, plates, Scene/Panel/Callout) comes from ../kit/ui, so
// these read as the same brand as the 2v2 set and the Convergence explainer.
import React from "react";
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { GRADIENT, PANEL, ramp, useLayout, usePop, useRise } from "../kit/ui";
import { CUBE_CARDS } from "./cards.generated";
import { DOMAIN_COLORS, DOMAINS, type Domain } from "./props";

/** Ink that reads on a gradient or a saturated domain fill. */
export const ON_BRAND = "#07120a";

/**
 * Section head for the Cube set. Shadows kit's SceneHead so the eyebrow renders
 * as a filled gradient pill — the same label treatment as the 2v2 set and the
 * TES decklist plates.
 */
export const SceneHead: React.FC<{ eyebrow: string; title: string; delay?: number; size?: number }> = ({
  eyebrow,
  title,
  delay = 0,
  size = 78,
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
        color: ON_BRAND,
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

// ── Domains ─────────────────────────────────────────────────────────────────

/** A domain as a coloured pill. `solid` fills it — for the emphasised one. */
export const DomainChip: React.FC<{
  domain: Domain;
  delay: number;
  solid?: boolean;
  size?: number;
}> = ({ domain, delay, solid = false, size = 24 }) => {
  const color = DOMAIN_COLORS[domain];
  return (
    <div
      style={{
        ...usePop(delay),
        display: "inline-flex",
        alignItems: "center",
        padding: `${size * 0.3}px ${size * 0.62}px`,
        borderRadius: 999,
        border: `2px solid ${color}`,
        backgroundColor: solid ? color : `${color}1c`,
        color: solid ? ON_BRAND : color,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: 2,
        whiteSpace: "nowrap",
      }}
    >
      {domain.toUpperCase()}
    </div>
  );
};

// ── Composition bar ─────────────────────────────────────────────────────────

export interface BarSegment {
  label: string;
  count: number;
  color?: string;
  /** Renders as the brand gradient instead of a flat fill. */
  brand?: boolean;
  /** Used in portrait, where a 30-card segment is too narrow for a full word. */
  short?: string;
}

/**
 * The box as one proportional bar. Segments are sized by share of the total, so
 * the six equal domains read as equal without a caption doing the work — which
 * is the entire argument for building it that way.
 */
export const StackBar: React.FC<{ segments: BarSegment[]; delay: number; height?: number }> = ({
  segments,
  delay,
  height = 96,
}) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  const total = segments.reduce((n, s) => n + s.count, 0);
  const grow = ramp(frame, delay, delay + 20);
  return (
    <div>
      <div style={{ display: "flex", gap: 5, width: "100%", height, transformOrigin: "left center" }}>
        {segments.map((seg, i) => {
          const appear = ramp(frame, delay + i * 4, delay + i * 4 + 12);
          return (
            <div
              key={seg.label}
              style={{
                flex: `${seg.count} 0 0`,
                borderRadius: 12,
                background: seg.brand ? GRADIENT : seg.color ?? "rgba(255,255,255,0.14)",
                opacity: appear,
                transform: `scaleY(${0.4 + 0.6 * appear})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
                fontWeight: 800,
                color: seg.brand || seg.color ? ON_BRAND : INK,
                overflow: "hidden",
              }}
            >
              {Math.round(seg.count * grow)}
            </div>
          );
        })}
      </div>
      {/* Labels are allowed to overhang their segment — a 30-card section can't
          hold a word like SIGNATURE at legible size, and in landscape the gaps
          either side absorb the overhang. Portrait segments are half the width,
          where overhang turns into collision, so those take `short`. */}
      <div style={{ display: "flex", gap: 5, width: "100%", marginTop: 14 }}>
        {segments.map((seg, i) => (
          <div
            key={seg.label}
            style={{
              ...useRise(delay + 10 + i * 3, 14),
              flex: `${seg.count} 0 0`,
              minWidth: 0,
              textAlign: "center",
              fontSize: landscape ? 19 : 16,
              fontWeight: 800,
              letterSpacing: landscape ? 1 : 0,
              color: seg.color ?? MUTED,
              whiteSpace: "nowrap",
            }}
          >
            {landscape ? seg.label : seg.short ?? seg.label}
          </div>
        ))}
      </div>
    </div>
  );
};

// ── The pack ────────────────────────────────────────────────────────────────

export type SlotKind = "assorted" | "legend" | "battlefield";

const SLOT_STYLE: Record<SlotKind, { fill: string; border: string; ink: string; glyph: string }> = {
  assorted: { fill: "rgba(255,255,255,0.09)", border: "rgba(255,255,255,0.38)", ink: INK_2, glyph: "" },
  legend: { fill: `${TES_BLUE}26`, border: TES_BLUE, ink: TES_BLUE, glyph: "L" },
  battlefield: { fill: "#f2c53d26", border: "#f2c53d", ink: "#f2c53d", glyph: "B" },
};

/**
 * One pack, drawn as its fifteen slots. The recipe is fixed, so the shape of
 * the row *is* the rule — twelve plain slots, then the guaranteed legend and
 * two battlefields set apart at the end.
 */
const SLOT_GAP = 10;
/** Extra space set between the assorted run, the legend and the battlefields. */
const SLOT_SPLIT = 26;

export const PackStack: React.FC<{
  counts: Record<SlotKind, number>;
  delay: number;
  /** Omit to size the row to the frame — fifteen slots overflow a portrait cut
   *  at the landscape width. */
  width?: number;
}> = ({ counts, delay, width }) => {
  const { padX } = useLayout();
  const frameWidth = useVideoConfig().width;
  const slots: SlotKind[] = [
    ...Array<SlotKind>(counts.assorted).fill("assorted"),
    ...Array<SlotKind>(counts.legend).fill("legend"),
    ...Array<SlotKind>(counts.battlefield).fill("battlefield"),
  ];
  const splits = slots.filter((kind, i) => i > 0 && kind !== slots[i - 1]).length;
  const available = frameWidth - padX * 2 - SLOT_GAP * (slots.length - 1) - SLOT_SPLIT * splits;
  const slotWidth = width ?? Math.min(84, Math.floor(available / slots.length));
  return (
    <div style={{ display: "flex", gap: SLOT_GAP, alignItems: "flex-end" }}>
      {slots.map((kind, i) => {
        const s = SLOT_STYLE[kind];
        const set = kind !== "assorted";
        return (
          <div
            key={i}
            style={{
              ...usePop(delay + i * 2),
              width: slotWidth,
              height: slotWidth * 1.4,
              marginLeft: i > 0 && kind !== slots[i - 1] ? SLOT_SPLIT : 0,
              borderRadius: 12,
              border: `3px solid ${s.border}`,
              backgroundColor: s.fill,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: set ? slotWidth * 0.5 : slotWidth * 0.34,
              fontWeight: 800,
              color: s.ink,
            }}
          >
            {s.glyph}
          </div>
        );
      })}
    </div>
  );
};

// ── Theme matrix ────────────────────────────────────────────────────────────

/**
 * Twelve themes down, six domains across. A filled cell means that domain
 * carries that theme; the count on the right is how many domains do, which is
 * the number that makes every legend pairing land somewhere.
 */
export const ThemeMatrix: React.FC<{
  domains: Domain[];
  rows: { theme: string; domains: Domain[] }[];
  delay: number;
  /** Themes to light up; everything else dims back. */
  highlight?: string[];
}> = ({ domains, rows, delay, highlight }) => {
  // The matrix is the one graphic that genuinely needs the full content width,
  // so the columns size to the aspect rather than the layout wrapping around
  // them: portrait gets a tighter label column and narrower cells.
  //
  // Measured off the frame, NOT off useLayout().bodyWidth. In landscape that
  // value is the 900px copy column `Split` uses, which squashes six domain
  // headers into each other; this graphic spans the whole padded width. Capped
  // so landscape doesn't stretch the columns further apart than they read well.
  const { landscape, padX } = useLayout();
  const frameWidth = useVideoConfig().width;
  const label = landscape ? 250 : 190;
  const count = landscape ? 120 : 78;
  const available = Math.min(frameWidth - padX * 2, 1258);
  const col = Math.floor((available - label - count) / domains.length);
  const rowH = landscape ? 46 : 54;
  const nameSize = landscape ? 27 : 25;
  // Fixed-width children mean the block would otherwise sit left-packed in the
  // content column, leaving a lopsided gutter; size it and centre it instead.
  return (
    <div style={{ width: label + domains.length * col + count, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "flex-end", marginBottom: 10 }}>
        <div style={{ width: label }} />
        {domains.map((d, i) => (
          <div
            key={d}
            style={{
              ...useRise(delay + i * 2, 16),
              width: col,
              textAlign: "center",
              fontSize: landscape ? 23 : 19,
              fontWeight: 800,
              letterSpacing: landscape ? 2 : 0.5,
              color: DOMAIN_COLORS[d],
            }}
          >
            {d.toUpperCase()}
          </div>
        ))}
        <div
          style={{
            width: count,
            textAlign: "center",
            fontSize: landscape ? 20 : 16,
            fontWeight: 800,
            letterSpacing: landscape ? 2 : 0.5,
            color: MUTED,
          }}
        >
          DOMAINS
        </div>
      </div>

      {rows.map((row, r) => {
        const lit = !highlight || highlight.includes(row.theme);
        return (
          <div
            key={row.theme}
            style={{
              ...useRise(delay + 6 + r * 2, 18),
              display: "flex",
              alignItems: "center",
              height: rowH,
              opacity: lit ? 1 : 0.28,
              borderTop: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div style={{ width: label, fontSize: nameSize, fontWeight: 800, color: INK }}>{row.theme}</div>
            {domains.map((d) => {
              const on = row.domains.includes(d);
              return (
                <div key={d} style={{ width: col, display: "flex", justifyContent: "center" }}>
                  <div
                    style={{
                      width: on ? 26 : 10,
                      height: on ? 26 : 10,
                      borderRadius: 999,
                      backgroundColor: on ? DOMAIN_COLORS[d] : "rgba(255,255,255,0.14)",
                      boxShadow: on && lit ? `0 0 18px ${DOMAIN_COLORS[d]}88` : "none",
                    }}
                  />
                </div>
              );
            })}
            <div
              style={{
                width: count,
                textAlign: "center",
                fontSize: 26,
                fontWeight: 800,
                color: row.domains.length >= 4 ? TES_BLUE : INK_2,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {row.domains.length}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ── The excess ──────────────────────────────────────────────────────────────

/**
 * The assorted pool as one dot per card, the dealt ones lit. At eight players
 * the split lands on a row boundary, so "what comes out" and "what stays in"
 * separate cleanly without a divider drawn over them.
 */
export const DotGrid: React.FC<{
  total: number;
  lit: number;
  columns: number;
  delay: number;
  size?: number;
  litColor?: string;
}> = ({ total, lit, columns, delay, size = 34, litColor }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, ${size}px)`,
        gap: 7,
        justifyContent: "center",
      }}
    >
      {Array.from({ length: total }, (_, i) => {
        const on = i < lit;
        // Dealt cards land row by row; the remainder fades up together at the
        // end, so the eye reads "these came out" before "these didn't".
        const at = on ? delay + Math.floor(i / columns) * 1.6 : delay + Math.ceil(lit / columns) * 1.6 + 6;
        const appear = ramp(frame, at, at + 10);
        return (
          <div
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: 8,
              opacity: appear * (on ? 1 : 0.85),
              transform: `scale(${0.5 + 0.5 * appear})`,
              background: on ? litColor ?? GRADIENT : "transparent",
              border: on ? "none" : "2px solid rgba(255,255,255,0.26)",
            }}
          />
        );
      })}
    </div>
  );
};

// ── Legend pairings ─────────────────────────────────────────────────────────

/** Splits "Renekton, Butcher of the Sands" into name and title. */
export function splitLegend(full: string): [string, string] {
  const i = full.indexOf(",");
  return i < 0 ? [full, ""] : [full.slice(0, i), full.slice(i + 1).trim()];
}

/**
 * One of the fifteen pairings. Open slots render as the sheet's ??? rather than
 * being hidden, because the empty slot is the point of the graphic.
 */
export const PairingCard: React.FC<{
  domains: [Domain, Domain];
  legends: [string | null, string | null];
  added?: string[];
  delay: number;
  /** Dim pairings that aren't the subject. */
  dim?: boolean;
}> = ({ domains, legends, added, delay, dim = false }) => {
  const [a, b] = domains;
  return (
    <div
      style={{
        ...useRise(delay, 26),
        flex: 1,
        minWidth: 0,
        padding: "18px 20px 20px",
        borderRadius: 18,
        border: "2px solid rgba(255,255,255,0.14)",
        backgroundColor: PANEL,
        opacity: dim ? 0.4 : 1,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: DOMAIN_COLORS[a] }} />
        <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: DOMAIN_COLORS[b] }} />
        <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: 2.5, color: MUTED }}>
          {a.toUpperCase()} · {b.toUpperCase()}
        </div>
      </div>

      {legends.map((legend, i) => {
        if (!legend) {
          return (
            <div
              key={i}
              style={{
                marginTop: i ? 12 : 0,
                padding: "9px 0",
                fontSize: 30,
                fontWeight: 800,
                letterSpacing: 6,
                color: TES_BLUE,
                borderTop: i ? "1px solid rgba(255,255,255,0.09)" : "none",
                paddingTop: i ? 13 : 9,
              }}
            >
              ???
            </div>
          );
        }
        const [name, title] = splitLegend(legend);
        const isNew = added?.includes(legend);
        return (
          <div
            key={i}
            style={{
              marginTop: i ? 12 : 0,
              paddingTop: i ? 13 : 0,
              borderTop: i ? "1px solid rgba(255,255,255,0.09)" : "none",
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <div style={{ fontSize: 26, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{name}</div>
              {isNew ? (
                <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 1.5, color: ON_BRAND, background: GRADIENT, padding: "2px 7px", borderRadius: 5 }}>
                  NEW
                </div>
              ) : null}
            </div>
            {title ? (
              <div style={{ fontSize: 18, fontWeight: 500, color: MUTED, marginTop: 3, lineHeight: 1.2 }}>{title}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

// ── Numbers ─────────────────────────────────────────────────────────────────

/** Big figure over a caption — the unit a stat row is built from. */
export const StatBlock: React.FC<{
  value: React.ReactNode;
  label: string;
  delay: number;
  accent?: string;
  size?: number;
}> = ({ value, label, delay, accent, size = 96 }) => (
  <div style={{ ...useRise(delay, 26) }}>
    <div
      style={{
        fontSize: size,
        fontWeight: 800,
        lineHeight: 1,
        color: accent ?? INK,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {value}
    </div>
    <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 3, color: MUTED, marginTop: 10 }}>
      {label.toUpperCase()}
    </div>
  </div>
);

// ── Real card art ───────────────────────────────────────────────────────────

/** 716x1000 is what the TCGplayer CDN serves. See scripts/cube/sync-cards.ts. */
export const CARD_ASPECT = 716 / 1000;
/** Battlefields are printed landscape, so they need the aspect the other way. */
export const BATTLEFIELD_ASPECT = 1000 / 716;

export function hasCard(slug: string): boolean {
  return Boolean(CUBE_CARDS[slug]);
}

export function cubeCard(slug: string) {
  return CUBE_CARDS[slug];
}

/** Domains printed on a card, as the catalog reports them ("Fury;Calm"). */
export function cardDomains(slug: string): Domain[] {
  const raw = CUBE_CARDS[slug]?.domain ?? "";
  return raw
    .split(";")
    .map((s) => s.trim())
    .filter((s): s is Domain => (DOMAINS as string[]).includes(s));
}

/**
 * A real Riftbound card, tilted and drop-shadowed the way the TES thumbnails and
 * decklist plates present them. Renders nothing when the slug has no vendored
 * art, so callers can fall back to a text plate.
 */
export const CardImg: React.FC<{
  slug: string;
  width: number;
  /** Final tilt in degrees. The card rotates into it as it rises. */
  rotate?: number;
  delay: number;
  accent?: string;
  caption?: string;
  /** Art filename under public/cube-cards/, for cards that live outside the
   *  CUBE_CARDS map (the generated domain-guide data carries its own files). */
  file?: string;
}> = ({ slug, width, rotate = 0, delay, accent, caption, file }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  const card = file ? { file } : CUBE_CARDS[slug];
  if (!card) return null;
  return (
    <div
      style={{
        width,
        flex: "none",
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px) rotate(${rotate * s}deg)`,
      }}
    >
      <Img
        src={staticFile(`cube-cards/${card.file}`)}
        style={{
          width: "100%",
          display: "block",
          borderRadius: width * 0.05,
          boxShadow: `0 24px 60px rgba(0,0,0,0.72)${accent ? `, 0 0 0 3px ${accent}` : ""}`,
        }}
      />
      {caption ? (
        <div
          style={{
            marginTop: 12,
            textAlign: "center",
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: 2,
            color: accent ?? INK_2,
          }}
        >
          {caption}
        </div>
      ) : null}
    </div>
  );
};

const FAN_TILTS = [-9, 5, -4, 7, -6, 3];

/**
 * Overlapping row of cards, alternately tilted: the "hand of cards" treatment
 * from the TES card-reveal plates. Slugs with no art are skipped rather than
 * leaving a hole.
 */
export const CardFan: React.FC<{
  slugs: string[];
  width: number;
  delay: number;
  /** Pixels each card laps over the one before it. */
  overlap?: number;
  accent?: string;
}> = ({ slugs, width, delay, overlap = 0, accent }) => {
  const present = slugs.filter(hasCard);
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {present.map((slug, i) => (
        <div key={slug} style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: i, position: "relative" }}>
          <CardImg slug={slug} width={width} rotate={FAN_TILTS[i % FAN_TILTS.length]} delay={delay + i * 6} accent={accent} />
        </div>
      ))}
    </div>
  );
};

// ── Cost and domain readouts ────────────────────────────────────────────────

/**
 * A card's cost, read off the catalog: energy in a rounded square, then one pip
 * per power in the card's own domain colour. This is a readout of the printed
 * numbers rather than a copy of Riot's cost symbols, so it stays legible at the
 * sizes an insert graphic uses.
 */
export const CostPip: React.FC<{ slug: string; delay: number; size?: number }> = ({ slug, delay, size = 40 }) => {
  const card = CUBE_CARDS[slug];
  if (!card || !card.energy) return null;
  const power = Number(card.power || 0);
  const color = DOMAIN_COLORS[cardDomains(slug)[0]] ?? TES_BLUE;
  return (
    <div style={{ ...usePop(delay), display: "inline-flex", alignItems: "center", gap: size * 0.2 }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.28,
          border: `2.5px solid rgba(255,255,255,0.75)`,
          backgroundColor: "rgba(255,255,255,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: size * 0.56,
          fontWeight: 800,
          color: INK,
        }}
      >
        {card.energy}
      </div>
      {Array.from({ length: power }, (_, i) => (
        <div
          key={i}
          style={{
            width: size * 0.44,
            height: size * 0.44,
            backgroundColor: color,
            transform: "rotate(45deg)",
            borderRadius: size * 0.07,
          }}
        />
      ))}
    </div>
  );
};

/** The domain dots a card or pairing carries, at a size that suits a caption. */
export const DomainDots: React.FC<{ domains: Domain[]; size?: number }> = ({ domains, size = 14 }) => (
  <div style={{ display: "inline-flex", gap: size * 0.4, alignItems: "center" }}>
    {domains.map((d) => (
      <div key={d} style={{ width: size, height: size, borderRadius: 999, backgroundColor: DOMAIN_COLORS[d] }} />
    ))}
  </div>
);

// ── Quotes ──────────────────────────────────────────────────────────────────

/** Change-log note, quoted, with the two cards it is about. The reasoning is the
 *  teachable part, so it is set as a pull quote rather than folded into a bullet. */
export const QuoteCard: React.FC<{
  out: string;
  in: string;
  note: string;
  delay: number;
  /** Card slugs for the leaving and arriving cards. */
  outSlug?: string;
  inSlug?: string;
}> = ({ out, in: inCard, note, delay, outSlug, inSlug }) => {
  const { landscape } = useLayout();
  const cardWidth = landscape ? 108 : 132;
  const showArt = Boolean(outSlug && inSlug && hasCard(outSlug) && hasCard(inSlug));
  return (
    <div
      style={{
        ...useRise(delay, 30),
        display: "flex",
        alignItems: "center",
        gap: landscape ? 28 : 22,
        padding: landscape ? "24px 32px" : "26px 26px",
        borderRadius: 22,
        borderLeft: `8px solid ${TES_BLUE}`,
        backgroundColor: PANEL,
      }}
    >
      {showArt ? (
        <div style={{ display: "flex", alignItems: "center", gap: 16, flex: "none" }}>
          {/* Both cards stay at full colour. Desaturating the leaving one reads as
              "out" in theory, but Riftbound legend art is already dark, so in
              practice it turns into an unrecognisable smudge. The red ring and
              the OUT tag carry the direction instead. */}
          <CardImg slug={outSlug!} width={cardWidth} delay={delay + 4} accent="#d03b3b" caption="OUT" />
          <div style={{ fontSize: 30, color: MUTED, fontWeight: 500, paddingBottom: 26 }}>&rarr;</div>
          <CardImg slug={inSlug!} width={cardWidth} delay={delay + 8} accent={TES_BLUE} caption="IN" />
        </div>
      ) : null}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, flexWrap: "wrap" }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#d03b3b", textDecoration: "line-through" }}>
            {splitLegend(out)[0]}
          </div>
          <div style={{ fontSize: 24, color: MUTED }}>&rarr;</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: INK }}>{splitLegend(inCard)[0]}</div>
        </div>
        <div style={{ fontSize: landscape ? 27 : 29, fontWeight: 500, color: INK_2, lineHeight: 1.34, fontStyle: "italic" }}>
          &ldquo;{note}&rdquo;
        </div>
      </div>
    </div>
  );
};
