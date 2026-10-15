// Shift every episode time in a WP packaging doc by deltaSec (when the editor's
// final turns out to sit at a different offset from the one it was timed on).
//   node scripts/wp/retime-package.js <in.md> <out.md> <deltaSec>
// Leaves alone: times labelled raw ("raw 3:02", "raw 60:30 to 62:30"), the
// first chapter's 0:00 (YouTube needs it), the "CTA ~0:30" rule label, and
// decimals ("3:02.8"). Write durations in words, not m:ss, or they shift too.
// Prints every change; read the list before replacing the Drive copy.
const fs = require("fs");
const [inPath, outPath, deltaArg] = process.argv.slice(2);
if (!inPath || !outPath || deltaArg === undefined) throw new Error("usage: retime-package.js <in.md> <out.md> <deltaSec>");
const delta = Number(deltaArg);
const sec = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
let changes = 0;
const out = fs.readFileSync(inPath, "utf8").split("\n").map((line, n) => {
  // the first chapter, in the description block and in the chapters table
  if (/^0:00 /.test(line) || /^\|\s*1\s*\|\s*0:00\s*\|/.test(line)) return line;
  // the chapters table's Raw column (third cell) stays raw
  const tableRow = /^\|\s*\d+\s*\|/.test(line);
  let cell = 0;
  return line.replace(/\||\b\d{1,3}:\d{2}(?!\.\d|\d|:\d)/g, (tok, off, s) => {
    if (tok === "|") { cell++; return tok; }
    if (tableRow && cell === 3) return tok;
    const before = s.slice(0, off);
    if (/raw\s+$/i.test(before) || /raw\s+\d{1,3}:\d{2}\s+(to|-)\s+$/i.test(before) || /CTA ~$/.test(before)) return tok;
    const shifted = fmt(Math.max(0, Math.round(sec(tok) + delta)));
    if (shifted !== tok) { changes++; console.log(`line ${n + 1}: ${tok} -> ${shifted}`); }
    return shifted;
  });
});
fs.writeFileSync(outPath, out.join("\n"));
console.log(`${changes} times shifted by ${delta} s -> ${outPath}`);
