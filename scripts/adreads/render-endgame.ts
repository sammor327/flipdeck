// Render the Endgame TCG ad read (src/remotion/adreads/EndgameAdRead.tsx).
//
//   npx tsx scripts/adreads/render-endgame.ts stills <outDir> <sec> [sec...]   # SOURCE seconds
//   npx tsx scripts/adreads/render-endgame.ts video <original.mkv> <out.mp4>
//
// `video` renders the composite silent from the video-only mezzanine in
// public/shorts-src/, then muxes the ORIGINAL take's audio packets back in
// (no re-encode), trimmed to the cut in endgame-timing.ts.
import { execFileSync } from "child_process";
import { mkdirSync, rmSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { ENDGAME_FPS, TRIM_IN_F, TRIM_OUT_F } from "../../src/remotion/adreads/endgame-timing";

const ID = "EndgameAdRead";
const RATE = 48000;
const AAC_FRAME = 1024;

/**
 * Bitstream filters that cut the take's AAC packets to [TRIM_IN_F, TRIM_OUT_F)
 * without decoding. The OBS .mkv stores AAC on a 1 ms clock with packet 0 as
 * the encoder's priming frame (true samples -1024..0), so packet n holds true
 * samples (n-1)*1024 .. n*1024. Keep one packet of pre-roll before the one
 * holding the in-point (AAC frames overlap, so the first decoded frame is
 * only right if its predecessor was decoded too), restamp every packet from
 * its sample count, and leave the start negative: the MP4 muxer turns that
 * into an edit list, so playback starts on the exact in-sample. The tail ends
 * on the packet holding the out-point, under one AAC frame past the picture.
 */
function audioCutFilters(): string {
  const inSample = (TRIM_IN_F / ENDGAME_FPS) * RATE;
  const outSample = (TRIM_OUT_F / ENDGAME_FPS) * RATE;
  const inPacket = Math.floor(inSample / AAC_FRAME) + 1;
  const firstKept = inPacket - 1;
  const lastKept = Math.floor((outSample - 1) / AAC_FRAME) + 1;
  const offset = (firstKept - 1) * AAC_FRAME - inSample;
  return [
    `noise=drop=lt(n\\,${firstKept})+gt(n\\,${lastKept})`,
    `setts=time_base=1/${RATE}`,
    // a second setts: one with both options evaluates ts in the OLD 1 ms base
    `setts=ts=N*${AAC_FRAME}${offset < 0 ? "" : "+"}${offset}`,
  ].join(",");
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts") });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const composition = await selectComposition({ serveUrl, id: ID, inputProps: {} });

  if (mode === "stills") {
    const [outDir, ...secs] = rest;
    mkdirSync(outDir, { recursive: true });
    for (const s of secs) {
      const frame = Math.min(composition.durationInFrames - 1, Math.max(0, Math.round(Number(s) * composition.fps) - TRIM_IN_F));
      const output = path.join(outDir, `t${String(s).replace(".", "_")}.png`);
      await renderStill({ composition, serveUrl, frame, output, timeoutInMilliseconds: 120000 });
      console.log("still", s, "->", output);
    }
    return;
  }

  if (mode === "video") {
    const [original, out] = rest;
    const silent = out.replace(/\.mp4$/i, ".silent.mp4");
    let lastPct = -1;
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      crf: 15,
      pixelFormat: "yuv420p",
      x264Preset: "slow",
      muted: true,
      concurrency: 6,
      offthreadVideoCacheSizeInBytes: 1024 * 1024 * 1024,
      timeoutInMilliseconds: 180000,
      outputLocation: silent,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 20) * 5;
        if (pct !== lastPct) {
          lastPct = pct;
          console.log(`render ${pct}%`);
        }
      },
    });
    execFileSync(
      ffmpegPath as unknown as string,
      [
        "-y", "-v", "error",
        "-i", silent,
        "-i", original,
        "-map", "0:v", "-map", "1:a",
        "-c", "copy",
        "-bsf:a", audioCutFilters(),
        "-avoid_negative_ts", "disabled",
        "-movflags", "+faststart",
        out,
      ],
      { stdio: "inherit" }
    );
    rmSync(silent, { force: true });
    console.log("wrote", out);
    return;
  }

  throw new Error("usage: render-endgame.ts stills <outDir> <sec...> | video <original.mkv> <out.mp4>");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
