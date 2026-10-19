# Technical Pipeline Reference

Deep details for the TES shorts pipeline. Written from the Vendetta batch build
(2026-07-24), where every gotcha below was hit for real.

## Contents
1. [Toolchain & one-time setup](#toolchain--one-time-setup)
2. [transcribe.ts](#transcribets)
3. [Whisper mishears](#whisper-mishears)
4. [Peeking word tokens](#peeking-word-tokens)
5. [Cut config schema](#cut-config-schema)
6. [build-short.ts internals](#build-shortts-internals)
7. [CardShort composition](#cardshort-composition)
8. [Legend art sourcing](#legend-art-sourcing)
9. [Render stability rules](#render-stability-rules)
10. [Verification commands](#verification-commands)
11. [PowerShell pitfalls](#powershell-pitfalls)

## Toolchain & one-time setup

Everything is repo-local; nothing system-wide.

- npm devDeps: `ffmpeg-static`, `ffprobe-static`,
  `@remotion/install-whisper-cpp@<remotion version>`,
  `@remotion/captions@<remotion version>`, `ag-psd`. The @remotion/* versions
  must match `remotion` in package.json exactly.
- npm's allow-scripts guard blocks ffmpeg-static's binary download. Symptom:
  `node_modules\ffmpeg-static\ffmpeg.exe` missing. Fix:
  `npm approve-scripts ffmpeg-static && npm rebuild ffmpeg-static`.
  ffprobe-static ships its binary in the tarball (no script needed):
  `node_modules\ffprobe-static\bin\win32\x64\ffprobe.exe`.
- Whisper: `$env:WHISPER_MODEL = "small.en"; npx tsx scripts/shorts/setup-whisper.ts`
  → installs whisper.cpp 1.5.5 + the model into `.whisper/` (gitignored).
  small.en is ~466MB from Hugging Face. base.en exists but is only acceptable
  for throwaway tests — its DTW word timing drifts up to ~1.3s and it mangles
  far more names.
- Remotion's Chrome Headless Shell lives in `node_modules/.remotion/` (auto-
  downloaded on first render, ~150MB).
- .gitignore needs: `/.whisper/`, `/video review/`, `/public/shorts-src/`.

## transcribe.ts

`npx tsx scripts/shorts/transcribe.ts <video.mp4> [startSec] [endSec]` with
`WHISPER_MODEL` env (default base.en — always set small.en).

- Extracts 16kHz mono WAV via ffmpeg-static, transcribes with
  tokenLevelTimestamps (DTW), converts via `toCaptions`, deletes the WAV.
- **The WAV must live at a space-free path.** whisper.cpp's arg handling splits
  on spaces and dumps its usage screen (exit 1) if the input path has any —
  that's why the temp WAV goes under `.whisper/`, not next to the video.
- Outputs into `<video dir>/transcripts/`:
  - `<video>-0-end.captions.json` — `{ videoPath, offsetSec, captions: Caption[] }`
    where Caption = `{ text, startMs, endMs, timestampMs, confidence }`, ms
    relative to the window (offsetSec maps back to absolute; full-video runs
    have offsetSec 0).
  - `<video>-0-end.txt` — readable lines with `[m:ss]` markers every ~8s of
    speech. This is the file to grep/read for segment hunting.
- Timing: ~10–15 min for a ~30 min video with small.en on a 32-core CPU.

## Whisper mishears

Real examples from one set review — expect this rate. Names garble worst;
grep for fragments or context when a card name doesn't hit.

| whisper wrote | actually | fix used |
|---|---|---|
| a collie | Akali | phraseFix `a collie` → `Akali` |
| Iverin / Iver+in | Ivern | wordFix `iverin` → `Ivern` |
| Elowie / El+ow+ie | Illaoi | wordFix `elowie` → `Illaoi` |
| portal bot | Porobot | phraseFix; plus wordFix `\bpatch\b` → `Patched` |
| Embessa / in Bessa | Ambessa | wordFix `embessa`; phraseFix `in bessa` |
| gang plank(s) | Gangplank | phraseFixes both forms |
| jace / j+ace | Jayce | wordFix `\bjace\b` |
| horn | Ornn | wordFix `\bhorn\b` (verify context first) |
| Shirellias | Shurelya's | wordFix |
| green NASA's | green Nasus | wordFix `\bnasa'?s?\b` |
| stella corn | Stellacorn | phraseFix |
| a rotted to say | errata'd to say | phraseFix |
| breaches insane | breach is insane | phraseFix (1 token → 3 words) |
| cards of five | card's a five | phraseFix |
| deals for / giving for / for energy | ...four... | phraseFixes |
| draw face | draw phase | wordFix `\bface\b` |
| accosted | costed | wordFix |
| ba-da-boob | ba-da-boom | wordFix `\bboob\b` |
| endless searches | endless riches | (small.en fixed itself; base.en artifact) |

Also: whisper emits BPE sub-word tokens (` j`+`inx`, ` cost`+`ed`,
` Prof`+`ite`+`er`). build-short merges continuation tokens (no leading space)
into whole words before fixes/matching/captioning — that's why name matching
works and why captions highlight whole words. Don't remove that merge pass.

## Peeking word tokens

Boundary picking needs token-level ms. Drop this 8-liner in the scratchpad:

```ts
// peek.ts — npx tsx peek.ts <captions.json> <fromSec> <toSec>
import { readFileSync } from "fs";
const j = JSON.parse(readFileSync(process.argv[2], "utf8"));
const a = Number(process.argv[3]) * 1000, b = Number(process.argv[4]) * 1000;
for (const c of j.captions)
  if (c.startMs >= a && c.startMs < b) console.log(c.startMs, c.endMs, JSON.stringify(c.text));
```

Boundary semantics (this is exact, rely on it):
- caption slice keeps tokens with `startMs >= startSec*1000 && startMs < endSec*1000`
- so **endSec = the first excluded word's startMs / 1000** cuts audio at the
  seam AND drops that word from captions (`<` is strict). Segments usually butt
  together with 0–20ms gaps — this trick is what makes hard cuts clean.
- startSec = wanted first word's startMs minus 40–60ms pre-roll (DTW onsets can
  be slightly late; too much pre-roll catches the previous word's tail).

## Cut config schema

`video review/<batch>/props/<id>.json` — build-short.ts `ShortConfig`:

| field | notes |
|---|---|
| id | kebab-case; names the mezzanine, props, and export files |
| video | source vertical mp4 |
| captionsJson | full-video captions JSON from transcribe.ts |
| startSec / endSec | absolute source seconds (see boundary semantics) |
| card / cardName / rating | card PNG, display name, CSV rating (1–5) |
| wordFixes | `{from, to}[]` — case-insensitive regex applied per merged token |
| phraseFixes | `{phrase, with}[]` — consecutive-token match (normalized:
  lowercase, strip non `[a-z']`); replacement can change word count (extra
  words append to the last token; shrunk tokens are blanked then dropped) |
| dropWords | tokens removed from captions only (audio untouched); `["um","uh"]` |
| legends | `{name, image, match?}[]` — see fly-in detection below |

Generated artifacts per id: `public/shorts-src/<id>.mp4` (mezzanine),
`props/<id>.props.json` (composition props), `exports/<id>.mp4` (final).

## build-short.ts internals

Order of operations (matters when debugging):
1. **Mezzanine cut**: ffmpeg `-ss <start> -t <dur> -i <src> -c:v libx264
   -preset veryfast -crf 16 -pix_fmt yuv420p -c:a aac -b:a 192k`. Input-side
   `-ss` + re-encode = frame-accurate and fast.
2. **Caption pipeline**: window slice → shift to short-relative ms → merge BPE
   sub-words → dropWords filter → wordFixes → phraseFixes → drop blanked
   tokens.
3. **Fly-in detection**: per legend, normalize each token and match against
   `match` (default `[name.toLowerCase()]`). Mentions <5s apart merge into one
   appearance; each appearance = `[first−200ms, last+2600ms]`, min 3s, capped
   at 12s (dense mention runs become several appearances instead of one stale
   hang). Lane = legend index % 2 (0 = left/tilt −9°, 1 = right/tilt +8°).
   Legend images are downscaled once to height 1000 into
   `public/shorts-src/legends/` (source renders are ~4K; Chrome shouldn't
   rescale 90MB of pixels per frame).
4. **Render**: bundle + selectComposition + renderMedia (h264, crf 18,
   yuv420p) with the stability settings below.

`--skip-render` stops after step 3 — use it to validate cheaply.

## CardShort composition

`src/remotion/shorts/CardShort.tsx`, 1080x1920@60, duration via
calculateMetadata from `durationSec`.

- **Captions**: `createTikTokStyleCaptions` (combine window 1100ms), block
  centered at `captionY` (default 690 = lower facecam, clear of the baked-in
  star row at y≈840-905). 64px Akzidenz-Grotesk Next ExtraBold uppercase,
  white with layered text-shadow; ACTIVE word = BlueGreen gradient via
  background-clip:text + drop-shadow filter (textShadow bleeds through
  transparent gradient text — that's why the active word uses filter instead)
  + scale(1.08).
- **Fly-ins**: spring in from off-screen right (translateX 1150→0, rotate to
  lane tilt), hang, spring-drop off the bottom with extra rotation on exit.
  Boxes ~500x760 at top 1100, lanes at left 40 / 540.
- **showCardOverlay** (default false): floating card + gradient X/5 badge,
  top-right with pop-in springs. OFF for pre-composited TES footage (would
  duplicate the baked-in card/stars/branding); available for raw footage.
- Fonts load through the repo's existing `src/remotion/fonts.ts` (side-effect
  import) — Akzidenz TTFs are vendored in `public/brand/fonts/`.

## Legend art sourcing

Priority order, from the Vendetta batch:
1. **Loose transparent renders in Downloads** (`Zed.png`, `Akali.png`, etc. —
   the user's thumbnail assets; 4K, clean alpha). Check first: `Glob` Downloads
   for `<name>*.png`.
2. **Layered thumbnail PSDs** (`*_nobg_tup.psd`, `<name>_Base_*.psd`) →
   `npx tsx scripts/shorts/extract-psd.ts <psd> <out.png> --list` to see
   layers, then `--mask-from "<character layer names>"` — that mode lets
   ffmpeg flatten the PSD (correct Photoshop blend modes) and applies the
   union of the named layers' alpha as the cutout, with auto bbox crop.
   Caveats: ag-psd cannot read CMYK-mode PSDs (Darius_nobg_tup.psd failed);
   the ImageData factory shim in the script is required (no node canvas).
   A preview showing the backdrop through "transparent" areas can lie —
   verify by sampling actual alpha values, not by eyeballing.
3. **Riftbound Legend cards via tcgcsv** (category 89): fetch
   `https://tcgcsv.com/tcgplayer/89/groups`, find the set, `/products`, match
   name + extendedData `Card Type == "Legend"`, download
   `https://tcgplayer-cdn.tcgplayer.com/product/<id>_in_1000x1000.jpg`.
   A tilted card tossed in is on-brand ("turn 'em sideways").
4. **Champion cards from the official set dump** (Downloads "Digital Assets"
   folders) when no legend card exists yet.
Consistency rule: within one short, keep fly-in media the same kind (all
renders or all cards) when possible. tcgcsv is INCOMPLETE during presale
windows (had 131/166 Vendetta cards; 12 of 21 targets missing) — the official
dump beats it for current-set art.

## Render stability rules

Hard-won on a 32-core/31GB Windows machine; symptoms → causes:

- **"Compositor exited: memory allocation of N bytes failed"** (N = one
  1080x1920 RGB frame): default concurrency (cores/2 = 16 tabs) makes the
  compositor decode 16 positions of a 60fps clip and its cache OOMs. Fixed in
  build-short.ts: `concurrency: 6`, `offthreadVideoCacheSizeInBytes: 1GB`.
- **"delayRender: Loading font ... not cleared after 28000ms"** + blob image
  decode errors: encoder starved the tabs. Fixed:
  `timeoutInMilliseconds: 180000`, `x264Preset: "fast"`.
- **Whisper and renders must never run concurrently** — concurrent runs
  reproduced the compositor OOM, killed a whisper job mid-video, and made
  parallel ffmpeg spawns fail transiently (a failed spawn that succeeds solo =
  contention, just retry after the other workload ends). Serialize the phases;
  a failed short is cheap to re-run from its config.
- Stills (`npx remotion still`) are safe anytime and render frame-exact
  previews in ~30s including bundling.
- Budget ~4–5 min per 60–80s short; run batches as ONE sequential background
  job and read its full output afterward — per-short failures don't stop the
  loop.

## Verification commands

```powershell
# duration + streams
& "node_modules\ffprobe-static\bin\win32\x64\ffprobe.exe" -v error `
  -show_entries "format=duration:stream=codec_type" -of csv "exports\<id>.mp4"
# spot frames (cold open / fly-in moment / last second)
& "node_modules\ffmpeg-static\ffmpeg.exe" -y -ss <t> -i "exports\<id>.mp4" -frames:v 1 frame.png
```

Read the extracted frames and actually look: caption text correct (fixes
applied), active-word highlight on the word being spoken, fly-ins in-frame and
not covering the baked-in star row, hard cut lands on the intended word.

## PowerShell pitfalls

- `Select-Object -First N` TERMINATES the upstream pipe after N objects — a
  long-running node process writing to stdout then dies with EPIPE. Use
  `-Last N`, or no filter for background jobs (read the output file after).
- Background jobs buffer output; an empty output file means still-running, not
  broken. Truncated errors ("chunk: null }") mean the real error scrolled off —
  re-run in foreground unfiltered to see it.
- Progress callbacks that write per-frame flood job logs — log once per 10%
  bucket (already done in build-short.ts).
