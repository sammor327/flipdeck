// Post-mix music + SFX into a rendered podcast short without re-rendering:
// video stream is copied, audio is remixed once (speech at full level, music
// bed low with a fade-out, a whoosh on every card-insert entrance, optional
// alarm under a graphic insert). Overwrites the export in place via a temp.
//
//   npx tsx scripts/shorts/mix-podcast-audio.ts <props.json> <export.mp4> \
//     <music.mp3> <whoosh.mp3> [alarm.mp3]
import { execFileSync, spawnSync } from "child_process";
import { readFileSync, renameSync, unlinkSync } from "fs";
import ffmpegPath from "ffmpeg-static";
import type { PodcastShortProps } from "../../src/remotion/shorts/podcast-props";

/**
 * How far the music bed sits under the speech, in LU (EBU R128).
 *
 * This used to be a fixed gain of 0.12, which is not a level at all — it's a
 * multiplier, so where the bed actually landed depended entirely on how hot
 * that particular track was mastered. Measured on ep57: speech -20.3 LUFS vs
 * a 0.12 bed at -27.3 LUFS — only a 7 LU gap, audibly competing with the
 * voices in every pause, and a different track would have landed somewhere
 * else again. Matching loudness instead keeps every bed in the same place
 * relative to the speech no matter what it is.
 */
const MUSIC_GAP_LU = 19;
/** Fallback if loudness analysis can't parse (keeps the old behaviour). */
const MUSIC_VOL_FALLBACK = 0.12;
const WHOOSH_VOL = 0.45;
const ALARM_VOL = 0.32;

/** Integrated loudness (LUFS) of an input's audio, via loudnorm's analysis pass.
 * loudnorm prints its summary to stderr, so this needs spawnSync (execFileSync
 * would hand back only stdout, which is empty). */
function integratedLufs(file: string, extraArgs: string[] = []): number | null {
  const res = spawnSync(
    ffmpegPath as unknown as string,
    ["-v", "info", ...extraArgs, "-i", file, "-vn", "-af", "loudnorm=print_format=summary", "-f", "null", "-"],
    { encoding: "utf8", maxBuffer: 1 << 24 }
  );
  const out = `${res.stderr ?? ""}${res.stdout ?? ""}`;
  const m = /Input Integrated:\s*(-?\d+(?:\.\d+)?)\s*LUFS/.exec(out);
  return m ? Number(m[1]) : null;
}

const [propsPath, exportPath, musicPath, whooshPath, alarmPath] = process.argv.slice(2);
if (!propsPath || !exportPath || !musicPath || !whooshPath)
  throw new Error("usage: mix-podcast-audio.ts <props.json> <export.mp4> <music.mp3> <whoosh.mp3> [alarm.mp3]");

const props: PodcastShortProps = JSON.parse(readFileSync(propsPath, "utf8"));
const dur = props.durationSec;
const inserts = props.inserts ?? [];
// a talking-head bubble sits over speech, so it gets no whoosh
const whooshTimes = inserts.filter((i) => i.type !== "bubble").map((i) => Math.max(0, Math.round(i.startMs)));
const alarmInsert = alarmPath
  ? inserts.find((i) => i.type === "graphic" && /am/i.test(i.text ?? ""))
  : undefined;

// Level the bed against THIS short's speech rather than trusting a fixed gain,
// so swapping in a differently-mastered track doesn't change how loud the bed
// sits. Analysis is on the export as it is now — music is post-mixed, so its
// audio is still speech-only at this point.
const speechLufs = integratedLufs(exportPath);
const musicLufs = integratedLufs(musicPath, ["-t", dur.toFixed(3)]);
let musicVol = MUSIC_VOL_FALLBACK;
if (speechLufs !== null && musicLufs !== null) {
  const gainDb = speechLufs - MUSIC_GAP_LU - musicLufs;
  musicVol = Math.min(0.6, Math.max(0.01, 10 ** (gainDb / 20)));
  console.log(
    `  speech ${speechLufs.toFixed(1)} LUFS, music ${musicLufs.toFixed(1)} LUFS ` +
      `-> bed ${gainDb >= 0 ? "+" : ""}${gainDb.toFixed(1)} dB (vol ${musicVol.toFixed(3)}), ` +
      `target gap ${MUSIC_GAP_LU} LU`
  );
} else {
  console.warn(`  loudness analysis failed — falling back to fixed vol ${musicVol}`);
}

const inputs = ["-i", exportPath, "-i", musicPath, "-i", whooshPath];
if (alarmInsert) inputs.push("-i", alarmPath);

const parts: string[] = [];
const mixIn: string[] = ["[0:a]"];
// music bed: trimmed to the short, low, fades out over the last 1.2s
parts.push(
  `[1:a]atrim=0:${dur.toFixed(3)},asetpts=PTS-STARTPTS,` +
    `volume=${musicVol.toFixed(4)},afade=t=out:st=${Math.max(0, dur - 1.2).toFixed(3)}:d=1.2[m]`
);
mixIn.push("[m]");
// one whoosh per insert entrance
if (whooshTimes.length) {
  parts.push(`[2:a]asplit=${whooshTimes.length}${whooshTimes.map((_, k) => `[s${k}]`).join("")}`);
  whooshTimes.forEach((t, k) => {
    parts.push(`[s${k}]adelay=${t}|${t},volume=${WHOOSH_VOL}[w${k}]`);
    mixIn.push(`[w${k}]`);
  });
}
if (alarmInsert) {
  const t = Math.round(alarmInsert.startMs);
  const end = ((alarmInsert.startMs + alarmInsert.durationMs) / 1000).toFixed(3);
  parts.push(`[3:a]atrim=0:2.6,asetpts=PTS-STARTPTS,adelay=${t}|${t},volume=${ALARM_VOL},afade=t=out:st=${end}:d=0.3[al]`);
  mixIn.push("[al]");
}
parts.push(`${mixIn.join("")}amix=inputs=${mixIn.length}:duration=first:normalize=0[out]`);

const tmp = exportPath.replace(/\.mp4$/, ".mixtmp.mp4");
execFileSync(
  ffmpegPath as unknown as string,
  [
    "-y",
    ...inputs,
    "-filter_complex", parts.join(";"),
    "-map", "0:v",
    "-map", "[out]",
    // the music mp3s carry QT chapter/data tracks — keep them out of the mux
    // (a stray 2:29 data stream once made a 44s short report a 149s duration)
    "-dn",
    "-map_metadata", "-1",
    "-map_chapters", "-1",
    "-c:v", "copy",
    "-c:a", "aac",
    "-b:a", "192k",
    tmp,
  ],
  { stdio: "pipe" }
);
unlinkSync(exportPath);
renameSync(tmp, exportPath);
console.log(
  `mixed ${exportPath}: music + ${whooshTimes.length} whoosh(es)${alarmInsert ? " + alarm" : ""}`
);
