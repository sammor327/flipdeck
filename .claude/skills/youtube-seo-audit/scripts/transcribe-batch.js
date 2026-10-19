// Batch-transcribe a folder of videos with whisper.cpp.
//
//   node transcribe-batch.js --src "<video dir>" --out "<transcript dir>"
//                            [--whisper <dir>] [--model small.en]
//                            [--pool 3] [--threads 10] [--keep-srt]
//
// Writes <out>/<video name>.txt (readable, [mm:ss] markers) and keeps the raw
// .srt next to the WAV workspace, because chapter work needs cue-level times
// that the bucketed .txt throws away. See references/transcription.md.
//
// Requires: ffmpeg-static (npm), and whisper.cpp main.exe + a ggml model in
// the --whisper directory. Nothing is downloaded here.
const { execFile, execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
const flag = (name) => process.argv.includes(`--${name}`);

const SRC = arg("src");
const OUT = arg("out");
if (!SRC || !OUT) {
  console.error("usage: transcribe-batch.js --src <dir> --out <dir> [--whisper <dir>] [--model small.en] [--pool 3] [--threads 10] [--keep-srt]");
  process.exit(1);
}
const WHISPER = path.resolve(arg("whisper", path.join(process.cwd(), ".whisper")));
const MODEL = path.join(WHISPER, `ggml-${arg("model", "small.en")}.bin`);
const POOL = Number(arg("pool", 3));
const THREADS = Number(arg("threads", 10));
const EXTS = /\.(mp4|mov|mkv|webm|m4v|mp3|wav|m4a)$/i;

let ffmpegPath;
try {
  ffmpegPath = require("ffmpeg-static");
} catch {
  console.error("ffmpeg-static not installed. Run: npm i ffmpeg-static");
  process.exit(1);
}
for (const [p, what] of [[path.join(WHISPER, "main.exe"), "whisper main.exe"], [MODEL, "model"]]) {
  if (!fs.existsSync(p)) {
    console.error(`missing ${what}: ${p}`);
    process.exit(1);
  }
}

// whisper.cpp splits its arguments on spaces, so every path handed to it must
// be space-free. Source videos usually live under names full of spaces, hence
// the index-keyed scratch dir inside the (space-free) whisper folder.
const WORK = path.join(WHISPER, "batch");
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
if (/\s/.test(WORK)) {
  console.error(`whisper workspace path contains a space and whisper.cpp will fail: ${WORK}`);
  process.exit(1);
}

const videos = fs
  .readdirSync(SRC)
  .filter((f) => EXTS.test(f))
  .sort()
  .map((file, i) => ({ file, i, wav: path.join(WORK, `v${i}.wav`), srt: path.join(WORK, `v${i}.srt`) }));

if (!videos.length) {
  console.error(`no media files in ${SRC}`);
  process.exit(1);
}

// One line per ~30s of speech: prose-readable, but still timestamped closely
// enough to locate a topic before you go to the SRT for the exact cue.
function srtToText(srtPath) {
  const out = [];
  let buf = "";
  let start = -1;
  for (const block of fs.readFileSync(srtPath, "utf8").split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) continue;
    const m = lines[1].match(/^(\d\d):(\d\d):(\d\d)/);
    if (!m) continue;
    const sec = +m[1] * 3600 + +m[2] * 60 + +m[3];
    if (start < 0) start = sec;
    buf += " " + lines.slice(2).join(" ").trim();
    if (sec - start >= 30) {
      out.push(`[${Math.floor(start / 60)}:${String(start % 60).padStart(2, "0")}] ${buf.trim()}`);
      buf = "";
      start = -1;
    }
  }
  if (buf.trim()) {
    const s = start < 0 ? 0 : start;
    out.push(`[${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}] ${buf.trim()}`);
  }
  return out.join("\n");
}

const run = (v) =>
  new Promise((resolve) => {
    execFile(
      path.join(WHISPER, "main.exe"),
      ["-m", MODEL, "-f", v.wav, "-t", String(THREADS), "-np", "-osrt", "-of", path.join(WORK, `v${v.i}`)],
      { maxBuffer: 1 << 28 },
      (err) => {
        if (err) {
          console.log(`FAIL ${v.file}: ${err.message.split("\n")[0]}`);
          return resolve();
        }
        fs.writeFileSync(path.join(OUT, v.file.replace(EXTS, ".txt")), srtToText(v.srt));
        fs.rmSync(v.wav, { force: true });
        if (!flag("keep-srt")) fs.rmSync(v.srt, { force: true });
        console.log(`DONE ${v.file}`);
        resolve();
      }
    );
  });

(async () => {
  console.log(`extracting ${videos.length} WAVs...`);
  for (const v of videos) {
    if (fs.existsSync(v.wav)) continue;
    execFileSync(ffmpegPath, ["-y", "-i", path.join(SRC, v.file), "-ac", "1", "-ar", "16000", v.wav], { stdio: "ignore" });
  }
  console.log(`transcribing (${POOL} concurrent x ${THREADS} threads)...`);
  let next = 0;
  await Promise.all(
    Array.from({ length: POOL }, async () => {
      while (next < videos.length) await run(videos[next++]);
    })
  );
  console.log(`\nindex (use with find-timestamps.js --srt ${WORK}/vN.srt):`);
  for (const v of videos) console.log(`  v${v.i}  ${v.file}`);
  console.log("ALL TRANSCRIPTS COMPLETE");
})();
