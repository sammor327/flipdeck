// Preflight the camera feeds of a podcast shorts batch before anything renders.
//   node scripts/wp/feed-preflight.js name=<video> ...
// Per feed: container rate, real frame timing (VFR check over every packet),
// the picture's own cadence in 6 windows across the file, black bars, and
// resolution. Ends with the `fps` to put on each feed in the short configs.
//
// Why: WP67 shorts 01, 03, 04 and 08 were struck as choppy. Charmer's 60 fps
// file held 30 fps pictures with dropped frames and Blevins's held about 40
// fps, and the 60 fps render showed every irregular repeat (13 to 20
// off-rhythm frames a second against 5 to 7 for Cas's clean 30). Conforming
// each feed to a steady 30 in the mezzanine (FeedConfig.fps) fixes it.
const { spawnSync } = require("child_process");
const path = require("path");
const FF = require("ffmpeg-static");
const FP = path.join(path.dirname(require.resolve("@remotion/compositor-win32-x64-msvc/package.json")), "ffprobe.exe");
const { measure } = require("./frame-motion.js");

const feeds = process.argv.slice(2).map((a) => { const i = a.indexOf("="); return { name: a.slice(0, i), file: a.slice(i + 1) }; });
if (!feeds.length) throw new Error("usage: feed-preflight.js name=<video> ...");
const rec = [];
for (const { name, file } of feeds) {
  const flags = [];
  const s = spawnSync(FP, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,avg_frame_rate:format=duration", "-of", "json", file], { encoding: "utf8" });
  const j = JSON.parse(s.stdout), st = j.streams[0], dur = Number(j.format.duration);
  const rate = ((a) => { const [n, d] = a.split("/").map(Number); return n / d; })(st.r_frame_rate);
  // every packet's timestamp: steady container timing or not
  const pk = spawnSync(FP, ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file], { encoding: "utf8", maxBuffer: 1 << 30 });
  const pts = pk.stdout.trim().split("\n").map(Number).filter((x) => !isNaN(x)).sort((a, b) => a - b);
  let off = 0;
  for (let i = 1; i < pts.length; i++) { const d = pts[i] - pts[i - 1]; if (d > 1.5 / rate || d < 0.5 / rate) off++; }
  if (off > pts.length * 0.001) flags.push(`VFR: ${off} irregular frame gaps (${((100 * off) / pts.length).toFixed(2)}%)`);
  // picture cadence in 6 windows
  const wins = [], crops = [];
  for (let k = 1; k <= 6; k++) {
    const t = (dur * k) / 7;
    const m = measure(file, t, 10);
    wins.push(m);
    const cd = spawnSync(FF, ["-hide_banner", "-nostats", "-ss", String(t), "-i", file, "-frames:v", "3", "-vf", "cropdetect=limit=24:round=2:reset=0", "-f", "null", "-"], { encoding: "utf8" });
    crops.push(((cd.stderr || "").match(/crop=(\d+):(\d+)/g) || []).pop());
  }
  const rep = wins.reduce((a, m) => a + m.repeatPct, 0) / wins.length;
  const effective = rate * (1 - rep / 100);
  const cadences = wins.map((m) => m.dominant);
  const offPerSec = wins.reduce((a, m) => a + m.judderPerSec, 0) / wins.length;
  let fps = 30;
  if (rate >= 50 && rep < 8) { fps = 60; flags.push("true 60 fps camera: keep fps 60"); }
  else if (rate >= 50 && cadences.every((c) => c === 2)) flags.push(`30 fps camera inside a ${rate} fps file (${rep.toFixed(0)}% repeated frames): conform to 30`);
  else if (rate >= 50) flags.push(`irregular frame rhythm: about ${effective.toFixed(0)} real frames/s in a ${rate} fps file, ${offPerSec.toFixed(1)} off-rhythm/s: conform to 30`);
  else if (offPerSec > 4) flags.push(`${rate} fps with ${offPerSec.toFixed(1)} repeats/s (camera drops): expect some judder`);
  if (st.height < 1080) flags.push(`${st.width}x${st.height}: upscaled ${(1080 / st.height).toFixed(1)}x, soft in full-screen shots`);
  const narrow = crops.filter((c) => c && Number(c.split(/[=:]/)[1]) < st.width * 0.97).length;
  if (narrow >= 4) flags.push(`dark side edges or pillarbox in ${narrow}/6 windows (${crops.filter(Boolean).join(" ")}): keep crops away from the edges`);
  rec.push({ name, fps });
  console.log(`${name}: ${st.width}x${st.height} ${rate} fps, ${dur.toFixed(0)} s, repeats ${rep.toFixed(0)}% -> ~${effective.toFixed(0)} real fps`);
  flags.forEach((f) => console.log(`  ${f}`));
}
console.log(`\nfeeds config: ${rec.map((r) => `${r.name} fps: ${r.fps}`).join(", ")}`);
