// Turn a transcribe.ts captions JSON into YouTube-uploadable subtitle files.
//
//   npx tsx scripts/shorts/subtitles.ts <video>-0-end.captions.json [fixes.json]
//
// Writes <base>.srt (SubRip, the format YouTube Studio's "Upload file" accepts
// everywhere) and <base>.sbv (YouTube's own SubViewer flavour, the format it
// exports) next to the JSON. Both carry the same cues.
//
// Cue rules follow YouTube's and the BBC's subtitle guidance so the file reads
// as a caption track rather than a transcript dump: at most two lines of at
// most 42 characters, 1 to 7 seconds on screen, a cue ends at sentence
// punctuation when it can, and consecutive cues never overlap.
//
// `fixes.json` is an ordered list of [pattern, replacement] pairs applied to
// each cue's text as case-insensitive regular expressions, which is where
// whisper's card-name garbles get corrected ("Rokus Anthem" -> "Raucous
// Anthem"). Keep that file next to the transcript so the corrections are
// reviewable.
import { readFileSync, writeFileSync } from "fs";
import path from "path";

interface Token {
  text: string;
  startMs: number;
  endMs: number;
}

interface Cue {
  start: number;
  end: number;
  lines: string[];
}

const MAX_LINE = 42;
const MAX_LINES = 2;
const MIN_MS = 1000;
const MAX_MS = 7000;
const GAP_MS = 80;

function loadFixes(file: string | undefined): [RegExp, string][] {
  if (!file) return [];
  const raw = JSON.parse(readFileSync(file, "utf8")) as [string, string][];
  return raw.map(([p, r]) => [new RegExp(p, "gi"), r]);
}

function applyFixes(text: string, fixes: [RegExp, string][]): string {
  let out = text;
  for (const [re, r] of fixes) out = out.replace(re, r);
  return out;
}

/** Break a sentence into lines of at most MAX_LINE characters, on spaces. */
function wrap(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line && (line + " " + w).length > MAX_LINE) {
      lines.push(line);
      line = w;
    } else {
      line = line ? line + " " + w : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Balance a two-line cue so the top line is not a lone word. */
function balance(lines: string[]): string[] {
  if (lines.length !== 2) return lines;
  const words = (lines[0] + " " + lines[1]).split(" ");
  let best = lines;
  let bestDiff = Math.abs(lines[0].length - lines[1].length);
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    if (a.length > MAX_LINE || b.length > MAX_LINE) continue;
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) {
      best = [a, b];
      bestDiff = diff;
    }
  }
  return best;
}

function buildCues(tokens: Token[]): Cue[] {
  // Merge sub-word tokens into words: a token without a leading space continues
  // the previous word (whisper splits "Wat" + "cher").
  const words: Token[] = [];
  for (const t of tokens) {
    const raw = t.text;
    if (!raw.trim()) continue;
    if (words.length && !/^\s/.test(raw) && !/^[,.!?;:]/.test(raw) && !/[,.!?;:]$/.test(words[words.length - 1].text)) {
      const prev = words[words.length - 1];
      prev.text += raw;
      prev.endMs = Math.max(prev.endMs, t.endMs);
      continue;
    }
    if (/^[,.!?;:]/.test(raw) && words.length) {
      // Punctuation token: glue to the previous word.
      const prev = words[words.length - 1];
      prev.text += raw.trim();
      prev.endMs = Math.max(prev.endMs, t.endMs);
      continue;
    }
    words.push({ text: raw.trim(), startMs: t.startMs, endMs: Math.max(t.endMs, t.startMs + 50) });
  }

  const cues: Cue[] = [];
  let buf: Token[] = [];
  const flush = () => {
    if (!buf.length) return;
    const text = buf.map((w) => w.text).join(" ");
    cues.push({ start: buf[0].startMs, end: buf[buf.length - 1].endMs, lines: wrap(text) });
    buf = [];
  };
  for (const w of words) {
    const candidate = [...buf, w].map((x) => x.text).join(" ");
    const tooLong = wrap(candidate).length > MAX_LINES;
    const tooSlow = buf.length && w.endMs - buf[0].startMs > MAX_MS;
    if (tooLong || tooSlow) flush();
    buf.push(w);
    const sentenceEnd = /[.!?]["')]?$/.test(w.text);
    const span = w.endMs - buf[0].startMs;
    if (sentenceEnd && span >= MIN_MS) flush();
  }
  flush();

  // Enforce minimum duration, no overlap, and balanced two-line cues.
  for (let i = 0; i < cues.length; i += 1) {
    const c = cues[i];
    if (c.end - c.start < MIN_MS) c.end = c.start + MIN_MS;
    if (i + 1 < cues.length && c.end > cues[i + 1].start - GAP_MS) c.end = Math.max(c.start + 400, cues[i + 1].start - GAP_MS);
    c.lines = balance(c.lines);
  }
  return cues;
}

function pad(n: number, w: number): string {
  return String(n).padStart(w, "0");
}

function tsSrt(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms % 1000, 3)}`;
}

function tsSbv(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${h}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms % 1000, 3)}`;
}

function main() {
  const [jsonPath, fixesPath] = process.argv.slice(2);
  if (!jsonPath) throw new Error("usage: subtitles.ts <captions.json> [fixes.json]");
  const data = JSON.parse(readFileSync(jsonPath, "utf8")) as { offsetSec: number; captions: Token[] };
  const offset = Math.round((data.offsetSec ?? 0) * 1000);
  const fixes = loadFixes(fixesPath);
  const cues = buildCues(data.captions.map((t) => ({ ...t, startMs: t.startMs + offset, endMs: t.endMs + offset })));
  // Name fixes can lengthen a cue past two lines ("Coldweek" becomes "Cull
  // the Weak"), so re-wrap after fixing and split any cue that no longer fits,
  // dividing its time in proportion to the characters on each side.
  const fixed: Cue[] = [];
  for (const c of cues) {
    let pending: Cue[] = [{ ...c, lines: wrap(applyFixes(c.lines.join(" "), fixes)) }];
    while (pending.length) {
      const cur = pending.shift() as Cue;
      if (cur.lines.length <= MAX_LINES) {
        cur.lines = balance(cur.lines);
        fixed.push(cur);
        continue;
      }
      const words = cur.lines.join(" ").split(" ");
      const half = Math.ceil(words.length / 2);
      const a = words.slice(0, half).join(" ");
      const b = words.slice(half).join(" ");
      const total = a.length + b.length;
      const cut = cur.start + Math.round(((cur.end - cur.start) * a.length) / total);
      pending.unshift({ start: cur.start, end: cut - GAP_MS / 2, lines: wrap(a) }, { start: cut + GAP_MS / 2, end: cur.end, lines: wrap(b) });
    }
  }
  cues.length = 0;
  cues.push(...fixed);

  const base = jsonPath.replace(/\.captions\.json$/, "");
  const srt = cues.map((c, i) => `${i + 1}\n${tsSrt(c.start)} --> ${tsSrt(c.end)}\n${c.lines.join("\n")}\n`).join("\n");
  const sbv = cues.map((c) => `${tsSbv(c.start)},${tsSbv(c.end)}\n${c.lines.join("\n")}\n`).join("\n");
  writeFileSync(`${base}.srt`, srt);
  writeFileSync(`${base}.sbv`, sbv);
  const longest = Math.max(...cues.flatMap((c) => c.lines.map((l) => l.length)));
  const overLines = cues.filter((c) => c.lines.length > MAX_LINES).length;
  console.log(`wrote ${path.basename(base)}.srt and .sbv: ${cues.length} cues, longest line ${longest} chars, ${overLines} cues over ${MAX_LINES} lines`);
}

main();
