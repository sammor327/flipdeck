// Find the first moment each phrase or known term is spoken in an SRT.
// This is what chapters get built from.
//
//   node find-timestamps.js --srt <file.srt> --phrases "we have Jhin" "next is Vex"
//   node find-timestamps.js --srt <file.srt> --terms terms.json [--fuzzy] [--min-words 2]
//
// --terms takes a JSON array of strings, or an object of {group: [strings]}
// (groups are searched in order, and a term found in an earlier group wins).
// Use it for a vetted vocabulary — card names, product names, guest names —
// so the output is spelled the way the audience searches, not the way the
// transcriber heard it.
//
// --fuzzy also matches near-misses by edit distance, which is how "Kai Reaper"
// resolves to "Baccai Reaper". Fuzzy hits are marked with ~ so they can be
// eyeballed before shipping.
const fs = require("fs");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
function argList(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return [];
  const out = [];
  for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith("--"); j++) out.push(process.argv[j]);
  return out;
}

const SRT = arg("srt");
if (!SRT) {
  console.error('usage: find-timestamps.js --srt <file.srt> (--phrases "a" "b" | --terms terms.json) [--fuzzy] [--min-words 2]');
  process.exit(1);
}
const FUZZY = process.argv.includes("--fuzzy");
const MIN_WORDS = Number(arg("min-words", 2));

const cues = [];
for (const block of fs.readFileSync(SRT, "utf8").split(/\r?\n\r?\n/)) {
  const lines = block.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) continue;
  const m = lines[1].match(/^(\d\d):(\d\d):(\d\d)/);
  if (!m) continue;
  cues.push({ sec: +m[1] * 3600 + +m[2] * 60 + +m[3], text: lines.slice(2).join(" ") });
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Speech runs across cue boundaries, so search a sliding window of 3 cues and
// report the window's first cue — a chapter that starts a beat early is fine,
// one that starts late drops the viewer into the middle of the topic.
const windows = cues.map((c, i) => ({ sec: c.sec, text: norm(cues.slice(i, i + 3).map((x) => x.text).join(" ")) }));

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function find(term) {
  const k = norm(term);
  const words = k.split(" ").length;
  for (const w of windows) if (w.text.includes(k)) return { sec: w.sec, how: "exact" };
  if (!FUZZY || words < 2) return null;
  const tol = k.length <= 12 ? 1 : k.length <= 20 ? 2 : 3;
  for (const w of windows) {
    const toks = w.text.split(" ");
    for (let i = 0; i + words <= toks.length; i++) {
      const cand = toks.slice(i, i + words).join(" ");
      if (Math.abs(cand.length - k.length) <= tol && lev(cand, k) <= tol) return { sec: w.sec, how: "fuzzy" };
    }
  }
  return null;
}

let terms = argList("phrases");
let ordered = terms.map((t) => ({ term: t, group: "" }));
const termsFile = arg("terms");
if (termsFile) {
  const parsed = JSON.parse(fs.readFileSync(termsFile, "utf8"));
  ordered = Array.isArray(parsed)
    ? parsed.map((t) => ({ term: t, group: "" }))
    : Object.entries(parsed).flatMap(([g, list]) => list.map((t) => ({ term: t, group: g })));
}
if (!ordered.length) {
  console.error("nothing to search for: pass --phrases or --terms");
  process.exit(1);
}

const hits = [];
const seen = new Set();
for (const { term, group } of ordered) {
  const k = norm(term);
  if (seen.has(k)) continue; // earlier group wins
  if (k.split(" ").length < MIN_WORDS && termsFile) continue; // short terms collide with ordinary speech
  const h = find(term);
  if (!h) continue;
  seen.add(k);
  hits.push({ term, group, ...h });
}

// A term wholly contained in a longer hit is the longer hit ("Shadow" inside
// "Shadow Fiend"), so keep the most specific name at each moment.
const kept = [];
for (const h of hits.sort((a, b) => a.sec - b.sec)) {
  const dup = kept.find((k) => Math.abs(k.sec - h.sec) < 3 || norm(k.term).includes(norm(h.term)));
  if (dup) {
    if (h.term.length > dup.term.length) Object.assign(dup, h);
    continue;
  }
  kept.push(h);
}

for (const h of kept) {
  console.log(`${fmt(h.sec).padStart(7)}  ${h.how === "fuzzy" ? "~" : " "}${h.term}${h.group ? `  [${h.group}]` : ""}`);
}
const missing = ordered.filter((o) => !seen.has(norm(o.term)));
if (missing.length && !termsFile) {
  console.log(`\nnot found (${missing.length}): ${missing.map((m) => m.term).join(" | ")}`);
}
console.log(`\n${kept.length} hit(s)${FUZZY ? `, ${kept.filter((h) => h.how === "fuzzy").length} fuzzy (verify these)` : ""}`);
