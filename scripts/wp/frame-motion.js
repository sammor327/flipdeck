// Frame-to-frame picture change for a stretch of video: finds repeated
// (frozen) frames that steady container timestamps hide, and how regularly
// they come. A 30 fps camera inside a 60 fps file or render repeats every
// other frame by design (hold 2, steady); judder is when the holds go
// irregular (1, 3, 2, 1, 3), and a freeze is a long hold.
//   node scripts/wp/frame-motion.js <video> [startSec] [durSec] [--frames] [--json]
// A frame counts as a repeat when its change is under 0.15 (on a 0-255 scale,
// 192x108 gray) or under a fifth of the larger neighbouring change, so
// compression noise on a duplicated frame doesn't hide it.
const { spawnSync } = require("child_process");
const FF = require("ffmpeg-static");
const args = process.argv.slice(2);
const [file, startArg, durArg] = args.filter((a) => !a.startsWith("--"));
if (!file) throw new Error("usage: frame-motion.js <video> [startSec] [durSec] [--frames] [--json]");

function measure(file, start, dur) {
  const seek = start != null ? ["-ss", String(start)] : [], t = dur != null ? ["-t", String(dur)] : [];
  const r = spawnSync(FF, ["-hide_banner", "-nostats", ...seek, ...t, "-i", file, "-an", "-vf",
    "scale=192:108,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
    "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  const d = [...(r.stdout || "").matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
  if (!d.length) throw new Error(`no frames read from ${file}\n${(r.stderr || "").slice(-800)}`);
  const rep = d.map((v, i) => v < 0.15 || v < 0.2 * Math.max(d[i - 1] ?? 0, d[i + 1] ?? 0));
  const holds = [];
  let h = 1;
  for (const r of rep) { if (r) h++; else { holds.push(h); h = 1; } }
  holds.push(h);
  const hist = {};
  holds.forEach((x) => (hist[x] = (hist[x] || 0) + 1));
  const dominant = Number(Object.entries(hist).sort((a, b) => b[1] - a[1])[0][0]);
  // judder: holds that differ from the dominant cadence, per second of video
  const offCadence = holds.filter((x) => x !== dominant && x <= 4).length;
  const freezes = holds.filter((x) => x >= 5).length;
  return { frames: d.length, diffs: d, repeatPct: (100 * rep.filter(Boolean).length) / d.length, hist, dominant, judderPerSec: offCadence / (d.length / 60), freezes, longest: Math.max(...holds) };
}
module.exports = { measure };

if (require.main === module) {
  const m = measure(file, startArg, durArg);
  if (args.includes("--json")) { const { diffs, ...rest } = m; console.log(JSON.stringify(rest)); }
  else console.log(`${file} [${startArg ?? 0}+${durArg ?? "all"}]: ${m.frames} frames, repeats ${m.repeatPct.toFixed(1)}%, cadence hold ${m.dominant}, off-cadence holds ${m.judderPerSec.toFixed(2)}/s, freezes(5+) ${m.freezes}, longest ${m.longest}, holds ${Object.entries(m.hist).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}x${v}`).join(" ")}`);
  if (args.includes("--frames")) console.log(m.diffs.map((v) => v.toFixed(2)).join(" "));
}
