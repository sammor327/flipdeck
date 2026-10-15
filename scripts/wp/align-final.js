// Map raw-program times onto the editor's final by audio cross-correlation.
// Both inputs are 8 kHz mono s16le PCM (ffmpeg -ac 1 -ar 8000 -f s16le).
// For each raw time, a 20 s window of the raw's 10 ms RMS envelope is slid
// across the final's envelope near the expected spot (raw + guessOffset,
// +-searchSec); the best normalized correlation wins, then a sample-level
// pass refines it to 1 ms.
//   node scripts/wp/align-final.js raw.pcm final.pcm guessOffsetSec searchSec t1 t2 ...
// Prints "raw -> final (offset, r)". r below about 0.6 means no confident
// match: the editor probably cut or moved that moment.
const fs = require("fs");
const [rawPath, finalPath, guessArg, searchArg, ...times] = process.argv.slice(2);
const SR = 8000, HOP = 80, WIN_S = 20;
const read = (p) => { const b = fs.readFileSync(p); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); };
const raw = read(rawPath), fin = read(finalPath);
const env = (a) => { const n = Math.floor(a.length / HOP), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * HOP; j < (i + 1) * HOP; j++) s += a[j] * a[j]; e[i] = Math.sqrt(s / HOP); } return e; };
const eRaw = env(raw), eFin = env(fin);
const ncc = (a, ao, b, bo, len) => { let ma = 0, mb = 0; for (let i = 0; i < len; i++) { ma += a[ao + i]; mb += b[bo + i]; } ma /= len; mb /= len; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < len; i++) { const x = a[ao + i] - ma, y = b[bo + i] - mb; sab += x * y; saa += x * x; sbb += y * y; } return sab / Math.sqrt(saa * sbb || 1); };
const guess = Number(guessArg), search = Number(searchArg);
for (const t of times.map(Number)) {
  const ro = Math.round((t * SR) / HOP), len = Math.round((WIN_S * SR) / HOP);
  if (ro + len > eRaw.length) { console.log(`${t} -> past the end of the raw`); continue; }
  const center = Math.round(((t + guess) * SR) / HOP), span = Math.round((search * SR) / HOP);
  let best = -2, bestOff = 0;
  for (let fo = Math.max(0, center - span); fo <= Math.min(eFin.length - len, center + span); fo++) {
    const r = ncc(eRaw, ro, eFin, fo, len); if (r > best) { best = r; bestOff = fo; }
  }
  // sample-level refine over +-15 ms on a 2 s window
  const rs = Math.round(t * SR), fsBase = bestOff * HOP, L = 2 * SR; let bestS = fsBase, bestR = -2;
  for (let d = -120; d <= 120; d++) { const fo = fsBase + d; if (fo < 0 || fo + L > fin.length) continue; const r = ncc(raw, rs, fin, fo, L); if (r > bestR) { bestR = r; bestS = fo; } }
  const ft = bestS / SR;
  console.log(`${t.toFixed(2)} -> ${ft.toFixed(3)}  (offset ${(ft - t).toFixed(3)}, r ${best.toFixed(3)})`);
}
