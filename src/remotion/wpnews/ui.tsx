// Winning Point furniture: the same motion vocabulary as the TES explainer sets
// (rise-ins, pops, scene exits from ../kit/ui) wearing the podcast's colourway,
// gold on near-black, so these plates sit next to the PodcastShort inserts
// without looking like a different show.
//
// Like the Promising Future set, this one's primary output is TRANSPARENT
// overlays. That is why Panel/Callout/Chip below use solid dark blends instead
// of the kit's translucent `${accent}14` washes: a translucent wash over live
// podcast footage lets faces read straight through the text.
import React from "react";
import { Img, staticFile } from "remotion";
import { INK, INK_2, MUTED } from "../../lib/social/tokens";
import { mixHex } from "../kit/color";
import { HAIRLINE, useLayout, usePop, useRise } from "../kit/ui";
import { art, type ArtId } from "./art";

// Scene chrome that needs no recolouring.
export { Bullet, Cross, Footnote, Scene, Tick } from "../kit/ui";

/** The Winning Point gold, matching PodcastShort.tsx. */
export const GOLD = "#F2A93B";
/** Cooler second accent, for the "before" column and retired items. */
export const SLATE = "#7f8894";
/** Warm red for retired/removed rows. */
export const RETIRE = "#d0603b";
/** Green for genuinely new things. */
export const FRESH = "#4fb477";

export const WP_GRADIENT = `linear-gradient(100deg, ${GOLD}, #ffd98a)`;

/** Near-black the accent blends sit on. Reads over light and dark footage. */
const BASE = "#101010";

/** Solid stand-in for a translucent accent wash. */
export function blend(accent: string, t: number): string {
  return mixHex(BASE, accent, t);
}

/** Panel fill for anything with no accent of its own. */
export const PANEL = "rgba(12,12,12,0.88)";

/** Gold-filled text via background-clip. Shadows cancel: they show straight
 *  through the transparent fill. */
export const goldText: React.CSSProperties = {
  background: WP_GRADIENT,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
  textShadow: "none",
};

/** Section eyebrow + headline, gold rule underneath. Top of every graphic. */
export const Head: React.FC<{
  eyebrow: string;
  title: string;
  delay?: number;
  size?: number;
}> = ({ eyebrow, title, delay = 0, size = 74 }) => {
  const eyebrowStyle = useRise(delay, 24);
  const titleStyle = useRise(delay + 3);
  const ruleStyle = usePop(delay + 8);
  return (
    <div style={{ marginBottom: 34 }}>
      <div style={{ ...eyebrowStyle, fontSize: 28, fontWeight: 800, letterSpacing: 7, color: GOLD }}>
        {eyebrow}
      </div>
      <div
        style={{
          ...titleStyle,
          fontSize: size,
          fontWeight: 800,
          color: INK,
          lineHeight: 1.03,
          marginTop: 12,
        }}
      >
        {title}
      </div>
      <div
        style={{
          ...ruleStyle,
          transformOrigin: "left center",
          height: 6,
          width: 132,
          borderRadius: 3,
          background: WP_GRADIENT,
          marginTop: 18,
        }}
      />
    </div>
  );
};

/** Surface card. Accent fills stay opaque so overlay text holds. */
export const Panel: React.FC<{
  children: React.ReactNode;
  delay: number;
  accent?: string;
  pad?: number;
  grow?: boolean;
}> = ({ children, delay, accent, pad = 30, grow = false }) => (
  <div
    style={{
      ...useRise(delay, 30),
      flex: grow ? 1 : undefined,
      minWidth: grow ? 0 : undefined,
      padding: pad,
      borderRadius: 22,
      border: `2px solid ${accent ? `${accent}66` : HAIRLINE}`,
      backgroundColor: accent ? blend(accent, 0.1) : PANEL,
    }}
  >
    {children}
  </div>
);

/** Outlined chip for dates, counts and codes. */
export const Chip: React.FC<{ children: React.ReactNode; delay: number; accent?: string }> = ({
  children,
  delay,
  accent = GOLD,
}) => {
  const { landscape } = useLayout();
  return (
    <div
      style={{
        ...usePop(delay),
        display: "inline-flex",
        alignItems: "center",
        padding: landscape ? "10px 20px" : "13px 24px",
        borderRadius: 999,
        border: `2px solid ${accent}`,
        backgroundColor: blend(accent, 0.12),
        fontSize: landscape ? 25 : 29,
        fontWeight: 500,
        color: accent,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
};

/** Solid gold pill: the one number a plate is really about. */
export const Stat: React.FC<{ value: string; label: string; delay: number; accent?: string }> = ({
  value,
  label,
  delay,
  accent = GOLD,
}) => (
  <div style={{ ...useRise(delay, 26), textAlign: "center" }}>
    <div style={{ fontSize: 76, fontWeight: 800, color: accent, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
      {value}
    </div>
    <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 4, color: MUTED, marginTop: 10 }}>{label}</div>
  </div>
);

/** Label/value row, used by every spec table on the set. */
export const FactRow: React.FC<{ label: string; value: string; delay: number; labelWidth?: number }> = ({
  label,
  value,
  delay,
  labelWidth = 250,
}) => (
  <div style={{ ...useRise(delay, 20), display: "flex", gap: 24, alignItems: "baseline" }}>
    <div
      style={{
        flex: `0 0 ${labelWidth}px`,
        fontSize: 24,
        fontWeight: 800,
        letterSpacing: 3,
        color: MUTED,
        textTransform: "uppercase",
      }}
    >
      {label}
    </div>
    <div style={{ flex: 1, minWidth: 0, fontSize: 31, fontWeight: 500, color: INK, lineHeight: 1.25 }}>{value}</div>
  </div>
);

/** Full-width emphasis strip. The line the plate wants you to remember. */
export const Callout: React.FC<{
  children: React.ReactNode;
  delay: number;
  accent?: string;
  code?: string;
}> = ({ children, delay, accent = GOLD, code }) => (
  <div
    style={{
      ...useRise(delay, 26),
      display: "flex",
      alignItems: "center",
      gap: 22,
      padding: "24px 30px",
      borderRadius: 18,
      borderLeft: `8px solid ${accent}`,
      backgroundColor: blend(accent, 0.14),
    }}
  >
    <div style={{ flex: 1, fontSize: 31, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{children}</div>
    {code ? (
      <div
        style={{
          fontSize: 23,
          fontWeight: 800,
          letterSpacing: 2,
          color: accent,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {code}
      </div>
    ) : null}
  </div>
);

/** Bulleted note with a small gold marker. */
export const Note: React.FC<{ children: React.ReactNode; delay: number; accent?: string; size?: number }> = ({
  children,
  delay,
  accent = GOLD,
  size = 27,
}) => (
  <div style={{ ...useRise(delay, 18), display: "flex", gap: 16, alignItems: "flex-start" }}>
    <div
      style={{
        flex: "none",
        width: 10,
        height: 10,
        borderRadius: 999,
        backgroundColor: accent,
        marginTop: size * 0.42,
      }}
    />
    <div style={{ fontSize: size, fontWeight: 500, color: INK_2, lineHeight: 1.36 }}>{children}</div>
  </div>
);

/** Vertical stack with even spacing. Most plates are one of these. */
export const Stack: React.FC<{ gap?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  gap = 16,
  children,
  style,
}) => <div style={{ display: "flex", flexDirection: "column", gap, ...style }}>{children}</div>;

/** Side-by-side in landscape, stacked in portrait. */
export const Row: React.FC<{ gap?: number; children: React.ReactNode; align?: string }> = ({
  gap = 24,
  children,
  align = "stretch",
}) => {
  const { landscape } = useLayout();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: landscape ? "row" : "column",
        gap,
        alignItems: align,
      }}
    >
      {children}
    </div>
  );
};

// ── Article imagery ─────────────────────────────────────────────────────────
// Riot's own screenshots and product shots, vendored by scripts/wpnews/fetch-art.ts.
//
// Always framed, never full-bleed: these plates render to transparent PNGs that
// sit over the podcast feed, and a full-bleed image would black out the shot.
// The frame reads as "here is the source material" rather than "here is our
// background", which is also the honest presentation for someone else's art.

/**
 * One framed article image with its caption.
 *
 * `height` sizes the image box; the image is object-fit: contain against a dark
 * mat, so a 3840x2160 product shot and a 1039x991 card grid both sit correctly
 * in the same row without cropping anyone's art.
 */
export const ArtFrame: React.FC<{
  id: ArtId;
  delay: number;
  /** Frame height. Width follows from the image's aspect, so nothing letterboxes. */
  height: number;
  /** Cap the width, for a wide image in a narrow column. Height shrinks to match. */
  maxWidth?: number;
  caption?: string | false;
  align?: "flex-start" | "center";
}> = ({ id, delay, height, maxWidth, caption, align = "flex-start" }) => {
  const item = art(id);
  const label = caption === false ? null : (caption ?? item.caption);
  const h = maxWidth && height * item.aspect > maxWidth ? maxWidth / item.aspect : height;
  const w = h * item.aspect;
  return (
    <div style={{ ...useRise(delay, 24), width: w, alignSelf: align }}>
      <div
        style={{
          width: w,
          height: h,
          borderRadius: 14,
          overflow: "hidden",
          border: `2px solid ${GOLD}55`,
          backgroundColor: "#0b0b0b",
        }}
      >
        <Img
          src={staticFile(`riftbound-news/${item.file}`)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
      {label ? (
        <div style={{ fontSize: 20, fontWeight: 500, color: MUTED, marginTop: 9, lineHeight: 1.2 }}>{label}</div>
      ) : null}
    </div>
  );
};

/** A row of framed images at a shared height. */
export const ArtRow: React.FC<{
  ids: ArtId[];
  delay: number;
  height: number;
  gap?: number;
  captions?: boolean;
  justify?: "flex-start" | "center";
}> = ({ ids, delay, height, gap = 18, captions = true, justify = "flex-start" }) => (
  <div style={{ display: "flex", gap, justifyContent: justify, alignItems: "flex-start" }}>
    {ids.map((id, i) => (
      <ArtFrame key={id} id={id} delay={delay + i * 5} height={height} caption={captions ? undefined : false} />
    ))}
  </div>
);

/** Column heading inside a Panel. */
export const PanelHead: React.FC<{ title: string; sub?: string; accent?: string }> = ({
  title,
  sub,
  accent = GOLD,
}) => (
  <>
    <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 4, color: accent, textTransform: "uppercase" }}>
      {title}
    </div>
    {sub ? <div style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 6 }}>{sub}</div> : null}
    <div style={{ height: 2, backgroundColor: `${accent}44`, margin: "18px 0" }} />
  </>
);
