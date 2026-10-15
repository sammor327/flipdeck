// Shared motion + chrome primitives for TES explainer pieces. Same animation
// vocabulary as MoversVideo (no-overshoot spring rise-ins, tail exits) so every
// piece the brand ships stays visually of one voice.
//
// This started life inside convergence/ and was lifted here when the 2v2
// graphics set needed the same vocabulary; convergence/ui.tsx re-exports it, so
// that piece is unchanged.
import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BAD, GOOD, INK, INK_2, MUTED, TES_BLUE, TES_GREEN } from "../../lib/social/tokens";
import { mixHex } from "./color";
import { SCENE_OUT } from "./timing";

export const GRADIENT = `linear-gradient(100deg, ${TES_BLUE}, ${TES_GREEN})`;
export const MARGIN = 84;

export { SCENE_OUT };

/** Panel fills shared by scene furniture — cards, tables, callout boxes. */
export const SURFACE = "rgba(255,255,255,0.045)";
export const HAIRLINE = "rgba(255,255,255,0.12)";

/**
 * Near-opaque panel fill, for sets that sit on an arrow plate: the brand chrome
 * reads through SURFACE's 4% wash and eats the text with it.
 */
export const PANEL = "rgba(10,10,10,0.86)";

/**
 * Pieces ship in two aspects. Portrait (1080×1920) stacks a scene's copy above
 * its graphic; landscape (1920×1080) puts copy and graphic side by side,
 * because the short edge is the binding constraint there. `Split` below keeps
 * both from the same source order, so neither layout is a separate design.
 */
export function useLayout() {
  const { width, height } = useVideoConfig();
  const landscape = width > height;
  return {
    landscape,
    padX: landscape ? 120 : MARGIN,
    padTop: landscape ? 96 : 150,
    padBottom: landscape ? 80 : 210,
    /** Width of the graphic column — what grids and tables size to. */
    bodyWidth: landscape ? 900 : width - MARGIN * 2,
  };
}

/**
 * Copy on the left, graphic on the right in landscape; the same two blocks
 * stacked in portrait. Scenes pass their content in reading order, so the
 * portrait composition is unchanged by the landscape support.
 */
export const Split: React.FC<{ copy: React.ReactNode; body: React.ReactNode }> = ({ copy, body }) => {
  const { landscape } = useLayout();
  if (!landscape) return <>{copy}{body}</>;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 80 }}>
      <div style={{ flex: "0 0 700px" }}>{copy}</div>
      <div style={{ flex: 1, minWidth: 0 }}>{body}</div>
    </div>
  );
};

/** Gradient-filled text via background-clip. Shadows are cancelled because a
 *  text-shadow shows straight through the transparent fill. */
export const gradientText: React.CSSProperties = {
  background: GRADIENT,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
  textShadow: "none",
};

/** Fade + rise driven by a no-overshoot spring, delayed by `delay` frames. */
export function useRise(delay: number, distance = 48): React.CSSProperties {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return { opacity: s, transform: `translateY(${(1 - s) * distance}px)` };
}

/** Pop-in with a little overshoot — for chips, pills, badges. */
export function usePop(delay: number): React.CSSProperties {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 180 } });
  return { opacity: Math.min(1, s * 1.6), transform: `scale(${0.7 + 0.3 * s})` };
}

/** Whole-scene exit: fade and drift up over the final frames. */
export function useExit(durationInFrames: number, outFrames = SCENE_OUT): React.CSSProperties {
  const frame = useCurrentFrame();
  const start = durationInFrames - outFrames;
  const opts = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  return {
    opacity: interpolate(frame, [start, durationInFrames - 1], [1, 0], opts),
    transform: `translateY(${interpolate(frame, [start, durationInFrames - 1], [0, -40], opts)}px)`,
  };
}

/** 0→1 eased ramp between two local frames. */
export function ramp(frame: number, a: number, b: number): number {
  return interpolate(frame, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

/** Integer count-up, e.g. 0 → 11 or 0 → 256. */
export function useCountUp(target: number, from: number, to: number): number {
  const frame = useCurrentFrame();
  return Math.round(target * ramp(frame, from, to));
}

export function money(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

/** Section eyebrow + headline pair used at the top of every scene. */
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
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: 7,
        color: TES_BLUE,
      }}
    >
      {eyebrow}
    </div>
    <div style={{ ...useRise(delay + 3), fontSize: size, fontWeight: 800, color: INK, lineHeight: 1.02, marginTop: 14 }}>
      {title}
    </div>
  </div>
);

/** Outlined stat/fact chip. Runs a size down in landscape so chip rows fit the
 *  narrower graphic column on one line instead of wrapping. */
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
        border: `2px solid ${accent ?? "rgba(255,255,255,0.16)"}`,
        backgroundColor: "rgba(255,255,255,0.04)",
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

/** Bottom-of-frame credit strip carried by most scenes. */
export const Footnote: React.FC<{ children: React.ReactNode; delay: number }> = ({ children, delay }) => (
  <div style={{ ...useRise(delay, 18), fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 34 }}>{children}</div>
);

/**
 * Background plates from the TES brand package: grain everywhere, arrow plate
 * at native scale so the drawn shapes keep their proportions.
 */
export const PlateBg: React.FC<{ file: string; cover?: boolean; left?: number; top?: number; opacity?: number }> = ({
  file,
  cover = false,
  left = 0,
  top = 0,
  opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const scale = 1 + 0.00022 * frame;
  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity }}>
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

/** The brand gradient sampled across n stops — for indexed accents. */
export function gradientStops(n: number): string[] {
  return Array.from({ length: n }, (_, i) => mixHex(TES_BLUE, TES_GREEN, i / Math.max(1, n - 1)));
}

// ── Scene furniture ─────────────────────────────────────────────────────────
// Lifted out of twos/ when the Cube set needed the same vocabulary; twos/ui.tsx
// re-exports these, so that piece is unchanged.

/** The padded, vertically-centred column every graphic is laid out in. */
export const Scene: React.FC<{ duration: number; children: React.ReactNode; justify?: string }> = ({
  duration,
  children,
  justify = "center",
}) => {
  const { padX, padTop, padBottom } = useLayout();
  return (
    <AbsoluteFill
      style={{
        padding: `${padTop}px ${padX}px ${padBottom}px`,
        justifyContent: justify,
        ...useExit(duration),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Surface card used for callouts, tables and grouped lists. */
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
      backgroundColor: accent ? `${accent}14` : PANEL,
    }}
  >
    {children}
  </div>
);

export const Tick: React.FC<{ size?: number; color?: string }> = ({ size = 30, color = GOOD }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flex: "none" }}>
    <path d="M4 12.5l5.5 5.5L20 6.5" stroke={color} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Cross: React.FC<{ size?: number; color?: string }> = ({ size = 30, color = BAD }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flex: "none" }}>
    <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" stroke={color} strokeWidth={3.4} strokeLinecap="round" />
  </svg>
);

export const Bullet: React.FC<{ size?: number; color?: string }> = ({ size = 30, color = TES_BLUE }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flex: "none" }}>
    <circle cx={12} cy={12} r={5} fill={color} />
  </svg>
);

/** Numbered step in an ordered list. */
export const StepRow: React.FC<{ n: number; title: string; detail?: string; delay: number }> = ({
  n,
  title,
  detail,
  delay,
}) => (
  <div style={{ ...useRise(delay, 26), display: "flex", alignItems: "flex-start", gap: 22 }}>
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: 999,
        background: GRADIENT,
        color: "#07120a",
        fontSize: 28,
        fontWeight: 800,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
      }}
    >
      {n}
    </div>
    <div style={{ paddingTop: 4 }}>
      <div style={{ fontSize: 38, fontWeight: 800, color: INK, lineHeight: 1.15 }}>{title}</div>
      {detail ? (
        <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, marginTop: 8, lineHeight: 1.3 }}>{detail}</div>
      ) : null}
    </div>
  </div>
);

/** Full-width emphasis strip — the line a scene wants you to remember. */
export const Callout: React.FC<{
  children: React.ReactNode;
  delay: number;
  tone?: "brand" | "deny";
  code?: string;
}> = ({ children, delay, tone = "brand", code }) => {
  const accent = tone === "deny" ? BAD : TES_BLUE;
  return (
    <div
      style={{
        ...useRise(delay, 26),
        display: "flex",
        alignItems: "center",
        gap: 22,
        padding: "26px 32px",
        borderRadius: 20,
        borderLeft: `8px solid ${accent}`,
        backgroundColor: `${accent}14`,
      }}
    >
      <div style={{ flex: 1, fontSize: 32, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{children}</div>
      {code ? (
        <div
          style={{
            fontSize: 24,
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
};
