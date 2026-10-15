// Beginner-guide furniture: card art frames, decklist rows, curve bars, rules
// plates, keyword rows. Deliberately STATIC — no springs, no useCurrentFrame —
// so the carousel slides and the 60-second explainer render the exact same
// blocks and can't drift apart. The explainer supplies motion by wrapping
// these in rise-in containers; the carousel just draws them.
import React from "react";
import { Img, staticFile } from "remotion";
import type { GuideCard } from "../../lib/decks/shape";
import { INK, INK_2, MUTED, TES_BLUE, TES_GREEN, TES_NAME } from "../../lib/social/tokens";

export const GRADIENT = `linear-gradient(100deg, ${TES_BLUE}, ${TES_GREEN})`;
/** Near-opaque, because these panels sit over the brand's grain plates. */
export const PANEL = "rgba(10,10,10,0.86)";
export const HAIRLINE = "rgba(255,255,255,0.14)";

/** Riftbound's six domains, for the identity chips under a deck's name. */
export const DOMAIN_COLOR: Record<string, string> = {
  Body: "#e0603a",
  Calm: "#3ddc84",
  Chaos: "#b06cff",
  Fury: "#e8484f",
  Mind: "#3aa7e0",
  Order: "#e8c23a",
};

/** A deck's accent is its first domain — so each guide looks like its cards. */
export function accentOf(domains: string[]): string {
  return DOMAIN_COLOR[domains[0]] ?? TES_BLUE;
}

export function money(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

// ── Chrome ──────────────────────────────────────────────────────────────────

/**
 * Brand plates at native 1920×1080 with a dark scrim over them. The scrim
 * (rather than a lower plate opacity) is what keeps the arrow edges crisp —
 * fading the plate muddies them into the grain.
 */
export const Backdrop: React.FC<{ width: number; height: number; scrim?: number }> = ({
  width,
  height,
  scrim = 0.7,
}) => (
  <>
    <div style={{ position: "absolute", inset: 0, backgroundColor: "#0d0d0d" }} />
    <Img
      src={staticFile("brand/bg/GenericBG2.png")}
      style={{ position: "absolute", left: -420, top: height - 1080 + 120, width: 1920, height: 1080 }}
    />
    <Img
      src={staticFile("brand/bg/GenericBG1.png")}
      style={{ position: "absolute", left: width - 1920 + 420, top: -120, width: 1920, height: 1080 }}
    />
    <div style={{ position: "absolute", inset: 0, backgroundColor: `rgba(13,13,13,${scrim})` }} />
  </>
);

export const Wordmark: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
    <Img src={staticFile("brand/tes-icon.svg")} style={{ height: size * 1.5 }} />
    <div style={{ fontSize: size, fontWeight: 800, letterSpacing: 4, color: MUTED }}>{TES_NAME}</div>
  </div>
);

export const Badge: React.FC<{ text: string; color: string; size?: number }> = ({ text, color, size = 30 }) => (
  <div
    style={{
      display: "inline-flex",
      padding: `${size * 0.42}px ${size * 0.9}px`,
      borderRadius: 999,
      backgroundColor: color,
      color: "#07120a",
      fontSize: size,
      fontWeight: 800,
      letterSpacing: 5,
    }}
  >
    {text}
  </div>
);

export const DomainChips: React.FC<{ domains: string[]; size?: number }> = ({ domains, size = 28 }) => (
  <div style={{ display: "flex", gap: 12 }}>
    {domains.map((d) => {
      const color = DOMAIN_COLOR[d] ?? MUTED;
      return (
        <div
          key={d}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: `${size * 0.35}px ${size * 0.7}px`,
            borderRadius: 999,
            border: `2px solid ${color}`,
            color,
            fontSize: size,
            fontWeight: 500,
            letterSpacing: 1,
          }}
        >
          <span style={{ width: size * 0.45, height: size * 0.45, borderRadius: 999, backgroundColor: color }} />
          {d}
        </div>
      );
    })}
  </div>
);

/** Eyebrow + headline, the top of every slide and every video beat. */
export const Head: React.FC<{ eyebrow: string; title: string; accent?: string; size?: number }> = ({
  eyebrow,
  title,
  accent = TES_BLUE,
  size = 68,
}) => (
  <div style={{ marginBottom: 34 }}>
    <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 7, color: accent }}>{eyebrow.toUpperCase()}</div>
    <div style={{ fontSize: size, fontWeight: 800, color: INK, lineHeight: 1.04, marginTop: 12 }}>{title}</div>
  </div>
);

export const GroupHeading: React.FC<{ children: React.ReactNode; count?: number; accent?: string }> = ({
  children,
  count,
  accent = TES_BLUE,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "baseline",
      gap: 12,
      fontSize: 25,
      fontWeight: 800,
      letterSpacing: 4,
      color: MUTED,
      marginBottom: 12,
    }}
  >
    <span>{String(children).toUpperCase()}</span>
    {count != null ? <span style={{ color: accent }}>{count}</span> : null}
  </div>
);

/** Bottom-of-slide credit. No event data here — this format makes no meta claims. */
export const Credit: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <div style={{ fontSize: size, fontWeight: 500, color: MUTED, whiteSpace: "nowrap" }}>
    Card data riftregistry.com · prices FlipDeck / TCGplayer
  </div>
);

// ── Card art ────────────────────────────────────────────────────────────────

/**
 * Vendored Riftbound art from public/deck-cards. A card with no art — or one
 * the CDN doesn't carry — falls back to a named plate rather than a broken
 * image, so a gap never ships as a hole.
 */
export const CardArt: React.FC<{
  art: string | null;
  name: string;
  height: number;
  radius?: number;
  /** Drop the hairline and the drop shadow: the scans already have a printed
   *  black edge, so on a dense grid the added border reads as a double frame. */
  bare?: boolean;
}> = ({ art, name, height, radius = 20, bare = false }) => {
  const frame: React.CSSProperties = {
    height,
    borderRadius: radius,
    border: bare ? undefined : `2px solid ${HAIRLINE}`,
    overflow: "hidden",
    flex: "none",
    boxShadow: bare ? undefined : "0 18px 44px rgba(0,0,0,0.55)",
  };
  if (!art) {
    return (
      <div
        style={{
          ...frame,
          width: height * 0.716,
          backgroundColor: PANEL,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 18,
          textAlign: "center",
          fontSize: 26,
          fontWeight: 500,
          color: INK_2,
        }}
      >
        {name}
      </div>
    );
  }
  return (
    <div style={frame}>
      <Img src={staticFile(`deck-cards/${art}`)} style={{ height, display: "block" }} />
    </div>
  );
};

// ── Cards and lists ─────────────────────────────────────────────────────────

/** Energy pip — the little cost circle that reads the same as on the card. */
export const Pip: React.FC<{ value: number | null; size?: number; accent?: string }> = ({
  value,
  size = 30,
  accent = TES_BLUE,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: 999,
      flex: "none",
      border: `2px solid ${accent}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: size * 0.6,
      fontWeight: 800,
      color: accent,
    }}
  >
    {value ?? "–"}
  </div>
);

/** A decklist line: quantity, energy pip, name. */
export const ListRow: React.FC<{ card: GuideCard; size?: number; accent?: string }> = ({
  card,
  size = 29,
  accent = TES_BLUE,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
    <div style={{ fontSize: size, fontWeight: 800, color: accent, width: size * 1.1, flex: "none" }}>{card.qty}</div>
    <Pip value={card.energy} size={size * 1.15} accent={accent} />
    <div
      style={{
        fontSize: size,
        fontWeight: 500,
        color: INK,
        flex: 1,
        minWidth: 0,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {card.card}
    </div>
  </div>
);

/**
 * A card's printed rules text, in the game's own words. Shown verbatim so the
 * guide's plain-English gloss can sit next to it and be checked against it.
 */
export const RulesPlate: React.FC<{ text: string; size?: number }> = ({ text, size = 28 }) => (
  <div
    style={{
      padding: 26,
      borderRadius: 20,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: PANEL,
      fontSize: size,
      fontWeight: 500,
      color: INK_2,
      lineHeight: 1.34,
      fontStyle: "italic",
    }}
  >
    {text}
  </div>
);

/** Numbered step in the "how this deck wins" list. */
export const Step: React.FC<{ n: number; children: React.ReactNode; accent: string; size?: number }> = ({
  n,
  children,
  accent,
  size = 34,
}) => (
  <div style={{ display: "flex", gap: 22, alignItems: "flex-start" }}>
    <div
      style={{
        width: size * 1.5,
        height: size * 1.5,
        borderRadius: 999,
        flex: "none",
        backgroundColor: accent,
        color: "#07120a",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.85,
        fontWeight: 800,
      }}
    >
      {n}
    </div>
    <div style={{ fontSize: size, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{children}</div>
  </div>
);

/**
 * The energy curve — how many cards cost what. For a new player this is the
 * single clearest signal of whether a deck wants to race or to sit back.
 */
export const Curve: React.FC<{
  buckets: { cost: number; cards: number; label: string }[];
  accent: string;
  height?: number;
}> = ({ buckets, accent, height = 300 }) => {
  const max = Math.max(1, ...buckets.map((b) => b.cards));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 18, height }}>
      {buckets.map((b) => (
        <div key={b.cost} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 30, fontWeight: 800, color: b.cards ? INK : MUTED }}>{b.cards}</div>
          <div
            style={{
              width: "100%",
              // A zero bucket still draws a sliver, so the gap in the curve is
              // visibly a zero rather than a missing column.
              height: Math.max(4, (b.cards / max) * (height - 96)),
              borderRadius: 12,
              background: b.cards ? `linear-gradient(180deg, ${accent}, ${accent}66)` : "rgba(255,255,255,0.10)",
            }}
          />
          <Pip value={b.cost} size={44} accent={b.cards ? accent : MUTED} />
        </div>
      ))}
    </div>
  );
};

/** One keyword and what it means, with the game's own reminder text beneath. */
export const KeywordRow: React.FC<{
  term: string;
  plain: string;
  reminder: string | null;
  accent: string;
  size?: number;
}> = ({ term, plain, reminder, accent, size = 27 }) => (
  <div>
    <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
      <div style={{ fontSize: size, fontWeight: 800, letterSpacing: 3, color: accent, flex: "none" }}>{term}</div>
      <div style={{ fontSize: size, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{plain}</div>
    </div>
    {reminder ? (
      <div style={{ fontSize: size * 0.82, fontWeight: 500, color: MUTED, fontStyle: "italic", marginTop: 4 }}>
        ({reminder})
      </div>
    ) : null}
  </div>
);

/**
 * A battlefield, shown the way it sits on the table — landscape.
 *
 * Battlefield scans are stored PORTRAIT with the card turned 90° clockwise
 * inside the frame (744×1039 with the title reading bottom-to-top), so drawing
 * one like a normal card renders it on its side. Rotating it back means the box
 * is landscape while the image inside keeps its portrait dimensions, hence the
 * swapped width/height on the img.
 */
export const BattlefieldArt: React.FC<{
  art: string | null;
  name: string;
  height: number;
  radius?: number;
  bare?: boolean;
  /** False when the scan is already landscape and must NOT be turned. */
  rotate?: boolean;
}> = ({ art, name, height, radius = 12, bare = false, rotate = true }) => {
  const width = Math.round(height * (rotate ? 1039 / 744 : 437 / 313));
  const frame: React.CSSProperties = {
    width,
    height,
    borderRadius: radius,
    border: bare ? undefined : `2px solid ${HAIRLINE}`,
    overflow: "hidden",
    flex: "none",
    position: "relative",
    boxShadow: bare ? undefined : "0 14px 34px rgba(0,0,0,0.5)",
  };
  if (!art) {
    return (
      <div
        style={{
          ...frame,
          backgroundColor: PANEL,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: 12,
          fontSize: 22,
          fontWeight: 500,
          color: INK_2,
        }}
      >
        {name}
      </div>
    );
  }
  return (
    <div style={frame}>
      <Img
        src={staticFile(`deck-cards/${art}`)}
        style={
          rotate
            ? {
                position: "absolute",
                width: height,
                height: width,
                left: (width - height) / 2,
                top: (height - width) / 2,
                transform: "rotate(90deg)",
              }
            : { position: "absolute", width: "100%", height: "100%", objectFit: "cover" }
        }
      />
    </div>
  );
};
