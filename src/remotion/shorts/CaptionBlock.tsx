// TikTok-style word captions in Akzidenz ExtraBold with the TES BlueGreen
// gradient on the active token — the caption grammar every TES vertical short
// shares. Extracted from CardShort so ClipShort renders identical captions.
import React, { useMemo } from "react";
import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";

type Page = { startMs: number; durationMs: number; tokens: { text: string; fromMs: number; toMs: number }[] };

/** Usable caption width at 64 px before a line would wrap (1080 - 2 x 60 margin). */
const LINE_W = 960;
/** Akzidenz ExtraBold uppercase averages about 0.64 em per character at this size. */
const EM_PER_CHAR = 0.64;
const MAX_CHARS = 20;

/**
 * One-line pages: a new page starts at a sentence end, a pause over 450 ms, or
 * when the next word would push the line past MAX_CHARS. Each word stays
 * highlighted until the next one starts, so the highlight never blinks off
 * between words, and a page holds until the next page begins (capped).
 */
function singleLinePages(captions: Caption[]): Page[] {
  const words = captions.filter((c) => c.text.trim());
  const pages: Page[] = [];
  let cur: Caption[] = [];
  const chars = (ws: Caption[]) => ws.map((w) => w.text.trim()).join(" ").length;
  const flush = () => {
    if (cur.length) pages.push({ startMs: cur[0].startMs, durationMs: 0, tokens: cur.map((w, k) => ({ text: k === 0 ? w.text.trimStart() : w.text, fromMs: w.startMs, toMs: w.endMs })) });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = cur[cur.length - 1];
    if (prev && (/[.?!]$/.test(prev.text.trim()) || w.startMs - prev.endMs > 450 || chars([...cur, w]) > MAX_CHARS)) flush();
    cur.push(w);
  }
  flush();
  for (let p = 0; p < pages.length; p++) {
    const toks = pages[p].tokens;
    const nextStart = p + 1 < pages.length ? pages[p + 1].startMs : toks[toks.length - 1].toMs + 600;
    for (let k = 0; k < toks.length; k++) toks[k].toMs = k + 1 < toks.length ? toks[k + 1].fromMs : Math.min(nextStart, toks[k].toMs + 600);
    pages[p].durationMs = Math.min(nextStart, toks[toks.length - 1].toMs) - pages[p].startMs;
  }
  return pages;
}

export const CaptionBlock: React.FC<{
  captions: Caption[];
  tMs: number;
  centerY: number;
  singleLine?: boolean;
  /** extra space between words (em). The active word scales up 8% from its centre, which on a long
   *  word ("DREAMROOT", "INTERESTED") eats the whole space after it; 0.15 keeps a visible gap.
   *  Defaults to 0.15 for single-line pages and 0 (the old spacing) for wrapping ones. */
  wordGapEm?: number;
}> = ({ captions, tMs, centerY, singleLine = false, wordGapEm = singleLine ? 0.15 : 0 }) => {
  const { pages } = useMemo(
    () =>
      singleLine
        ? { pages: singleLinePages(captions) }
        : createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: 1100 }),
    [captions, singleLine]
  );
  const page = pages.find((p) => tMs >= p.startMs && tMs < p.startMs + p.durationMs);
  if (!page) return null;
  const pageChars = page.tokens.map((t) => t.text.trim()).join(" ").length;
  const fontSize = singleLine ? Math.min(64, Math.floor(LINE_W / (pageChars * EM_PER_CHAR))) : 64;
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top: centerY - 130,
        height: 260,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: FAMILY,
        fontWeight: 800,
        fontSize,
        lineHeight: 1.15,
        textTransform: "uppercase",
        whiteSpace: singleLine ? "pre" : "pre-wrap",
      }}
    >
      <div>
        {page.tokens.map((token, i) => {
          const active = tMs >= token.fromMs && tMs < token.toMs;
          const gap = i > 0 && wordGapEm ? { marginLeft: `${wordGapEm}em` } : undefined;
          return active ? (
            <span key={i} style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.9))", ...gap }}>
              <span
                style={{
                  display: "inline-block",
                  transform: "scale(1.08)",
                  backgroundImage: `linear-gradient(120deg, ${BLUE}, ${GREEN})`,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {token.text}
              </span>
            </span>
          ) : (
            <span
              key={i}
              style={{
                color: "#ffffff",
                textShadow: "0 4px 10px rgba(0,0,0,0.9), 0 0 34px rgba(0,0,0,0.55)",
                ...gap,
              }}
            >
              {token.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
