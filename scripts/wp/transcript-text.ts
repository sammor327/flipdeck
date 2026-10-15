// Readable transcripts from a transcribe.ts captions.json:
//   <out>.ts.txt        one line per sentence, "[m:ss] text" (the packaging read)
//   <out>.speakers.txt  the same text attributed by the vMix Call mics
//                       ("[m:ss] CAS: ..."), so every quote in a package or
//                       short is checked against the person's own mic, never
//                       guessed from the slides or the packaging doc.
//
//   npx tsx scripts/wp/transcript-text.ts <captions.json> <outBase> [<calls-activity.json> name ...]
//
// calls-activity.json is speaker-activity.ts run on the program with the call
// audio as feeds (offsets near 0). Each word goes to the loudest mic after
// normalizing every mic's speech level (p95 -> 0.15), then labels are smoothed
// over +-5 words so one-word interjections don't shred the paragraphs.
import { readFileSync, writeFileSync } from "fs";

const [capsPath, outBase, actPath, ...names] = process.argv.slice(2);
if (!capsPath || !outBase) throw new Error("usage: transcript-text.ts <captions.json> <outBase> [<calls-activity.json> name ...]");
const caps = JSON.parse(readFileSync(capsPath, "utf8"));
const off: number = caps.offsetSec ?? 0;
type W = { s: number; e: number; t: string };
const words: W[] = [];
for (const c of caps.captions as { text: string; startMs: number; endMs: number }[]) {
  if (words.length && !c.text.startsWith(" ")) { words[words.length - 1].t += c.text; words[words.length - 1].e = c.endMs / 1000 + off; }
  else words.push({ s: c.startMs / 1000 + off, e: c.endMs / 1000 + off, t: c.text });
}
const ts = (s: number) => `[${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}]`;

const lines: string[] = [];
let cur = "", st: number | null = null;
for (const w of words) {
  if (st === null) st = w.s;
  cur += w.t;
  const end = w.t.trim().slice(-1);
  if (("."+"?!").includes(end) && cur.length > 40 || w.s - st > 15) { lines.push(`${ts(st)} ${cur.trim()}`); cur = ""; st = null; }
}
if (cur.trim() && st !== null) lines.push(`${ts(st)} ${cur.trim()}`);
writeFileSync(`${outBase}.ts.txt`, lines.join("\n") + "\n");
console.log(`${outBase}.ts.txt: ${lines.length} lines`);

if (actPath) {
  const act = JSON.parse(readFileSync(actPath, "utf8"));
  const win = act.windowMs / 1000;
  const use = names.length ? names : Object.keys(act.feeds);
  const env: Record<string, number[]> = {};
  for (const n of use) {
    const e: number[] = act.feeds[n].envelope;
    const p95 = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.95)] || 1;
    env[n] = e.map((x) => (x * 0.15) / p95);
  }
  const level = (n: string, t0: number, t1: number) => {
    const o = act.feeds[n].offsetSec, e = env[n];
    const a = Math.max(0, Math.floor((t0 - o) / win)), b = Math.max(a + 1, Math.floor((t1 - o) / win));
    let s = 0; for (let i = a; i < b && i < e.length; i++) s += e[i] * e[i];
    return s / (b - a);
  };
  const raw = words.map((w) => {
    let best = "?", bv = 1e-5;
    for (const n of use) { const v = level(n, w.s, Math.max(w.e, w.s + 0.2)); if (v > bv) { bv = v; best = n; } }
    return best;
  });
  const smooth = raw.map((_, i) => {
    const c: Record<string, number> = {};
    for (const l of raw.slice(Math.max(0, i - 5), i + 6)) if (l !== "?") c[l] = (c[l] ?? 0) + 1;
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    return top ? top[0] : "?";
  });
  const out: string[] = [];
  let lab = "", s0 = 0, text = "";
  words.forEach((w, i) => {
    if (smooth[i] === lab && text.length < 600) text += w.t;
    else { if (text) out.push(`${ts(s0)} ${lab.toUpperCase()}: ${text.trim()}`); lab = smooth[i]; s0 = w.s; text = w.t; }
  });
  if (text) out.push(`${ts(s0)} ${lab.toUpperCase()}: ${text.trim()}`);
  writeFileSync(`${outBase}.speakers.txt`, out.join("\n") + "\n");
  console.log(`${outBase}.speakers.txt: ${out.length} turns`);
}
