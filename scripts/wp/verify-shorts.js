// Frame strip per rendered podcast short: thumb (frame 1), cold open, the
// midpoint of every speaker cut, 0.6 s into every insert, and the last 0.3 s.
// Prints duration and streams next to the duration the props expect.
//   node scripts/wp/verify-shorts.js <batchDir> <id>...
// Reads <batchDir>/props/<id>.props.json and <batchDir>/exports/<id>.mp4,
// writes <batchDir>/audit/verify/<id>.jpg (read every strip).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const FF = require("ffmpeg-static");
const FP = path.join(path.dirname(require.resolve("@remotion/compositor-win32-x64-msvc/package.json")), "ffprobe.exe");
const { measure } = require("./frame-motion.js");
const [batch, ...ids] = process.argv.slice(2);
if (!batch || !ids.length) throw new Error("usage: verify-shorts.js <batchDir> <id>...");
const outDir = path.join(batch, "audit", "verify");
fs.mkdirSync(outDir, { recursive: true });
for (const id of ids) {
  const p = JSON.parse(fs.readFileSync(path.join(batch, "props", `${id}.props.json`), "utf8"));
  const mp4 = path.join(batch, "exports", `${id}.mp4`);
  const probe = execFileSync(FP, ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "compact", mp4]).toString();
  const dur = Number(/duration=([\d.]+)/.exec(probe)[1]);
  const streams = (probe.match(/codec_type=(\w+)/g) || []).map((s) => s.split("=")[1]).join("+");
  const times = [
    ["thumb", 0.016],
    ["open", 0.4],
    ...p.cuts.map((c, i) => [`${c.feed}${i}`, (c.fromMs + c.toMs) / 2000]),
    ...(p.inserts || []).map((s, i) => [`${s.type}${i}`, s.startMs / 1000 + 0.6]),
    ["end", dur - 0.3],
  ].map(([label, t]) => [label, Math.min(t, dur - 0.3)]); // a zero-length last cut can sit past the end
  const tiles = times.map(([label, t], i) => {
    const out = path.join(outDir, `${id}-${i}.png`);
    execFileSync(FF, ["-v", "error", "-y", "-ss", t.toFixed(3), "-i", mp4, "-frames:v", "1", "-vf",
      `scale=270:480,drawtext=text='${label} ${t.toFixed(1)}':x=4:y=456:fontsize=18:fontcolor=yellow:box=1:boxcolor=black`, out], { stdio: "pipe" });
    return out;
  });
  execFileSync(FF, ["-v", "error", "-y", ...tiles.flatMap((t) => ["-i", t]), "-filter_complex", `hstack=inputs=${tiles.length}`, path.join(outDir, `${id}.jpg`)], { stdio: "pipe" });
  tiles.forEach((t) => fs.unlinkSync(t));
  // motion: off-rhythm repeats per second in the speaker shots (full-screen
  // inserts and the title card left out). WP67: struck-as-choppy shorts ran
  // 12.9 to 19.7/s, kept ones 4.7 to 7.3, feeds conformed to 30 fps 5.7 to 7.3.
  const m = measure(mp4);
  const d = m.diffs;
  const rep = d.map((v, i) => v < 0.15 || v < 0.2 * Math.max(d[i - 1] ?? 0, d[i + 1] ?? 0));
  const full = (p.inserts || []).filter((s) => s.type === "takeover" || s.type === "graphic").map((s) => [s.startMs / 1000, (s.startMs + s.durationMs) / 1000]);
  const keep = d.map((_, f) => f >= 3 && !full.some(([a, b]) => f / 60 >= a && f / 60 < b));
  const holds = []; let h = 1;
  for (let f = 0; f < d.length; f++) { if (!keep[f]) { if (h > 1) holds.push(h); h = 1; continue; } if (rep[f]) h++; else { holds.push(h); h = 1; } }
  const hist = {}; holds.forEach((x) => (hist[x] = (hist[x] || 0) + 1));
  const dom = Number((Object.entries(hist).sort((a, b) => b[1] - a[1])[0] || ["1"])[0]);
  const secs = keep.filter(Boolean).length / 60;
  const offRhythm = holds.filter((x) => x !== dom && x <= 4).length / Math.max(secs, 1);
  const choppy = offRhythm > 9;
  const bad = streams !== "video+audio" || Math.abs(dur - p.durationSec) > 0.15 || choppy;
  console.log(`${bad ? "CHECK " : ""}${id}: ${dur.toFixed(2)}s (expected ${p.durationSec.toFixed(2)}) streams ${streams}, motion ${offRhythm.toFixed(1)} off-rhythm/s${choppy ? " CHOPPY (conform the feeds to 30 fps)" : ""} -> ${path.join(outDir, `${id}.jpg`)}`);
}
