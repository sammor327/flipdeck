#!/usr/bin/env node
/**
 * Derives chapter candidates from YouTube auto-caption VTT.
 *
 *   node find-chapters.js CAPTIONS/<id>.en.vtt
 *   node find-chapters.js CAPTIONS/<id>.en.vtt --dump > transcript.txt
 *
 * YouTube ASR VTT carries per-WORD timestamps inline (<00:12:34.567><c>word</c>).
 * Those are the real resolution. The cue start times are the beginning of a
 * rolling ~2-line window, so a phrase can sit several seconds after the cue that
 * appears to contain it. This reads the word-level marks instead, which is what
 * makes a chapter land on the sentence rather than near it.
 *
 * Cues also repeat: YouTube re-emits the previous line with each new one. The
 * word stream is deduped by (time, word) so the transcript reads once.
 */
const fs = require('fs');

const file = process.argv[2];
const dump = process.argv.includes('--dump');
if (!file) { console.error('usage: node find-chapters.js <file.vtt> [--dump]'); process.exit(1); }

const toSec = (t) => {
  const m = t.match(/(?:(\d+):)?(\d+):(\d+)\.(\d+)/);
  if (!m) return null;
  return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
};
const fmt = (s) => {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
};

// ---- build a deduped word stream -------------------------------------------
const raw = fs.readFileSync(file, 'utf8');
const words = [];
const seen = new Set();
let cueStart = null;

for (const line of raw.split(/\r?\n/)) {
  const cue = line.match(/^((?:\d+:)?\d+:\d+\.\d+)\s+-->\s+((?:\d+:)?\d+:\d+\.\d+)/);
  if (cue) { cueStart = toSec(cue[1]); continue; }
  if (!cueStart && cueStart !== 0) continue;
  if (/^(WEBVTT|Kind:|Language:|NOTE)/.test(line) || !line.trim()) continue;

  // Split on inline word timestamps, carrying the running time forward.
  let t = cueStart;
  const parts = line.split(/<((?:\d+:)?\d+:\d+\.\d+)>/);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) { t = toSec(parts[i]); continue; }
    const text = parts[i].replace(/<\/?c[^>]*>/g, '').replace(/<[^>]*>/g, '').trim();
    if (!text) continue;
    for (const w of text.split(/\s+/)) {
      const key = Math.round(t) + '|' + w.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      words.push([t, w]);
    }
  }
}
words.sort((a, b) => a[0] - b[0]);

// --at 26:50,32:14  prints the transcript around each time so a candidate
// boundary can be confirmed before it becomes a chapter. Keyword hits are
// candidates; this is what turns one into a verified timestamp.
const atArg = process.argv.indexOf('--at');
if (atArg !== -1) {
  const span = +(process.argv[process.argv.indexOf('--span') + 1] || 45);
  for (const stamp of process.argv[atArg + 1].split(',')) {
    const p = stamp.split(':').map(Number);
    const t = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    const win = words.filter((w) => w[0] >= t - span && w[0] <= t + span);
    console.log(`\n===== ${stamp} (+-${span}s) =====`);
    let last = -99;
    console.log(win.map(([wt, w]) => {
      const mark = wt - last >= 15 ? (last = wt, `\n[${fmt(wt)}] `) : '';
      return mark + w;
    }).join(' ').replace(/\s+\n/g, '\n'));
  }
  process.exit(0);
}

if (dump) {
  let last = -99;
  const out = [];
  for (const [t, w] of words) {
    if (t - last >= 30) { out.push(`\n[${fmt(t)}] `); last = t; }
    out.push(w + ' ');
  }
  console.log(out.join(''));
  process.exit(0);
}

// ---- search for structural boundaries --------------------------------------
// Phrases that mark a real transition in this channel's format: game starts,
// sideboard breaks, mulligan/deck talk, and the sponsor read.
const MARKS = [
  ['game start',   /\b(game (one|two|three|1|2|3)|first game|second game|third game|next game|onto game|on to game)\b/i],
  ['result',       /\b(that'?s (the )?game|gg|good game|i (win|won) (that|this)|you (win|won) (that|this)|concede)\b/i],
  ['sideboard',    /\b(side ?board(ing)?|swap(ping)? (some )?cards|bring(ing)? in)\b/i],
  ['mulligan',     /\b(mulligan|keep (this|that) hand|i'?ll keep|shuffle up)\b/i],
  ['deck talk',    /\b(the (deck ?list|list)|let'?s (go over|talk about) the deck|deck tech)\b/i],
  ['sponsor',      /\b(team trios|breach the bay|merlion|topdeck|sponsor)\b/i],
];

// Reassemble a sentence window around each word so phrases spanning words match.
const WINDOW = 14;
const hits = [];
for (let i = 0; i < words.length; i++) {
  const phrase = words.slice(i, i + WINDOW).map((w) => w[1]).join(' ');
  for (const [label, re] of MARKS) {
    const m = phrase.match(re);
    if (!m) continue;
    // Only fire when the match begins inside the first few words of the window,
    // otherwise every window covering the phrase reports it.
    if (phrase.indexOf(m[0]) > words[i][1].length + 1) continue;
    hits.push({ t: words[i][0], label, quote: phrase.slice(0, 90) });
    break;
  }
}

// Collapse repeats: keep the first hit of each label per 90s.
const kept = [];
const lastBy = {};
for (const h of hits) {
  if (lastBy[h.label] !== undefined && h.t - lastBy[h.label] < 90) continue;
  lastBy[h.label] = h.t;
  kept.push(h);
}

console.log(`# ${file}`);
console.log(`# words=${words.length}  runtime~${fmt(words[words.length - 1][0])}  candidates=${kept.length}\n`);
for (const h of kept) {
  console.log(`${fmt(h.t).padStart(8)}  ${h.label.padEnd(11)}  "${h.quote}"`);
}
