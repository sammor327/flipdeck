// Monthly 1920×1080 compilation pages: a 5×3 wall of 15 cards, rendered as a
// paginated set — three "gainers" pages and three "drops" pages. Landscape, so
// the brand's own 1920×1080 plate drops in full-bleed. Card names are wrapped
// and auto-shrunk so the FULL name always shows (never truncated); art comes
// pre-resolved (local cache → CDN → same-champion fallback, see art.ts) so a
// real image essentially always appears.

import { Resvg } from "@resvg/resvg-js";
import { gameBySlug, type GameSlug } from "../constants";
import { directionOf, formatMoney, formatSignedPercent } from "../format";
import { TES_LOGO_ASPECT, type PlateRef } from "./brand";
import type { DailyMover } from "./movers";
import { cardArtSvg, esc, type Box } from "./render";
import { BAD, BORDER, FONT_BODY, FONT_HEAVY, FONT_MEDIUM, GOOD, INK, INK_2, MUTED, PAGE, SURFACE, SURFACE_2, TES_BLUE, TES_GREEN, TES_NAME } from "./tokens";

export const COMPILE_W = 1920;
export const COMPILE_H = 1080;

const COLS = 5;
const ROWS = 3;
export const CARDS_PER_PAGE = COLS * ROWS;

function approxWidth(text: string, fontSize: number, bold = false): number {
  return text.length * fontSize * (bold ? 0.56 : 0.52);
}

/**
 * Greedy word-wrap that guarantees the FULL name shows: it shrinks the font
 * until the text fits `maxLines`, down to a floor. Only an absurdly long name
 * hitting the floor would clip — real card names fit in ≤3 lines.
 */
function wrapLines(text: string, maxW: number, startSize: number, maxLines: number): { lines: string[]; fontSize: number } {
  for (let fs = startSize; ; fs -= 1) {
    const lines: string[] = [];
    let cur = "";
    for (const word of text.split(" ")) {
      const candidate = cur ? `${cur} ${word}` : word;
      if (!cur || approxWidth(candidate, fs, true) <= maxW) cur = candidate;
      else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines || fs <= 13) return { lines: lines.slice(0, maxLines), fontSize: fs };
  }
}

function moveColor(pct: number): string {
  const d = directionOf(pct);
  return d === "up" ? GOOD : d === "down" ? BAD : MUTED;
}

/** One vertical card cell: art on top, full wrapped name, then move + price. */
function cell(m: DailyMover, rank: number, uid: number, x: number, y: number, w: number, h: number, accent: string): string {
  const color = moveColor(m.movePct);
  const dir = directionOf(m.movePct);

  const artH = 150;
  const artW = Math.round((artH * 63) / 88);
  const ax = x + Math.round((w - artW) / 2);
  const art: Box = { x: ax, y: y + 14, w: artW, h: artH };

  const nameTop = art.y + artH + 30;
  const { lines, fontSize } = wrapLines(m.name, w - 28, 23, 3);
  const lineH = fontSize + 5;
  const nameSvg = lines
    .map((ln, i) => `<text x="${x + w / 2}" y="${nameTop + i * lineH}" font-family="${FONT_HEAVY}" font-size="${fontSize}" font-weight="800" fill="${INK}" text-anchor="middle">${esc(ln)}</text>`)
    .join("\n");

  const rowY = y + h - 24;
  const tri =
    dir === "up"
      ? `<path d="M${x + 18} ${rowY - 20} L${x + 34} ${rowY - 20} L${x + 26} ${rowY - 4} Z" fill="${color}" transform="rotate(180 ${x + 26} ${rowY - 12})"/>`
      : `<path d="M${x + 18} ${rowY - 20} L${x + 34} ${rowY - 20} L${x + 26} ${rowY - 4} Z" fill="${color}"/>`;

  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${SURFACE}" fill-opacity="0.9" stroke="${BORDER}" stroke-width="1.5"/>
    ${cardArtSvg(m, art, accent, uid)}
    <circle cx="${art.x + 4}" cy="${art.y + 4}" r="19" fill="${SURFACE_2}" stroke="${TES_BLUE}" stroke-width="2.5"/>
    <text x="${art.x + 4}" y="${art.y + 10}" font-family="${FONT_HEAVY}" font-size="19" font-weight="800" fill="${TES_BLUE}" text-anchor="middle">${rank}</text>
    ${nameSvg}
    ${tri}
    <text x="${x + 42}" y="${rowY}" font-family="${FONT_HEAVY}" font-size="27" font-weight="800" fill="${color}">${esc(formatSignedPercent(m.movePct))}</text>
    <text x="${x + w - 16}" y="${rowY}" font-family="${FONT_HEAVY}" font-size="27" font-weight="800" fill="${INK}" text-anchor="end">${esc(formatMoney(m.price))}</text>
  </g>`;
}

export interface CompilationOptions {
  gameSlug: GameSlug;
  now: Date;
  windowDays: number;
  direction: "up" | "down";
  /** Rank range for the page header, e.g. "1–15". */
  rangeLabel: string;
  logoDataUri?: string | null;
  plateDataUri?: string | null;
}

/** Full 1920×1080 SVG: header + a 5×3 grid of 15 gainers or drops. */
export function buildCompilationSvg(movers: DailyMover[], opts: CompilationOptions): string {
  const game = gameBySlug(opts.gameSlug);
  const accent = game?.accentColor ?? "#199e70";
  const gameName = (game?.name ?? opts.gameSlug).toUpperCase();
  const weeks = Math.round(opts.windowDays / 7);
  const up = opts.direction === "up";
  const dirColor = up ? GOOD : BAD;
  const dirWord = up ? "GAINERS" : "DROPS";

  const margin = 50;
  const headerH = 172;
  const footerH = 46;
  const gapX = 16;
  const gapY = 16;
  const cellW = (COMPILE_W - margin * 2 - gapX * (COLS - 1)) / COLS;
  const cellH = (COMPILE_H - headerH - footerH - gapY * (ROWS - 1)) / ROWS;

  const cells = movers
    .slice(0, CARDS_PER_PAGE)
    .map((m, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = margin + col * (cellW + gapX);
      const y = headerH + row * (cellH + gapY);
      return cell(m, i + 1, i + 1, x, y, cellW, cellH, accent);
    })
    .join("\n");

  const logoW = 300;
  const logoH = Math.round(logoW * TES_LOGO_ASPECT);
  const wordmark = opts.logoDataUri
    ? `<image href="${opts.logoDataUri}" x="${margin}" y="40" width="${logoW}" height="${logoH}"/>`
    : `<text x="${margin}" y="108" font-family="${FONT_HEAVY}" font-size="40" font-weight="800" fill="url(#tes-grad)">${esc(TES_NAME)}</text>`;
  const titleX = margin + logoW + 48;
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(opts.now);
  const bigTri = up
    ? `<path d="M${titleX + 14} 92 L${titleX + 42} 92 L${titleX + 28} 62 Z" fill="${dirColor}"/>`
    : `<path d="M${titleX + 14} 62 L${titleX + 42} 62 L${titleX + 28} 92 Z" fill="${dirColor}"/>`;

  return `<svg width="${COMPILE_W}" height="${COMPILE_H}" viewBox="0 0 ${COMPILE_W} ${COMPILE_H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tes-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${TES_BLUE}"/>
      <stop offset="1" stop-color="${TES_GREEN}"/>
    </linearGradient>
  </defs>
  <rect width="${COMPILE_W}" height="${COMPILE_H}" fill="${PAGE}"/>
  ${opts.plateDataUri ? `<image href="${opts.plateDataUri}" x="0" y="0" width="${COMPILE_W}" height="${COMPILE_H}" preserveAspectRatio="xMidYMid slice" opacity="0.5"/>` : ""}
  <rect width="${COMPILE_W}" height="12" fill="url(#tes-grad)"/>
  ${wordmark}
  ${bigTri}
  <text x="${titleX + 58}" y="86" font-family="${FONT_HEAVY}" font-size="56" font-weight="800" fill="${INK}">${esc(gameName)} · ${weeks}-WEEK <tspan fill="${dirColor}">${dirWord}</tspan></text>
  <text x="${titleX}" y="128" font-family="${FONT_MEDIUM}" font-size="27" fill="url(#tes-grad)">Biggest ${up ? "increases" : "decreases"} · ranks ${esc(opts.rangeLabel)} · ${esc(monthLabel)}</text>
  <text x="${titleX}" y="160" font-family="${FONT_MEDIUM}" font-size="22" fill="${MUTED}">TCGplayer market price · Near Mint · ${weeks}-week change</text>
${cells}
  <text x="${margin}" y="${COMPILE_H - 16}" font-family="${FONT_BODY}" font-size="22" fill="${MUTED}">Prices: TCGplayer via tcgcsv · Not financial advice</text>
  <text x="${COMPILE_W - margin}" y="${COMPILE_H - 16}" font-family="${FONT_HEAVY}" font-size="22" font-weight="800" fill="${INK_2}" text-anchor="end" letter-spacing="2">${esc(TES_NAME)}</text>
</svg>`;
}

/** Rasterize a compilation page to a 1920×1080 PNG. */
export function renderCompilationPng(svg: string, fontFiles: string[] = []): Buffer {
  const resvg = new Resvg(svg, {
    background: PAGE,
    font: { fontFiles, loadSystemFonts: true, defaultFontFamily: fontFiles.length > 0 ? "Akzidenz-Grotesk Next Regular" : "Segoe UI" },
  });
  return Buffer.from(resvg.render().asPng());
}
