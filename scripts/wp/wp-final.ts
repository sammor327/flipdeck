// Winning Point long-form from the joined vMix program (Output 1 COMBINED):
//
//   trim   the program cut right after the countdown's "1" through the end of
//          Blevins's sign-off, audio untouched (the editor's revision source).
//   final  the episode assembled the way the editor builds it in Premiere,
//          measured on EP67 (WPEP67_1.prproj + FINALS/ep67.mp4, 2026-10-15):
//          the recorded tease (TWP EP NN Intro.mkv, optional) under the small
//          logo bug and frame; Transition.mov + the "Falling" bed, whose 2.00 s
//          hit lands on the tease's last word ("...The Winning Point"); the logo
//          card; a second stinger into the program, which is gained to
//          -17.8 LUFS; at the sign-off the bed returns on "for the whole
//          Turn'em Sideways crew", a stinger follows the last word, then the
//          members credits card for 14.6 s.
//
//   npx tsx scripts/wp/wp-final.ts plan <program.mp4> <program.captions.json> <plan.json> [tease.mkv] [--cut-in SEC] [--bed-out SEC]
//   npx tsx scripts/wp/wp-final.ts trim <plan.json> <out.mp4>
//   npx tsx scripts/wp/wp-final.ts final <plan.json> <out.mp4> [--from SEC] [--to SEC]
//
// `plan` prints every detected time with the words around it: check them
// before rendering. --from/--to render a window of the final (seconds on the
// final's clock) for quick intro/outro checks.
import { spawnSync } from "child_process";
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";

const FF = ffmpegPath as unknown as string;
const ASSETS = path.join(__dirname, "assets");
const MUSIC = path.join(ASSETS, "ES_Falling (Instrumental Version) - SRA_001.mp3");

// --- the editor's build, measured on EP67 ---------------------------------
const TEASE_LEAD = 0.33; // silence kept before the tease's first word
const HIT_IN_TRACK = 2.0; // the bed's big hit, seconds into the track
const HIT_BEFORE_TEASE_END = 0.26; // the hit lands this long before the tease's speech ends
const CARD_IN = 0.32; // logo card appears, after the first stinger starts
const STINGER2_AT = 2.8; // second stinger, after the first
const PROGRAM_IN = 3.37; // program starts, after the first stinger
const CARD_OUT_AFTER_PROGRAM = 0.12;
const BUG_LOGO_OUT = 0.32; // bug logo leaves, after the first stinger starts
const BUG_FRAME_OUT = 0.82;
const INTRO_BED_LEN = 12.43;
// Bed volume keyframes from the project's Level params: [seconds into the
// clip, dB relative to the track as mastered], interpolated in amplitude.
const INTRO_BED_KF: [number, number][] = [[0, -2.4], [0.67, -6.1], [7.58, -4.5], [10.67, -45.5]];
const OUTRO_BED_KF: [number, number][] = [[0, -21.2], [2.06, -15.3], [3.54, -5.2]];
const OUTRO_BED_TAIL = 0.5; // short fade at the very end so the bed doesn't click off
const CUT_LEAD = 0.35; // cut in this long before the first word after "1"
const STINGER_AFTER_SPEECH = 0.2;
const CREDITS_AFTER_STINGER = 0.49;
const PROGRAM_OUT_AFTER_STINGER = 1.86;
const CREDITS_LEN = 14.61;
const CREDITS_TEXT_IN = 0.8; // the names wipe in this long after the card (bare BG + frame first)
const PROGRAM_TARGET_LUFS = -17.8;
const TEASE_TARGET_LUFS = -19.4;
// Motion params from the project: scale, and the layer's top-left in the 1920x1080 frame
const TEASE_MOTION = { scale: 1.29, cx: 845, cy: 540 }; // punch-in on the tease, shifted left
const BUG = { scale: 0.65, x: 151, y: 136 };
const CARD_LOGO = { scale: 2.0, x: 646, y: 409 };
const FPS = 60;

/** ffmpeg volume expression for amplitude-interpolated dB keyframes, where
 * the stream's t=0 sits `offset` seconds into the clip. Holds the last value. */
function kfVolume(kf: [number, number][], offset: number) {
  const g = kf.map(([t, db]) => [t, Math.pow(10, db / 20)] as const);
  const T = `(t+${offset.toFixed(3)})`;
  let expr = g[g.length - 1][1].toFixed(5);
  for (let i = g.length - 2; i >= 0; i--) {
    const [t0, a0] = g[i], [t1, a1] = g[i + 1];
    expr = `if(lt(${T},${t1}),${a0.toFixed(5)}+(${(a1 - a0).toFixed(5)})*(${T}-${t0})/${(t1 - t0).toFixed(3)},${expr})`;
  }
  return `volume='${expr}':eval=frame`;
}

type Plan = {
  program: string;
  tease: string | null;
  cutIn: number; // raw
  programEndRaw: number;
  bedOutRaw: number; // raw time the outro bed comes in
  speechEndRaw: number;
  teaseIn: number;
  teaseSpeechEnd: number; // in the tease file
  programGainDb: number; // the body, from openingSplitRaw on
  openingSplitRaw: number; // the cold intro (cutIn to here) is loudness-matched on its own
  openingGainDb: number;
  teaseGainDb: number;
  // final clock
  T: number; // first stinger + intro bed
  P0: number; // program start
  stingerOut: number;
  credits: number;
  end: number;
  bedOut: number;
  /** final = raw + rawToFinal, for chapters */
  rawToFinal: number;
  notes: string[];
};

const run = (args: string[], label: string) => {
  const r = spawnSync(FF, args, { encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) throw new Error(`${label} failed:\n${(r.stderr || "").slice(-3000)}`);
  return `${r.stderr ?? ""}${r.stdout ?? ""}`;
};

/** 50 ms energy envelope (dB) of a file's audio between start and start+dur. */
function envelope(file: string, start: number, dur: number): number[] {
  const r = spawnSync(FF, ["-v", "error", "-ss", String(Math.max(0, start)), "-t", String(dur), "-i", file, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 1 << 28 });
  const b: Buffer = r.stdout;
  const a = new Int16Array(b.buffer, b.byteOffset, b.length >> 1);
  const hop = 400, out: number[] = [];
  for (let i = 0; i + hop <= a.length; i += hop) { let e = 0; for (let j = i; j < i + hop; j++) e += a[j] * a[j]; out.push(10 * Math.log10(e / hop + 1)); }
  return out;
}
const threshold = (env: number[]) => { const s = [...env].sort((x, y) => x - y); return (s[Math.floor(s.length * 0.1)] + s[Math.floor(s.length * 0.9)]) / 2; };
/** Silent runs (>= minSec) as [startSec, endSec] relative to the envelope start. */
function silences(env: number[], minSec: number) {
  const th = threshold(env), out: [number, number][] = [];
  let s = -1;
  env.forEach((v, i) => { if (v < th) { if (s < 0) s = i; } else { if (s >= 0 && (i - s) * 0.05 >= minSec) out.push([s * 0.05, i * 0.05]); s = -1; } });
  if (s >= 0 && (env.length - s) * 0.05 >= minSec) out.push([s * 0.05, env.length * 0.05]);
  return out;
}
function lufs(file: string, ss?: number, to?: number): number {
  const seek = ss != null ? ["-ss", String(ss)] : [], until = to != null ? ["-to", String(to)] : [];
  const out = run(["-hide_banner", "-nostats", ...seek, ...until, "-i", file, "-vn", "-af", "ebur128", "-f", "null", "-"], "loudness");
  const m = /Integrated loudness:\s*\n\s*I:\s*(-?\d+(?:\.\d+)?) LUFS/.exec(out);
  if (!m) throw new Error(`no loudness for ${file}`);
  return Number(m[1]);
}

type Word = { s: number; e: number; t: string };
function words(captionsPath: string): Word[] {
  const caps = JSON.parse(readFileSync(captionsPath, "utf8")).captions as { text: string; startMs: number; endMs: number }[];
  const w: Word[] = [];
  for (const c of caps) {
    if (w.length && !c.text.startsWith(" ")) { w[w.length - 1].t += c.text; w[w.length - 1].e = c.endMs / 1000; }
    else w.push({ s: c.startMs / 1000, e: c.endMs / 1000, t: c.text.trim() });
  }
  return w;
}
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
const ctx = (w: Word[], i: number) => w.slice(Math.max(0, i - 4), i + 5).map((x) => x.t).join(" ");

/** `force` overrides detection for shows without the usual shape (EP67 bonus,
 * 2026-10-15: no countdown, Cas signed off instead of Blevins). */
function plan(program: string, captions: string, out: string, tease?: string, force: { cutIn?: number; bedOut?: number } = {}) {
  const w = words(captions), notes: string[] = [];
  let cutIn: number;
  if (force.cutIn != null) {
    cutIn = force.cutIn;
    notes.push(`cut-in set by hand at raw ${cutIn.toFixed(2)}`);
    console.log(`cut-in   raw ${cutIn.toFixed(2)}  (by hand)  "${ctx(w, Math.max(0, w.findIndex((x) => x.s >= cutIn - 0.3)))}"`);
  } else {
    // countdown: the first "1" with a "2" and "3" just before it, in the first 15 min
    const isNum = (t: string, n: string[]) => n.includes(norm(t));
    const i1 = w.findIndex((x, i) => x.s < 900 && isNum(x.t, ["1", "one"]) && w.slice(Math.max(0, i - 4), i).some((y) => isNum(y.t, ["2", "two"])) && w.slice(Math.max(0, i - 6), i).some((y) => isNum(y.t, ["3", "three"])));
    if (i1 < 0) throw new Error('no "3 2 1" countdown in the first 15 minutes of the transcript: pass --cut-in <raw sec>');
    const next = w[i1 + 1];
    const winStart = w[i1].s - 0.5;
    const sil = silences(envelope(program, winStart, next.s + 1.5 - winStart), 0.3).map(([a, b]) => [a + winStart, b + winStart]).filter(([, b]) => b <= next.s + 1.0);
    if (sil.length) { const [a, b] = sil[sil.length - 1]; cutIn = Math.max(a + 0.1, b - CUT_LEAD); }
    else { cutIn = next.s - 0.1; notes.push(`no silence after the countdown's "1": cut-in falls back to ${cutIn.toFixed(2)}, check it`); }
    console.log(`cut-in   raw ${cutIn.toFixed(2)}  "${ctx(w, i1)}"`);
  }

  // sign-off: the bed returns on "turn" in "for the whole Turn'em Sideways crew"
  let j = -1;
  if (force.bedOut == null)
    for (let i = w.length - 2; i > 0 && j < 0; i--) if (norm(w[i].t) === "whole" && /^(turn|term)/.test(norm(w[i + 1].t))) j = i + 1;
  let bedOutRaw: number;
  if (force.bedOut != null) {
    bedOutRaw = force.bedOut;
    j = Math.max(0, w.findIndex((x) => x.s >= bedOutRaw - 0.3));
    notes.push(`outro bed set by hand at raw ${bedOutRaw.toFixed(2)}`);
  } else if (j >= 0) bedOutRaw = w[j].s;
  else {
    const k = w.map((x) => norm(x.t)).lastIndexOf("blevins");
    if (k < 0) throw new Error('no "for the whole Turn\'em Sideways crew" or "I\'ve been Blevins" in the transcript: set bedOutRaw by hand');
    bedOutRaw = w[Math.max(0, k - 2)].s - 1.5; j = k;
    notes.push(`no "the whole Turn'em Sideways" line: outro bed placed 1.5 s before "${ctx(w, k)}", check it`);
  }
  const tail = envelope(program, bedOutRaw, 30);
  const after = silences(tail, 1.5).find(([a]) => a > 1.0);
  const speechEndRaw = bedOutRaw + (after ? after[0] : 12);
  if (!after) notes.push("no 1.5 s silence after the sign-off: speech end guessed at bed + 12 s, check it");
  console.log(`bed out  raw ${bedOutRaw.toFixed(2)}  "${ctx(w, j)}"`);
  console.log(`speech   ends raw ${speechEndRaw.toFixed(2)}`);
  const stingerRaw = speechEndRaw + STINGER_AFTER_SPEECH;
  const programEndRaw = stingerRaw + PROGRAM_OUT_AFTER_STINGER;

  // tease: its speech end sets the first stinger so the bed's hit lands on "Point"
  let T = 0, teaseIn = 0, teaseSpeechEnd = 0, teaseGainDb = 0;
  if (tease) {
    const env = envelope(tease, 0, 120), th = threshold(env);
    const on = env.findIndex((v) => v >= th) * 0.05;
    let last = env.length - 1; while (last > 0 && env[last] < th) last--;
    teaseSpeechEnd = (last + 1) * 0.05;
    teaseIn = Math.max(0, on - TEASE_LEAD);
    T = teaseSpeechEnd - teaseIn - (HIT_IN_TRACK + HIT_BEFORE_TEASE_END);
    if (T < 0.5) notes.push(`tease is short (${(teaseSpeechEnd - teaseIn).toFixed(2)} s): the first stinger lands at ${T.toFixed(2)}`);
    T = Math.max(0, T);
    teaseGainDb = TEASE_TARGET_LUFS - lufs(tease, teaseIn);
    console.log(`tease    in ${teaseIn.toFixed(2)}, speech ends ${teaseSpeechEnd.toFixed(2)} -> stinger at ${T.toFixed(2)}`);
  } else notes.push("no tease file: the bed and logo card open the episode (the EP66 shape)");

  const P0 = T + PROGRAM_IN;
  const rawToFinal = P0 - cutIn;
  const stingerOut = stingerRaw + rawToFinal;
  const credits = stingerOut + CREDITS_AFTER_STINGER;
  // The cold intro is often recorded quieter than the show and sits under the
  // bed, so the editor gains it separately (EP67: +12 dB for the first 11 s,
  // +5 dB plus Essential Sound after; both land near -18 LUFS). Split at the
  // first pause 10 to 14 s in and loudness-match each side.
  const openWin = 4, openStart = cutIn + 10;
  const pause = silences(envelope(program, openStart, openWin), 0.2)[0];
  const openingSplitRaw = pause ? openStart + (pause[0] + pause[1]) / 2 : cutIn + 11.09;
  if (!pause) notes.push("no pause 10 to 14 s into the program: cold-intro gain split falls back to +11.09 s");
  const openLufs = lufs(program, cutIn, openingSplitRaw);
  const progLufs = lufs(program, openingSplitRaw, programEndRaw);
  const p: Plan = {
    program: path.resolve(program), tease: tease ? path.resolve(tease) : null,
    cutIn: r2(cutIn), programEndRaw: r2(programEndRaw), bedOutRaw: r2(bedOutRaw), speechEndRaw: r2(speechEndRaw),
    teaseIn: r2(teaseIn), teaseSpeechEnd: r2(teaseSpeechEnd),
    programGainDb: r2(PROGRAM_TARGET_LUFS - progLufs), teaseGainDb: r2(teaseGainDb),
    openingSplitRaw: r2(openingSplitRaw), openingGainDb: r2(Math.min(15, PROGRAM_TARGET_LUFS - openLufs)),
    T: r2(T), P0: r2(P0), stingerOut: r2(stingerOut), credits: r2(credits), end: r2(credits + CREDITS_LEN),
    bedOut: r2(bedOutRaw + rawToFinal), rawToFinal: r3(rawToFinal), notes,
  };
  writeFileSync(out, JSON.stringify(p, null, 2));
  console.log(`program  cold intro to raw ${p.openingSplitRaw} at ${openLufs.toFixed(1)} LUFS -> ${p.openingGainDb} dB; body ${progLufs.toFixed(1)} LUFS -> ${p.programGainDb} dB`);
  console.log(`final    ${fmt(p.end)} long; final = raw ${p.rawToFinal >= 0 ? "+" : "-"} ${Math.abs(p.rawToFinal).toFixed(3)} s`);
  notes.forEach((n) => console.log(`NOTE     ${n}`));
}
const r2 = (n: number) => Math.round(n * 100) / 100, r3 = (n: number) => Math.round(n * 1000) / 1000;
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;

// Renders pass -nostats -loglevel error: ffmpeg's progress stream through
// spawnSync's stderr pipe slowed a full-length NVENC encode from 4.5x to 1.6x
// real time (EP67).
const ENCODE = ["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(FPS)];

function trim(p: Plan, out: string) {
  run(["-y", "-hide_banner", "-nostats", "-loglevel", "error", "-ss", String(p.cutIn), "-to", String(p.programEndRaw), "-i", p.program,
    ...ENCODE, "-cq", "17", "-b:v", "30M", "-maxrate", "45M", "-bufsize", "60M", "-c:a", "copy", "-movflags", "+faststart", out], "trim");
}

/** The editor's punch-in on the tease: scale it up and crop the frame back out
 * so the scaled layer's centre sits at (cx, cy). */
function teaseVf() {
  const w = Math.round(1920 * TEASE_MOTION.scale), h = Math.round(1080 * TEASE_MOTION.scale);
  const x = Math.round(w / 2 - TEASE_MOTION.cx), y = Math.round(h / 2 - TEASE_MOTION.cy);
  return `fps=${FPS},scale=${w}:${h},setsar=1,crop=1920:1080:${x}:${y}`;
}

type Layer = { input: string[]; s: number; e: number; srcIn: number; x?: number; y?: number; vf?: string };
function final(p: Plan, out: string, from = 0, to = p.end) {
  to = Math.min(to, p.end);
  const PE = p.P0 + (p.programEndRaw - p.cutIn);
  const img = (f: string) => ["-loop", "1", "-framerate", String(FPS), "-i", path.join(ASSETS, f)];
  const stinger = ["-i", path.join(ASSETS, "Transition.mov")];
  const T = p.T;
  // bottom to top
  const layers: Layer[] = [
    ...(p.tease ? [{ input: ["-i", p.tease], s: 0, e: p.P0, srcIn: p.teaseIn, vf: teaseVf() }] : []),
    { input: ["-i", p.program], s: p.P0, e: PE, srcIn: p.cutIn, vf: `fps=${FPS}` },
    ...(p.tease ? [
      { input: img("Logo.png"), s: 0, e: T + BUG_LOGO_OUT, srcIn: 0, x: BUG.x, y: BUG.y, vf: `scale=iw*${BUG.scale}:-1` },
      { input: img("Frame.png"), s: 0, e: T + BUG_FRAME_OUT, srcIn: 0 },
    ] : []),
    { input: img("BG.png"), s: T + CARD_IN, e: p.P0 + CARD_OUT_AFTER_PROGRAM, srcIn: 0 },
    { input: img("Frame.png"), s: T + CARD_IN, e: p.P0 + CARD_OUT_AFTER_PROGRAM, srcIn: 0 },
    { input: img("Logo.png"), s: T + CARD_IN, e: p.P0 + CARD_OUT_AFTER_PROGRAM, srcIn: 0, x: CARD_LOGO.x, y: CARD_LOGO.y, vf: `scale=iw*${CARD_LOGO.scale}:-1` },
    { input: img("BG.png"), s: p.credits, e: p.end, srcIn: 0 },
    { input: img("Frame.png"), s: p.credits, e: p.end, srcIn: 0 },
    { input: img("credits.png"), s: p.credits + CREDITS_TEXT_IN, e: p.end, srcIn: 0, vf: "format=rgba,fade=t=in:st=0:d=0.3:alpha=1" },
    { input: stinger, s: T, e: T + 1, srcIn: 0 },
    { input: stinger, s: T + STINGER2_AT, e: T + STINGER2_AT + 1, srcIn: 0 },
    { input: stinger, s: p.stingerOut, e: p.stingerOut + 1, srcIn: 0 },
  ].filter((l) => l.e > from && l.s < to);

  type Aud = { input: string[]; s: number; e: number; srcIn: number; db?: number; kf?: [number, number][]; fadeOutAt?: number; fadeLen?: number };
  const auds: Aud[] = [
    ...(p.tease ? [{ input: ["-i", p.tease], s: 0, e: p.P0, srcIn: p.teaseIn, db: p.teaseGainDb }] : []),
    { input: ["-i", p.program], s: p.P0, e: PE, srcIn: p.cutIn, kf: [[0, p.openingGainDb], [p.openingSplitRaw - p.cutIn - 0.04, p.openingGainDb], [p.openingSplitRaw - p.cutIn + 0.04, p.programGainDb]] as [number, number][] },
    { input: ["-i", MUSIC], s: T, e: T + INTRO_BED_LEN, srcIn: 0, kf: INTRO_BED_KF },
    { input: ["-i", MUSIC], s: p.bedOut, e: p.end, srcIn: 0, kf: OUTRO_BED_KF, fadeOutAt: p.end - OUTRO_BED_TAIL, fadeLen: OUTRO_BED_TAIL },
  ].filter((a) => a.e > from && a.s < to);

  const args: string[] = ["-y", "-hide_banner", "-nostats", "-loglevel", "error"];
  const fc: string[] = [`color=c=black:s=1920x1080:r=${FPS}:d=${(to - from).toFixed(3)},format=yuv420p[c0]`];
  let n = 0;
  const addInput = (input: string[], seek: number, dur: number) => {
    const i = input.indexOf("-i");
    args.push(...input.slice(0, i));
    if (seek > 0) args.push("-ss", seek.toFixed(3));
    args.push("-t", (dur + 0.5).toFixed(3), ...input.slice(i));
    return n++;
  };
  layers.forEach((l, k) => {
    const cut = Math.max(0, from - l.s), dur = Math.min(l.e, to) - Math.max(l.s, from), at = Math.max(0, l.s - from);
    const idx = addInput(l.input, l.srcIn + cut, dur);
    fc.push(`[${idx}:v]${l.vf ? l.vf + "," : ""}trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS+${at.toFixed(3)}/TB[l${k}]`);
    fc.push(`[c${k}][l${k}]overlay=${l.x ?? 0}:${l.y ?? 0}:eof_action=pass[c${k + 1}]`);
  });
  const vout = `c${layers.length}`;
  const mixIn: string[] = [];
  auds.forEach((a, k) => {
    const cut = Math.max(0, from - a.s), dur = Math.min(a.e, to) - Math.max(a.s, from), at = Math.max(0, a.s - from);
    const idx = addInput(a.input, a.srcIn + cut, dur);
    let f = `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=${dur.toFixed(3)},asetpts=PTS-STARTPTS,${a.kf ? kfVolume(a.kf, cut) : `volume=${a.db}dB`}`;
    if (a.fadeOutAt != null) { const st = a.fadeOutAt - Math.max(a.s, from); if (st + (a.fadeLen ?? 0) > 0) f += `,afade=t=out:st=${Math.max(0, st).toFixed(3)}:d=${a.fadeLen}`; }
    f += `,adelay=${Math.round(at * 1000)}:all=1[a${k}]`;
    fc.push(f); mixIn.push(`[a${k}]`);
  });
  fc.push(`${mixIn.join("")}amix=inputs=${mixIn.length}:normalize=0:duration=longest,alimiter=limit=0.891:level=false,apad,atrim=duration=${(to - from).toFixed(3)}[aout]`);
  args.push("-filter_complex", fc.join(";"), "-map", `[${vout}]`, "-map", "[aout]",
    ...ENCODE, "-cq", "20", "-b:v", "16M", "-maxrate", "25M", "-bufsize", "32M",
    "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-t", (to - from).toFixed(3), "-movflags", "+faststart", out);
  run(args, "final");
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "plan") {
  const flag = (k: string) => { const i = rest.indexOf(k); return i >= 0 ? Number(rest[i + 1]) : undefined; };
  const pos = rest.filter((a, i) => !a.startsWith("--") && !(i > 0 && rest[i - 1].startsWith("--")));
  const [program, captions, out, tease] = pos;
  if (!program || !captions || !out) throw new Error("usage: plan <program.mp4> <program.captions.json> <plan.json> [tease.mkv] [--cut-in SEC] [--bed-out SEC]");
  if (tease && !existsSync(tease)) throw new Error(`no tease at ${tease}`);
  plan(program, captions, out, tease, { cutIn: flag("--cut-in"), bedOut: flag("--bed-out") });
} else if (cmd === "trim" || cmd === "final") {
  const [planPath, out] = rest;
  if (!planPath || !out) throw new Error(`usage: ${cmd} <plan.json> <out.mp4>`);
  const p = JSON.parse(readFileSync(planPath, "utf8")) as Plan;
  const opt = (k: string) => { const i = rest.indexOf(k); return i >= 0 ? Number(rest[i + 1]) : undefined; };
  const t0 = Date.now();
  if (cmd === "trim") trim(p, out); else final(p, out, opt("--from") ?? 0, opt("--to") ?? p.end);
  console.log(`${cmd} -> ${out} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} else throw new Error("usage: wp-final.ts plan|trim|final ...");
