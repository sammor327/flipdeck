// Derive a legend's backdrop palette from its own card art.
//
// The plates are procedural, but their colour is not invented: it is sampled
// from the real card so each plate reads as an extension of that specific
// illustration rather than as a generic domain swatch.
//
// Why sampling is fiddly enough to deserve its own module: on a legend card the
// character fills the middle and the rules text box covers the bottom third, so
// the only true backdrop is a thin margin. The search below is deliberately
// biased toward the edges of the art window for exactly that reason. Picking the
// flattest patch anywhere in the frame reliably lands on a cheek or a cloak.
import { mixHex } from "../kit/color";
import { DOMAIN_COLORS, type Domain } from "../cube/props";

export interface Palette {
  /** Darkest backdrop tone; the field's outer colour. */
  deep: string;
  /** The dominant backdrop tone. */
  mid: string;
  /** Brightest backdrop tone; drives the bloom. */
  light: string;
  /** Most saturated off-hue tone; drives motif and edge accents. */
  accent: string;
}

// ── colour helpers ─────────────────────────────────────────────────────────

type RGB = [number, number, number];

function toHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;
}

function fromHex(h: string): RGB {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

function luma([r, g, b]: RGB): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Saturation in the HSV sense, 0..1. */
function sat([r, g, b]: RGB): number {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

function hue([r, g, b]: RGB): number {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h * 60) + 360) % 360;
}

function hueGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Push a colour toward a target luminance, keeping its hue. */
function toLuma(c: RGB, target: number): RGB {
  const l = luma(c);
  if (l < 1) return [target, target, target];
  const k = target / l;
  return c.map((x) => Math.min(255, x * k)) as RGB;
}

/**
 * Pull a colour toward its own grey. The bloom is screen-blended, and a fully
 * saturated highlight blows out far harder than a desaturated one at the same
 * luminance, which is what made the warm legends read several stops brighter
 * than the cool ones as a set.
 */
function desaturate(c: RGB, amount: number): RGB {
  const g = luma(c);
  return c.map((x) => x + (g - x) * amount) as RGB;
}

/**
 * Push a colour up to a minimum saturation, keeping its hue. Riftbound
 * backdrops are strongly coloured, so a near-grey sample means the patch search
 * landed on mist or stone rather than on the backdrop proper. Amplifying what
 * hue is there recovers the card's colour; substituting the domain colour would
 * not, because a legend's backdrop is often nothing like its domain (Nasus is
 * Calm/Mind on a violet field).
 */
function saturateTo(c: RGB, floor: number): RGB {
  const s = sat(c);
  if (s >= floor || s < 0.03) return c;
  const g = luma(c);
  const k = floor / s;
  return c.map((x) => Math.min(255, Math.max(0, g + (x - g) * k))) as RGB;
}

// ── sampling ───────────────────────────────────────────────────────────────

/**
 * The art window: inside the card's printed frame and above the LEGEND/name
 * bar. Fractions of the card rather than pixels, so any CDN derivative size
 * works.
 */
const ART = { x0: 0.05, x1: 0.95, y0: 0.04, y1: 0.60 };

/** Deterministic k-means. Seeded spacing rather than random init, so a given
 *  card always yields byte-identical output and a plate never changes on
 *  re-render. */
function kmeans(pixels: RGB[], k: number, iters = 14): { centre: RGB; count: number }[] {
  if (!pixels.length) return [];
  const sorted = [...pixels].sort((a, b) => luma(a) - luma(b));
  let centres: RGB[] = Array.from({ length: k }, (_, i) =>
    sorted[Math.min(sorted.length - 1, Math.floor((i + 0.5) * sorted.length / k))],
  );

  let assign = new Array(pixels.length).fill(0);
  for (let it = 0; it < iters; it++) {
    let moved = false;
    for (let i = 0; i < pixels.length; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centres.length; c++) {
        const d =
          (pixels[i][0] - centres[c][0]) ** 2 +
          (pixels[i][1] - centres[c][1]) ** 2 +
          (pixels[i][2] - centres[c][2]) ** 2;
        if (d < bestD) [bestD, best] = [d, c];
      }
      if (assign[i] !== best) moved = true;
      assign[i] = best;
    }
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pixels.length; i++) {
      const s = sums[assign[i]];
      s[0] += pixels[i][0];
      s[1] += pixels[i][1];
      s[2] += pixels[i][2];
      s[3]++;
    }
    centres = centres.map((c, i) =>
      sums[i][3] ? ([sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] as RGB) : c,
    );
    if (!moved && it > 0) break;
  }

  const counts = centres.map(() => 0);
  for (const a of assign) counts[a]++;
  return centres.map((centre, i) => ({ centre, count: counts[i] })).filter((c) => c.count > 0);
}

/** How many separate backdrop patches to pool. */
const PATCH_COUNT = 5;

/**
 * Pooled pixels from the several most backdrop-like patches of the art window:
 * low local variance, saturated, and toward the edges.
 *
 * Pooling a handful of patches rather than taking one is the point. A single
 * patch is too narrow a sample and locks onto whichever hue happens to fill the
 * calmest hundred pixels, which is how Vex, on a violet field, came back navy.
 * Sampling the whole border ring instead over-corrects: characters reach the
 * edges too, so averaging the entire ring pulls every plate toward the same
 * muddy middle and cost Ivern its green. A few disjoint patches keep the
 * vividness of the patch search and most of the robustness of the ring.
 */
function backdropPixels(data: Uint8ClampedArray, w: number, h: number): RGB[] {
  const at = (x: number, y: number): RGB => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };

  const patch = Math.max(8, Math.round(Math.min(w, h) * 0.14));
  const step = Math.max(3, Math.round(patch / 5));
  const scored: { x: number; y: number; score: number }[] = [];

  for (let y = 0; y + patch < h; y += step) {
    for (let x = 0; x + patch < w; x += step) {
      let n = 0;
      let sum = 0;
      let sumSq = 0;
      let satSum = 0;
      // Sub-sample the window; full resolution buys nothing for a variance test.
      for (let dy = 0; dy < patch; dy += 3) {
        for (let dx = 0; dx < patch; dx += 3) {
          const px = at(x + dx, y + dy);
          const l = luma(px);
          sum += l;
          sumSq += l * l;
          satSum += sat(px);
          n++;
        }
      }
      const mean = sum / n;
      // Near-black and near-white patches are the printed frame, drop shadow or
      // a specular blowout, none of which carry backdrop colour.
      if (mean < 16 || mean > 236) continue;

      const variance = Math.max(0, sumSq / n - mean * mean);
      // Saturation is a second signal for "this is backdrop". Riftbound
      // backdrops are strongly coloured, whereas the flattest regions of an
      // illustration are often mist, smoke or grey stone.
      const colour = satSum / n;
      // Centre-ness 0..1. Characters live in the middle of the frame, so the
      // middle is penalised rather than merely not preferred.
      const cx = Math.abs((x + patch / 2) / w - 0.5) * 2;
      const cy = Math.abs((y + patch / 2) / h - 0.5) * 2;
      scored.push({ x, y, score: Math.sqrt(variance) * 1.6 + (1 - Math.max(cx, cy)) * 42 - colour * 26 });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  const taken: { x: number; y: number }[] = [];
  for (const c of scored) {
    if (taken.length >= PATCH_COUNT) break;
    // Disjoint patches only, so the pool spans the frame instead of sampling
    // the same spot five times.
    if (taken.some((t) => Math.abs(t.x - c.x) < patch && Math.abs(t.y - c.y) < patch)) continue;
    taken.push(c);
  }

  const out: RGB[] = [];
  for (const t of taken) {
    for (let dy = 0; dy < patch; dy += 2) {
      for (let dx = 0; dx < patch; dx += 2) out.push(at(t.x + dx, t.y + dy));
    }
  }
  return out;
}

// ── public API ─────────────────────────────────────────────────────────────

/** The plate a legend gets when its card art is unavailable: its two domain
 *  colours, spread across the tonal range. Flatter than a sampled plate, but a
 *  complete one. */
export function domainPalette(domains: [Domain, Domain]): Palette {
  const primary = DOMAIN_COLORS[domains[0]];
  const secondary = DOMAIN_COLORS[domains[1]];
  return {
    deep: toHex(toLuma(fromHex(primary), 22)),
    mid: toHex(toLuma(fromHex(primary), 62)),
    light: toHex(desaturate(toLuma(fromHex(mixHex(primary, secondary, 0.35)), 132), 0.32)),
    accent: secondary,
  };
}

/**
 * Sample a decoded card image. Pure given its input, so the same card always
 * produces the same plate.
 */
export function paletteFromImage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  domains: [Domain, Domain],
): Palette {
  const x = Math.round(width * ART.x0);
  const y = Math.round(height * ART.y0);
  const w = Math.round(width * (ART.x1 - ART.x0));
  const h = Math.round(height * (ART.y1 - ART.y0));
  const pixels = backdropPixels(ctx.getImageData(x, y, w, h).data, w, h);
  if (pixels.length < 8) return domainPalette(domains);

  const clusters = kmeans(pixels, 4).sort((a, b) => luma(a.centre) - luma(b.centre));
  const dominant = [...clusters].sort((a, b) => b.count - a.count)[0].centre;
  const darkest = clusters[0].centre;
  const brightest = clusters[clusters.length - 1].centre;

  // Accent: the most saturated cluster that is not simply a lighter version of
  // the dominant tone. Falls back to the second domain, which is never wrong.
  const domHue = hue(dominant);
  const offHue = [...clusters]
    .map((c) => ({ c, score: sat(c.centre) * (0.4 + hueGap(hue(c.centre), domHue) / 180) }))
    .sort((a, b) => b.score - a.score)[0];
  const accent =
    offHue && sat(offHue.c.centre) > 0.22 && hueGap(hue(offHue.c.centre), domHue) > 18
      ? toHex(toLuma(offHue.c.centre, 150))
      : DOMAIN_COLORS[domains[1]];

  // Nudge toward the domain colours so the plate still reads as its domain pair
  // even when the illustration is desaturated. Light touch: the card leads.
  const primary = DOMAIN_COLORS[domains[0]];
  return {
    deep: mixHex(toHex(toLuma(saturateTo(darkest, 0.30), 20)), toHex(toLuma(fromHex(primary), 20)), 0.3),
    mid: mixHex(toHex(toLuma(saturateTo(dominant, 0.38), 58)), toHex(toLuma(fromHex(primary), 58)), 0.22),
    light: toHex(desaturate(toLuma(brightest, 138), 0.32)),
    accent,
  };
}
