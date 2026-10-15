// 1080×1920 daily-movers graphic. buildMoversSvg is pure string assembly
// (deterministic given movers + date, so tests can assert on it); renderPng is
// the only rasterization boundary (@resvg/resvg-js, system fonts).
//
// Colors mirror the app's design tokens (src/app/globals.css) — the graphic
// should read as a FlipDeck screen, not a third-party meme card. Deltas follow
// the app's accessibility rule: arrow + signed number, never color alone.

import { Resvg } from "@resvg/resvg-js";
import { gameBySlug, type GameSlug } from "../constants";
import { directionOf, formatMoney, formatSignedPercent } from "../format";
import { TES_LOGO_ASPECT, type PlateRef } from "./brand";
import { dailyCloses } from "./chart";
import { longDate, type DailyMover } from "./movers";
import {
  BAD,
  BORDER,
  FONT_BODY,
  FONT_HEAVY,
  FONT_MEDIUM,
  GOOD,
  INK,
  INK_2,
  MUTED,
  PAGE,
  SURFACE,
  SURFACE_2,
  TES_BLUE,
  TES_GREEN,
  TES_NAME,
} from "./tokens";

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Approximate rendered width (px) of a string — average glyph factor per font
 * size, deliberately generous so truncation triggers a hair early rather than
 * letting text collide with the delta pill.
 */
function approxWidth(text: string, fontSize: number, bold = false): number {
  // Factors sized for Aktiv Grotesk (wider than the Segoe fallback).
  return text.length * fontSize * (bold ? 0.56 : 0.52);
}

/** Truncate with an ellipsis to fit maxPx at the given font size. */
export function truncateToWidth(text: string, maxPx: number, fontSize: number, bold = false): string {
  if (approxWidth(text, fontSize, bold) <= maxPx) return text;
  let t = text;
  while (t.length > 1 && approxWidth(`${t}…`, fontSize, bold) > maxPx) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function deltaColor(delta: number): string {
  const dir = directionOf(delta);
  return dir === "up" ? GOOD : dir === "down" ? BAD : MUTED;
}

/**
 * Two-line word wrap for the generated card face's name header. Returns
 * [line1, line2|null]; overflow past two lines is ellipsized.
 */
export function wrapName(name: string, maxPx: number, fontSize: number): [string, string | null] {
  if (approxWidth(name, fontSize, true) <= maxPx) return [name, null];
  const words = name.split(" ");
  let line1 = words[0];
  let i = 1;
  while (i < words.length && approxWidth(`${line1} ${words[i]}`, fontSize, true) <= maxPx) {
    line1 = `${line1} ${words[i]}`;
    i++;
  }
  const rest = words.slice(i).join(" ");
  return [
    truncateToWidth(line1, maxPx, fontSize, true),
    rest ? truncateToWidth(rest, maxPx, fontSize, true) : null,
  ];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The art column: real art (pre-inlined data URI) clipped to the card frame,
 * else an SVG port of CardArt.tsx's generated "full" face — accent glow, gem
 * mark, name header, set/rarity footer — so demo cards without an imageUrl
 * show the same art the app does. `uid` keys per-panel defs ids.
 */
export function cardArtSvg(m: DailyMover, box: Box, accent: string, uid: number): string {
  const r = 14;
  const frame = `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${r}" fill="none" stroke="${BORDER}" stroke-width="2"/>`;

  if (m.artDataUri) {
    return `
    <clipPath id="art-clip-${uid}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${r}"/></clipPath>
    <image href="${m.artDataUri}" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#art-clip-${uid})"/>
    ${frame}`;
  }

  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const glow = `<radialGradient id="art-glow-${uid}" cx="0.32" cy="0.22" r="0.85">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.4"/>
      <stop offset="55%" stop-color="${accent}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${r}" fill="#1d1d1c"/>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${r}" fill="url(#art-glow-${uid})"/>`;

  // Small (slim-row) art: just the gem on the glow — text would be illegible.
  if (box.w < 100) {
    const g = Math.min(box.w, box.h) * 0.26;
    return `${glow}
    <path d="M${cx} ${cy - g} L${cx + g * 0.72} ${cy} L${cx} ${cy + g} L${cx - g * 0.72} ${cy} Z" fill="${accent}" opacity="0.9"/>
    ${frame}`;
  }

  const pad = 16;
  const [line1, line2] = wrapName(m.name, box.w - pad * 2, 22);
  const gy = box.y + box.h * 0.54;
  const g = 42; // gem half-height
  return `${glow}
    <text x="${box.x + pad}" y="${box.y + 44}" font-family="${FONT_HEAVY}" font-size="22" font-weight="800" fill="${INK}">${esc(line1)}</text>
    ${line2 ? `<text x="${box.x + pad}" y="${box.y + 74}" font-family="${FONT_HEAVY}" font-size="22" font-weight="800" fill="${INK}">${esc(line2)}</text>` : ""}
    <path d="M${cx} ${gy - g} L${cx + g * 0.72} ${gy} L${cx} ${gy + g} L${cx - g * 0.72} ${gy} Z" fill="${accent}" opacity="0.9"/>
    <text x="${box.x + pad}" y="${box.y + box.h - 18}" font-family="${FONT_BODY}" font-size="19" fill="${MUTED}">${esc(m.setCode)}</text>
    <text x="${box.x + box.w - pad}" y="${box.y + box.h - 18}" font-family="${FONT_BODY}" font-size="19" fill="${MUTED}" text-anchor="end">${esc(truncateToWidth(m.rarity, box.w * 0.55, 19))}</text>
    ${frame}`;
}

/** Compact 2-week sparkline (line + endpoint dot, no axes) for a slim row. */
function sparkline(series: DailyMover["series"], box: Box, color: string): string {
  const closes = dailyCloses(series);
  if (closes.length < 2) return "";
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const pts = closes.map((p, i) => {
    const px = box.x + (i / (closes.length - 1)) * box.w;
    const py = box.y + box.h - ((p - min) / span) * box.h;
    return [px, py] as const;
  });
  const d = `M${pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" L")}`;
  const [ex, ey] = pts[pts.length - 1];
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity="0.95"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="${color}" stroke="${INK}" stroke-width="1.5"/>`;
}

/**
 * One slim mover row (12 per document: 6 gainers + 6 drops): rank, small art,
 * name + category tag, price, a 2-week sparkline, and the weekly-move pill.
 * `uid` must be unique across the document — it keys the art clip/gradient ids.
 */
function panel(m: DailyMover, rank: number, uid: number, x: number, y: number, w: number, h: number, accent: string): string {
  const color = deltaColor(m.movePct);
  const deltaText = formatSignedPercent(m.movePct);
  const dir = directionOf(m.movePct);
  const midY = y + h / 2;

  const art: Box = { x: x + 50, y: y + 12, w: 52, h: h - 24 };
  const tx = art.x + art.w + 18;

  // Right cluster: delta pill (far right) ← price ← sparkline.
  const triW = 15;
  const triGap = 8;
  const dtW = approxWidth(deltaText, 26, true);
  const pillW = triW + triGap + dtW + 34;
  const pillX = x + w - 22 - pillW;
  const priceStr = formatMoney(m.price);
  const priceRX = pillX - 22;
  const priceLX = priceRX - approxWidth(priceStr, 30, true);
  const spark: Box = { x: priceLX - 22 - 150, y: y + 22, w: 150, h: h - 44 };

  // Category tag pill on the info line.
  const tag = m.category === "collectable" ? "COLLECTABLE" : "PLAYABLE";
  const tagW = approxWidth(tag, 15, true) + 20;
  const infoX = tx + tagW + 12;
  const setLine = esc(
    truncateToWidth(
      `${m.setName} · ${m.setCode} #${m.collectorNumber}`,
      spark.x - 24 - infoX,
      17
    )
  );
  const name = esc(truncateToWidth(m.name, spark.x - 24 - tx, 26, true));

  const triTop = midY - 7;
  const triangle =
    dir === "up"
      ? `<path d="M${pillX + 18 + triW / 2} ${triTop} L${pillX + 18 + triW} ${triTop + 14} L${pillX + 18} ${triTop + 14} Z" fill="${color}"/>`
      : `<path d="M${pillX + 18} ${triTop} L${pillX + 18 + triW} ${triTop} L${pillX + 18 + triW / 2} ${triTop + 14} Z" fill="${color}"/>`;

  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${SURFACE}" fill-opacity="0.86" stroke="${BORDER}" stroke-width="1.5"/>
    ${cardArtSvg(m, art, accent, uid)}
    <circle cx="${x + 27}" cy="${midY}" r="16" fill="${SURFACE_2}" stroke="${TES_BLUE}" stroke-width="2.5"/>
    <text x="${x + 27}" y="${midY + 6}" font-family="${FONT_HEAVY}" font-size="17" font-weight="800" fill="${TES_BLUE}" text-anchor="middle">${rank}</text>
    <text x="${tx}" y="${y + 40}" font-family="${FONT_HEAVY}" font-size="26" font-weight="800" fill="${INK}">${name}</text>
    <rect x="${tx}" y="${y + 54}" width="${tagW}" height="24" rx="12" fill="${SURFACE_2}" stroke="${BORDER}" stroke-width="1.5"/>
    <text x="${tx + tagW / 2}" y="${y + 71}" font-family="${FONT_HEAVY}" font-size="15" font-weight="800" fill="${INK_2}" text-anchor="middle" letter-spacing="0.5">${tag}</text>
    <text x="${infoX}" y="${y + 71}" font-family="${FONT_MEDIUM}" font-size="17" fill="${MUTED}">${setLine}</text>
    ${sparkline(m.series, spark, color)}
    <text x="${priceRX}" y="${midY + 10}" font-family="${FONT_HEAVY}" font-size="30" font-weight="800" fill="${INK}" text-anchor="end">${esc(priceStr)}</text>
    <rect x="${pillX}" y="${midY - 22}" width="${pillW}" height="44" rx="22" fill="${SURFACE_2}" stroke="${color}" stroke-width="2.5"/>
    ${triangle}
    <text x="${pillX + 18 + triW + triGap}" y="${midY + 9}" font-family="${FONT_HEAVY}" font-size="26" font-weight="800" fill="${color}">${esc(deltaText)}</text>
  </g>`;
}

export interface MoversGraphicOptions {
  gameSlug: GameSlug;
  now: Date;
  /** TES logo (data URI). Absent → text wordmark fallback. See brand.ts. */
  logoDataUri?: string | null;
  /**
   * Background plates (brand.ts). `base` is cover-cropped grain; the arrow
   * plates are composited at NATIVE 1920×1080 scale so the arrow shapes stay
   * exactly as drawn — offset so the clusters land in text-free corners.
   */
  bg?: {
    base?: PlateRef | null;
    arrowsRight?: PlateRef | null;
    arrowsLeft?: PlateRef | null;
  } | null;
  /** Rift Registry events the play-frequency weighting used (footer credit). */
  metaEvents?: string[];
}

// Native-scale plate offsets: GenericBG1's arrow cluster lands top-right
// (clear of the headline, which ends ~x700); GenericBG2 is pushed so only its
// bottom-right corner arrow shows at the canvas corner.
const BG1_OFFSET = { x: -740, y: 0 };
const BG2_OFFSET = { x: -800, y: 850 };

export interface MoverSection {
  /** Section heading, e.g. "TOP GAINERS" / "TOP DROPS". */
  label: string;
  direction: "up" | "down";
  movers: DailyMover[];
}

/** Section header: a direction triangle + label, with a rule to the right. */
function sectionHeader(section: MoverSection, x: number, y: number, right: number): string {
  const color = section.direction === "up" ? GOOD : BAD;
  const t = 20; // triangle size
  const tri =
    section.direction === "up"
      ? `<path d="M${x + t / 2} ${y} L${x + t} ${y + 20} L${x} ${y + 20} Z" fill="${color}"/>`
      : `<path d="M${x} ${y} L${x + t} ${y} L${x + t / 2} ${y + 20} Z" fill="${color}"/>`;
  const labelX = x + t + 20;
  const labelW = approxWidth(section.label, 32, true) + 8;
  return `${tri}
  <text x="${labelX}" y="${y + 21}" font-family="${FONT_HEAVY}" font-size="32" font-weight="800" fill="${INK}" letter-spacing="3">${esc(section.label)}</text>
  <line x1="${labelX + labelW + 24}" y1="${y + 12}" x2="${right}" y2="${y + 12}" stroke="${BORDER}" stroke-width="2"/>`;
}

/**
 * Full 1080×1920 SVG document: a "TOP GAINERS" section (6 rows) and a
 * "TOP DROPS" section (6 rows). Each section renders as many of its movers as
 * fit its slot count.
 */
export function buildMoversSvg(sections: MoverSection[], opts: MoversGraphicOptions): string {
  const game = gameBySlug(opts.gameSlug);
  const accent = game?.accentColor ?? "#199e70";
  const gameName = (game?.name ?? opts.gameSlug).toUpperCase();

  const margin = 64;
  const w = CANVAS_W - margin * 2;
  const panelH = 96;
  const panelGap = 6;
  const labelZone = 44;

  let cursor = 490;
  let uid = 0; // document-unique panel counter (defs ids must not collide)
  const slots: Record<string, number> = { up: 6, down: 6 };
  const body: string[] = [];
  for (const section of sections.slice(0, 2)) {
    const movers = section.movers.slice(0, slots[section.direction] ?? 6);
    if (movers.length === 0) continue;
    body.push(sectionHeader(section, margin, cursor, CANVAS_W - margin));
    cursor += labelZone;
    movers.forEach((m, i) => {
      body.push(panel(m, i + 1, ++uid, margin, cursor, w, panelH, accent));
      cursor += panelH + panelGap;
    });
    cursor += 14; // gap before the next section
  }

  const metaCredit = opts.metaEvents?.length
    ? `Prices: TCGplayer · Play data: Rift Registry (last ${opts.metaEvents.length} RQs) · Not financial advice`
    : "Prices: TCGplayer via tcgcsv · Not financial advice";

  // Brand header: TES logo (BlueGreen colorway) top-left, or the wordmark in
  // the brand gradient when the asset is missing.
  const logoW = 340;
  const logoH = Math.round(logoW * TES_LOGO_ASPECT);
  const wordmark = opts.logoDataUri
    ? `<image href="${opts.logoDataUri}" x="${margin}" y="52" width="${logoW}" height="${logoH}"/>`
    : `<text x="${margin}" y="140" font-family="${FONT_HEAVY}" font-size="44" font-weight="800" fill="url(#tes-grad)">${esc(TES_NAME)}</text>`;

  return `<svg width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tes-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${TES_BLUE}"/>
      <stop offset="1" stop-color="${TES_GREEN}"/>
    </linearGradient>
    <linearGradient id="hdr-scrim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000000" stop-opacity="0.66"/>
      <stop offset="0.55" stop-color="#000000" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="${PAGE}"/>
  ${opts.bg?.base ? `<image href="${opts.bg.base.dataUri}" x="0" y="0" width="${CANVAS_W}" height="${CANVAS_H}" preserveAspectRatio="${opts.bg.base.align} slice"/>` : ""}
  ${opts.bg?.arrowsRight ? `<image href="${opts.bg.arrowsRight.dataUri}" x="${BG1_OFFSET.x}" y="${BG1_OFFSET.y}" width="1920" height="1080"/>` : ""}
  ${opts.bg?.arrowsLeft ? `<image href="${opts.bg.arrowsLeft.dataUri}" x="${BG2_OFFSET.x}" y="${BG2_OFFSET.y}" width="1920" height="1080"/>` : ""}
  ${opts.bg?.arrowsRight ? `<rect x="0" y="0" width="${CANVAS_W}" height="560" fill="url(#hdr-scrim)"/>` : ""}
  <rect width="${CANVAS_W}" height="14" fill="url(#tes-grad)"/>
  ${wordmark}
  <text x="${margin}" y="300" font-family="${FONT_HEAVY}" font-size="80" font-weight="800" fill="${INK}">${esc(gameName)}</text>
  <text x="${margin}" y="370" font-family="${FONT_HEAVY}" font-size="54" font-weight="800" fill="url(#tes-grad)">DAILY TOP MOVERS</text>
  <text x="${margin}" y="410" font-family="${FONT_MEDIUM}" font-size="27" fill="${MUTED}">${esc(longDate(opts.now))} · Biggest 1-week average price moves</text>
  <text x="${margin}" y="444" font-family="${FONT_MEDIUM}" font-size="25" fill="${MUTED}">TCGplayer market price · Near Mint · weighted by recent-event play</text>
  <line x1="${margin}" y1="470" x2="${CANVAS_W - margin}" y2="470" stroke="${BORDER}" stroke-width="2"/>
${body.join("\n")}
  <line x1="${margin}" y1="1848" x2="${CANVAS_W - margin}" y2="1848" stroke="${BORDER}" stroke-width="2"/>
  <text x="${margin}" y="1889" font-family="${FONT_MEDIUM}" font-size="23" fill="${MUTED}">${esc(metaCredit)}</text>
</svg>`;
}

/**
 * Rasterize the SVG to a 1080×1920 PNG. `fontFiles` supplies the brand fonts
 * (brand.ts); system fonts stay loaded as the fallback stack.
 */
export function renderPng(svg: string, fontFiles: string[] = []): Buffer {
  const resvg = new Resvg(svg, {
    background: PAGE,
    font: {
      fontFiles,
      loadSystemFonts: true,
      defaultFontFamily: fontFiles.length > 0 ? "Akzidenz-Grotesk Next Regular" : "Segoe UI",
    },
  });
  return Buffer.from(resvg.render().asPng());
}
