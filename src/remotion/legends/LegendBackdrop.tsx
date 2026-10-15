// A 1920x1080 backdrop plate for one legend.
//
// The plate is procedural rather than an upscale of the card. The card scans are
// 716x1000 with the character in the middle and the rules box over the bottom
// third, so the only real backdrop on them is a thin margin; stretching that to
// 1920x1080 is an 8x magnification of a few hundred pixels, and tiling it
// repeats recognisable objects on any card whose backdrop is a painted scene
// rather than a flat motif. So the card supplies the palette (see palette.ts)
// and the plate is drawn fresh at full resolution, in Riftbound's own backdrop
// grammar: a domain-coloured field, architectural panelling, and the official
// domain runes as watermarks.
//
// Everything is seeded from the legend's slug, so a plate is identical on every
// render and two legends never land on the same arrangement.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import type { Domain } from "../cube/props";
import { LEGENDS, type LegendCard } from "./legends.generated";
import { PALETTE_OVERRIDES } from "./overrides";
import { domainPalette, paletteFromImage, type Palette } from "./palette";

export const PLATE_W = 1920;
export const PLATE_H = 1080;

/** The official rune vectors, used as the watermark motif. Folder name carries
 *  the upstream typo. */
const RUNE_FILE: Record<Domain, string> = {
  Fury: "runes-icons/Offical Vectors/Rune - Fury.svg",
  Calm: "runes-icons/Offical Vectors/Rune - Calm.svg",
  Mind: "runes-icons/Offical Vectors/Rune - Mind.svg",
  Body: "runes-icons/Offical Vectors/Rune - Body.svg",
  Chaos: "runes-icons/Offical Vectors/Rune - Chaos.svg",
  Order: "runes-icons/Offical Vectors/Rune Order.svg",
};

// ── deterministic randomness ───────────────────────────────────────────────

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, and stable across Node and Chrome. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── palette loading ────────────────────────────────────────────────────────

/**
 * Decode the card once and sample it. Runs in the render browser, so the
 * generated data never has to carry a colour table that could drift out of sync
 * with the vendored art.
 */
function usePalette(legend: LegendCard): Palette | null {
  // Module constant, so this is referentially stable per slug and safe as an
  // effect dependency.
  const override = PALETTE_OVERRIDES[legend.slug];
  const [palette, setPalette] = useState<Palette | null>(
    legend.file ? null : { ...domainPalette(legend.domains), ...override },
  );

  useEffect(() => {
    if (!legend.file) return;
    const tune = (p: Palette): Palette => ({ ...p, ...override });
    const handle = delayRender(`palette for ${legend.slug}`);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("no 2d context");
        ctx.drawImage(img, 0, 0);
        setPalette(tune(paletteFromImage(ctx, canvas.width, canvas.height, legend.domains)));
      } catch (err) {
        // A sampling failure should cost this plate its nuance, not the batch.
        console.warn(`${legend.slug}: falling back to domain palette`, err);
        setPalette(tune(domainPalette(legend.domains)));
      }
      continueRender(handle);
    };
    img.onerror = () => {
      setPalette(tune(domainPalette(legend.domains)));
      continueRender(handle);
    };
    img.src = staticFile(`legend-cards/${legend.file}`);
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [legend.file, legend.slug, legend.domains, override]);

  return palette;
}

// ── layers ─────────────────────────────────────────────────────────────────

interface Shard {
  x: number;
  w: number;
  fill: number;
  /** Whether this panel carries a lit leading edge. */
  lit: boolean;
}

/**
 * Large angled panels, all sharing one rake angle. A handful of big shapes
 * reads as designed; the many thin pillars this replaced read as corduroy.
 * Widths follow a seeded rhythm rather than a constant pitch so the rake never
 * turns into a stripe pattern.
 */
function shards(rand: () => number): Shard[] {
  const out: Shard[] = [];
  let x = -420;
  while (x < PLATE_W + 420) {
    const w = 150 + rand() * 380;
    out.push({ x, w, fill: 0.014 + rand() * 0.042, lit: rand() < 0.4 });
    x += w + 60 + rand() * 190;
  }
  return out;
}

interface Motif {
  x: number;
  y: number;
  size: number;
  rot: number;
  opacity: number;
  domain: Domain;
}

/**
 * Rune watermarks on a staggered grid. Density falls off toward the middle-left
 * so the plate keeps a calm area for a subject cut-out or a title.
 */
function motifs(rand: () => number, domains: [Domain, Domain]): Motif[] {
  const out: Motif[] = [];
  const cols = 5;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const jitterX = (rand() - 0.5) * 150;
      const jitterY = (rand() - 0.5) * 110;
      const x = ((c + (r % 2 ? 0.5 : 0)) / cols) * PLATE_W + jitterX;
      const y = ((r + 0.5) / rows) * PLATE_H + jitterY;

      // Distance from the calm zone, normalised.
      const dx = (x - PLATE_W * 0.36) / (PLATE_W * 0.5);
      const dy = (y - PLATE_H * 0.5) / (PLATE_H * 0.6);
      const clear = Math.min(1, Math.sqrt(dx * dx + dy * dy));

      const opacity = (0.16 + rand() * 0.20) * (0.3 + clear * 0.9);
      if (opacity < 0.09) continue;
      out.push({
        x,
        y,
        size: 80 + rand() * 150,
        rot: rand() * 360,
        opacity,
        domain: rand() < 0.62 ? domains[0] : domains[1],
      });
    }
  }
  return out;
}

export interface LegendBackdropProps {
  /** Slug from legends.generated.ts. Kept as a slug rather than the whole card
   *  so input props stay small and a plate can be re-rendered from a name. */
  slug: string;
}

export const LegendBackdrop: React.FC<LegendBackdropProps> = ({ slug }) => {
  const legend = LEGENDS.find((l) => l.slug === slug);
  if (!legend) throw new Error(`unknown legend slug: ${slug}`);
  return <Plate legend={legend} />;
};

const Plate: React.FC<{ legend: LegendCard }> = ({ legend }) => {
  const palette = usePalette(legend);
  const seed = hashSeed(legend.slug);

  // Hold the frame until the palette resolves; delayRender keeps the still from
  // being captured mid-load.
  if (!palette) return <AbsoluteFill style={{ backgroundColor: "#07080a" }} />;

  const { deep, mid, light, accent } = palette;
  const rand = rng(seed);
  // One rake angle shared by the panels and the light shafts. Everything
  // agreeing on a single angle is most of what makes a plate read as designed
  // rather than as layered noise.
  const rake = -22 + rand() * 14;
  const panels = shards(rand);
  const runes = motifs(rand, legend.domains);
  const emblem = legend.domains[0];
  const emblemSize = 820 + rand() * 180;
  const pivot = `${PLATE_W / 2} ${PLATE_H / 2}`;

  return (
    <AbsoluteFill style={{ backgroundColor: deep }}>
      <svg
        width={PLATE_W}
        height={PLATE_H}
        viewBox={`0 0 ${PLATE_W} ${PLATE_H}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Tonal tilt across the frame. */}
          <linearGradient id="tilt" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={deep} />
            <stop offset="0.55" stopColor={mid} stopOpacity="0.55" />
            <stop offset="1" stopColor={light} stopOpacity="0.22" />
          </linearGradient>

          {/* The bloom a subject stands in front of. */}
          <radialGradient id="bloom" cx="0.36" cy="0.44" r="0.70">
            <stop offset="0" stopColor={light} stopOpacity="0.58" />
            <stop offset="0.38" stopColor={mid} stopOpacity="0.34" />
            <stop offset="1" stopColor={mid} stopOpacity="0" />
          </radialGradient>

          <radialGradient id="accentGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={accent} stopOpacity="0.55" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>

          <linearGradient id="topGrade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.46" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bottomGrade" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.58" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={light} stopOpacity="0" />
            <stop offset="0.5" stopColor={light} stopOpacity="0.5" />
            <stop offset="1" stopColor={light} stopOpacity="0" />
          </linearGradient>

          <radialGradient id="vignette" cx="0.42" cy="0.46" r="0.76">
            <stop offset="0.3" stopColor="#000" stopOpacity="0" />
            <stop offset="0.72" stopColor="#000" stopOpacity="0.42" />
            <stop offset="1" stopColor="#000" stopOpacity="0.88" />
          </radialGradient>

          <filter id="soften" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="46" />
          </filter>
          <filter id="shaftBlur" x="-40%" y="-20%" width="180%" height="140%">
            <feGaussianBlur stdDeviation="26" />
          </filter>

          {/* Runes ship as saturated discs (Fury is a bright red coin). Left
              alone on a green field they read as polka dots, so they are pulled
              most of the way to greyscale and then blended into the surface
              rather than painted on top of it. */}
          <filter id="watermark" x="-20%" y="-20%" width="140%" height="140%">
            <feColorMatrix type="saturate" values="0.25" />
          </filter>

          {/* Fine film grain. Keeps flat gradients from banding on a 1080p
              screen and matches the grain on the rest of the TES plates. */}
          <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed={seed % 9973} />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>

        {/* 1. Field */}
        <rect width={PLATE_W} height={PLATE_H} fill={deep} />
        <rect width={PLATE_W} height={PLATE_H} fill="url(#tilt)" />

        {/* 2. Raked panels. Big, few, and all on one angle. */}
        <g transform={`rotate(${rake} ${pivot})`}>
          {panels.map((p, i) => (
            <g key={i}>
              <rect x={p.x} y={-560} width={p.w} height={PLATE_H + 1120} fill={light} opacity={p.fill} />
              {p.lit && (
                <rect x={p.x} y={-560} width={3} height={PLATE_H + 1120} fill={light} opacity={0.13} />
              )}
            </g>
          ))}
        </g>

        {/* 3. The anchoring emblem. Drawn with the rune's own colours rather
            than flooded to a tint: flooding fills the disc and throws the glyph
            away, which is what turns a rune into a bokeh dot. */}
        <g opacity={0.08} filter="url(#watermark)" style={{ mixBlendMode: "soft-light" }}>
          <image
            href={staticFile(RUNE_FILE[emblem])}
            x={PLATE_W * 0.76 - emblemSize / 2}
            y={PLATE_H * 0.54 - emblemSize / 2}
            width={emblemSize}
            height={emblemSize}
          />
        </g>

        {/* 4. Rune watermark field */}
        <g filter="url(#watermark)" style={{ mixBlendMode: "soft-light" }}>
          {runes.map((m, i) => (
            <g key={i} opacity={m.opacity} transform={`rotate(${m.rot} ${m.x} ${m.y})`}>
              <image
                href={staticFile(RUNE_FILE[m.domain])}
                x={m.x - m.size / 2}
                y={m.y - m.size / 2}
                width={m.size}
                height={m.size}
              />
            </g>
          ))}
        </g>

        {/* 5. Light shafts, on the panel angle so the light agrees with the
            architecture. */}
        <g style={{ mixBlendMode: "screen" }} filter="url(#shaftBlur)" transform={`rotate(${rake} ${pivot})`}>
          <rect x={PLATE_W * 0.1} y={-560} width={150} height={PLATE_H + 1120} fill="url(#shaft)" opacity={0.5} />
          <rect x={PLATE_W * 0.26} y={-560} width={54} height={PLATE_H + 1120} fill="url(#shaft)" opacity={0.32} />
          <rect x={PLATE_W * 0.63} y={-560} width={260} height={PLATE_H + 1120} fill="url(#shaft)" opacity={0.28} />
        </g>

        {/* 6. Bloom and accent glows */}
        <rect width={PLATE_W} height={PLATE_H} fill="url(#bloom)" style={{ mixBlendMode: "screen" }} />
        <g style={{ mixBlendMode: "screen" }} filter="url(#soften)">
          <ellipse cx={PLATE_W * 0.83} cy={PLATE_H * 0.19} rx={300} ry={230} fill="url(#accentGlow)" opacity={0.7} />
          <ellipse cx={PLATE_W * 0.13} cy={PLATE_H * 0.88} rx={340} ry={220} fill="url(#accentGlow)" opacity={0.45} />
        </g>

        {/* 7. Edge treatment. The vignette does the framing; the two bars keep
            the extreme top and bottom dark enough to carry a title or a lower
            third without extra scrim in the edit. */}
        <rect width={PLATE_W} height={PLATE_H} fill="url(#vignette)" />
        <rect width={PLATE_W} height={190} fill="url(#topGrade)" />
        <rect y={PLATE_H - 240} width={PLATE_W} height={240} fill="url(#bottomGrade)" />
        <rect width={PLATE_W} height={PLATE_H} filter="url(#grain)" opacity={0.19} style={{ mixBlendMode: "overlay" }} />
      </svg>
    </AbsoluteFill>
  );
};
