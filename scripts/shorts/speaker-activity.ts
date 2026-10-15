// Per-feed speech-activity envelopes for multi-cam podcast shorts.
//
// The WP isolated recordings are one video per speaker with that speaker's mic
// only, plus a "program" feed carrying the full mix. This script:
//   1. decodes each feed's audio to mono PCM and computes an RMS envelope
//      (WINDOW_MS resolution)
//   2. aligns every speaker feed to the program feed by cross-correlating
//      speech-activity (coarse 1s pass, then a fine pass at envelope
//      resolution) — feeds that joined late (pastry) get a positive offset,
//      meaning programTime = feedTime + offset
//   3. writes <outDir>/speaker-activity.json with envelopes + offsets
//
//   npx tsx scripts/shorts/speaker-activity.ts <outDir> <programMp4> <name=speakerMp4>...
import { spawn } from "child_process";
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";

const WINDOW_MS = 40;
const SAMPLE_RATE = 4000;
const SAMPLES_PER_WINDOW = (SAMPLE_RATE * WINDOW_MS) / 1000;

async function rmsEnvelope(file: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath as unknown as string, [
      "-v", "error",
      "-i", file,
      "-map", "a:0",
      "-ac", "1",
      "-ar", String(SAMPLE_RATE),
      "-f", "s16le",
      "pipe:1",
    ]);
    const windows: number[] = [];
    let acc = 0;
    let n = 0;
    let carry: Buffer | null = null;
    proc.stdout.on("data", (chunk: Buffer) => {
      const buf = carry ? Buffer.concat([carry, chunk]) : chunk;
      const usable = buf.length - (buf.length % 2);
      for (let i = 0; i < usable; i += 2) {
        const s = buf.readInt16LE(i) / 32768;
        acc += s * s;
        if (++n === SAMPLES_PER_WINDOW) {
          windows.push(Math.sqrt(acc / n));
          acc = 0;
          n = 0;
        }
      }
      carry = usable < buf.length ? buf.subarray(usable) : null;
    });
    let err = "";
    proc.stderr.on("data", (d) => (err += d));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg ${file}: ${err}`));
      if (n > 0) windows.push(Math.sqrt(acc / n));
      resolve(Float32Array.from(windows));
    });
  });
}

/**
 * Peak level per 1s, kept CONTINUOUS rather than thresholded to 0/1.
 *
 * A binary activity signal is degenerate against a program feed that is a full
 * mix: the mix is speech-active in ~every window, so its binary track is all
 * 1s, has ~no variance, and the normalized correlation collapses into noise.
 * On ep57 that let the coarse pass "win" at r=0.05 on random lags and report
 * blevins +150s / pastry +267s — impossible, since both speak in the cold open.
 * Correlating raw levels keeps the within-speech dynamics that actually align.
 */
function coarseLevels(env: Float32Array): Float32Array {
  const per = 1000 / WINDOW_MS;
  const out = new Float32Array(Math.ceil(env.length / per));
  for (let i = 0; i < out.length; i++) {
    let m = 0;
    for (let k = i * per; k < Math.min(env.length, (i + 1) * per); k++) m = Math.max(m, env[k]);
    out[i] = m;
  }
  return out;
}

// Normalized correlation (mean-removed, per-lag norms) — an unnormalized dot
// product favors lags with more loud-section overlap and can drift to the
// search edge, which mis-aligned blevins by -12s on the first ep56 run.
function bestLag(
  a: Float32Array,
  b: Float32Array,
  lo: number,
  hi: number,
  step = 1
): { lag: number; r: number } {
  const mean = (x: Float32Array) => x.reduce((s, v) => s + v, 0) / x.length;
  const ma = mean(a);
  const mb = mean(b);
  let best = lo;
  let bestScore = -Infinity;
  for (let lag = lo; lag <= hi; lag += step) {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + lag;
      if (j < 0 || j >= b.length) continue;
      const av = a[i] - ma;
      const bv = b[j] - mb;
      dot += av * bv;
      na += av * av;
      nb += bv * bv;
    }
    const score = na && nb ? dot / Math.sqrt(na * nb) : -Infinity;
    if (score > bestScore) {
      bestScore = score;
      best = lag;
    }
  }
  return { lag: best, r: bestScore };
}

async function main() {
  const [outDir, programFile, ...speakerArgs] = process.argv.slice(2);
  if (!outDir || !programFile || !speakerArgs.length)
    throw new Error("usage: speaker-activity.ts <outDir> <programMp4> <name=mp4>...");
  mkdirSync(outDir, { recursive: true });

  console.log("program envelope...");
  const program = await rmsEnvelope(programFile);
  const programCoarse = coarseLevels(program);

  const feeds: Record<string, { offsetSec: number; envelope: number[] }> = {};
  for (const arg of speakerArgs) {
    const eq = arg.indexOf("=");
    const name = arg.slice(0, eq);
    const file = arg.slice(eq + 1);
    console.log(`${name} envelope...`);
    const env = await rmsEnvelope(file);
    // coarse: speaker levels vs program levels, +-300s
    const coarse = bestLag(coarseLevels(env), programCoarse, -300, 300);
    // The coarse pass is only a hint: at 1s resolution a full-mix program feed
    // barely discriminates, so a distant peak can win on noise (ep57 put
    // blevins at -116s with r=0.05). Resolve BOTH the coarse peak and lag 0 at
    // envelope resolution and keep whichever actually correlates — 40ms detail
    // separates them cleanly (blevins: r=0.20 at +0.2s vs 0.05 at -116s).
    // Same-session platform recordings align within ~±0.5s, so lag 0 is the
    // prior the distant candidate has to beat.
    const fineRange = 2000 / WINDOW_MS;
    const fineAt = (sec: number) => {
      const c = (sec * 1000) / WINDOW_MS;
      return bestLag(env, program, c - fineRange, c + fineRange);
    };
    const fineCoarse = fineAt(coarse.lag);
    const fine = Math.abs(coarse.lag) > 5 ? (() => {
      const fineZero = fineAt(0);
      if (fineZero.r >= fineCoarse.r) {
        console.log(
          `${name}: rejecting coarse ${coarse.lag}s (fine r=${fineCoarse.r.toFixed(4)}) — ` +
            `lag 0 correlates better (fine r=${fineZero.r.toFixed(4)})`
        );
        return fineZero;
      }
      return fineCoarse;
    })() : fineCoarse;
    const offsetSec = (fine.lag * WINDOW_MS) / 1000;
    console.log(
      `${name}: offset ${offsetSec.toFixed(2)}s (coarse ${coarse.lag}s, r=${fine.r.toFixed(4)})` +
        (Math.abs(offsetSec) > 5 ? "  <-- LARGE, verify before trusting" : "")
    );
    feeds[name] = { offsetSec, envelope: Array.from(env, (v) => Math.round(v * 10000) / 10000) };
  }

  const out = {
    windowMs: WINDOW_MS,
    program: { envelope: Array.from(program, (v) => Math.round(v * 10000) / 10000) },
    feeds,
  };
  const outPath = path.join(outDir, "speaker-activity.json");
  writeFileSync(outPath, JSON.stringify(out));
  console.log(`wrote ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
