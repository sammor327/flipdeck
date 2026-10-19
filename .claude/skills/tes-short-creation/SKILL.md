---
name: tes-short-creation
description: >
  End-to-end pipelines for producing TES (Turn'em Sideways) Riftbound YouTube
  Shorts locally: (1) card-rating shorts from pre-formatted 1080x1920 review
  footage (whisper transcription, transcript-driven cuts, BlueGreen-gradient
  captions, legend fly-ins) and (2) podcast shorts from The Winning Point
  multi-cam isolated recordings (active-speaker cutting from mic envelopes,
  WP-gold captions that re-paginate per speaker, card takeover/sheet/split/
  graphic inserts, interior jump-cut trims, first-frame thumbnail title cards,
  Epidemic Sound music post-mix). Use this whenever the user wants to cut,
  clip, trim, or render shorts from ANY TES footage — review videos, Winning
  Point episodes, "wp isolated footage" folders, multi-cam podcast sessions —
  or wants to tweak/re-render an existing short (cut points, captions,
  fly-ins, crops, thumbnails, music), transcribe footage for clipping, or
  produce the titles/descriptions file for a shorts batch. Trigger even on
  vague asks like "make shorts from this episode", "clip the [card] segment",
  "fix the captions on that short", or "add music to the shorts". Do not use
  for long-form video packaging (that is tes-video-packaging).
---

# TES Short Creation

Produce Riftbound Shorts from TES footage, entirely locally (no Vyra, no
cloud). Two battle-tested pipelines share one toolchain: **card-rating
shorts** (21-short Vendetta batch, 2026-07-24) and **podcast shorts** (8-short
Winning Point EP56 batch, 2026-07-24, two revision rounds). The pipeline code
already lives in this repo — the job is almost always to RUN and EXTEND it,
not rebuild it.

These instructions are written to be executed by Claude Opus: every phase has
an explicit verification gate, and the deep references contain the exact
commands and known failure modes. When in doubt, the reference file wins over
improvisation.

## Pick the pipeline

| footage looks like | pipeline | deep reference |
|---|---|---|
| single pre-formatted 1080x1920 review video (facecam + star rating + card baked in) | card-rating | `references/technical-pipeline.md` |
| folder of 1920x1080 per-speaker files + a `*-program*` composed feed (multi-cam podcast, e.g. The Winning Point) | podcast | `references/podcast-pipeline.md` |
| single 1920x1080 produced deck tech (First 40: facecam + deck-grid graphics, varying panel layouts) | deck-guide | summary below (locked on the Akali batch, 2026-08-02) |
| single 1920x1080 two-hander call (Judge's Corner: host + guest webcams, TES card plates, no isolated feeds) | deck-guide, rebranded | summary below (locked on the Vendetta FAQ batch, 2026-08-14) |
| anything else / unsure | probe first | ffprobe every file, extract a frame from each, LOOK, then decide — and confirm the plan with the user |

Read the matching reference BEFORE touching any script or composition. Both
document real failures; re-hitting a documented failure wastes an hour.

## Execution discipline (how to run this well)

These rules exist because skipping them produced real defects:

1. **Verify with your eyes at every gate.** After stills, after each render,
   after each fix: extract frames and READ them. Every caption bug, stacking
   bug, and off-center crop in both batches was caught by looking at a frame,
   never by assuming the code was right. If you have not looked at a frame,
   the step is not done.
2. **Never invent caption text.** Captions must match what is audible. Fix
   mishears only from evidence: card names verified against tcgcsv, garbles
   verified by mini-transcribing the isolated speaker mics (podcast), or the
   known-mishears table. If you cannot verify, trim the moment or leave it
   as heard.
3. **Whisper and renders never run concurrently.** Concurrent runs caused
   compositor OOMs, font timeouts, and dead ffmpeg spawns. Serialize the
   phases; batch renders as ONE sequential background job.
4. **ms-exact boundaries come from word tokens, not estimates.** Peek tokens
   (peek script in the technical reference), set startSec = first word's
   startMs − 40-60ms, endSec = the first EXCLUDED whole word's startMs. A
   boundary on a BPE continuation token leaves an orphaned half-word.
5. **Revisions edit configs, never restart the pipeline.** Transcripts,
   envelopes, and cut configs all persist. "Make it shorter / fix a caption /
   move a card" = edit one `props/<id>.json`, re-run the build, re-verify
   frames. Never re-transcribe for a revision.
6. **Report honestly.** Frame checks catch layout and caption errors; only a
   full watch catches pacing and audio feel. Say exactly what you verified
   and flag the rest.
7. **Ask before assuming on a NEW batch type.** For a first-of-its-kind batch,
   interview the user before building (the EP56 interview locked: which visual
   treatments, who picks clips, where card art comes from, caption color).
   Offer recommendations with each question. For a repeat batch, reuse the
   locked answers from the reference and just confirm anything odd.
8. **Clean up Remotion's temp files when the batch is done.** After the last
   render is verified, run `npm run remotion:cleanup` before reporting. Every
   `bundle()` copies all of `public/` (13 GB) into `%TEMP%`; the build
   scripts now remove their own copy on exit, and this clears what a killed
   run stranded plus frame folders, asset downloads and headless Chrome
   profiles. It never touches the repo or `exports/`. While another render is
   still running it only takes items over 24 hours old. The hourly Windows
   task `FlipDeck Remotion Temp Sweep` deletes anything over 24 hours old
   regardless.

## Shared toolchain (verify, don't recreate)

- `scripts/shorts/transcribe.ts` — video → word-timestamped captions JSON +
  readable txt (whisper.cpp small.en; `$env:WHISPER_MODEL = "small.en"`)
- `scripts/shorts/setup-whisper.ts` — one-time whisper install (`.whisper/`)
- Card pipeline: `scripts/shorts/build-short.ts` +
  `src/remotion/shorts/CardShort.tsx` (composition `CardShort`)
- Podcast pipeline: `scripts/shorts/speaker-activity.ts`,
  `scripts/shorts/build-podcast-short.ts`,
  `scripts/shorts/mix-podcast-audio.ts` +
  `src/remotion/shorts/PodcastShort.tsx` (composition `PodcastShort`)
- `scripts/shorts/extract-psd.ts` — transparent renders from layered PSDs
- Brand assets in `public/brand/`: TES + WP logos, GenericBG1-3 plates
  (BG2 = BlueGreen arrows, BG3 = plain dark grain), Akzidenz TTFs
- Deps: ffmpeg-static, ffprobe-static, @remotion/install-whisper-cpp,
  @remotion/captions (pin @remotion/* to the repo's remotion version), ag-psd.
  If `node_modules\ffmpeg-static\ffmpeg.exe` is missing:
  `npm approve-scripts ffmpeg-static && npm rebuild ffmpeg-static`.
- Batch folder convention: `video review/<batch>/` containing sources, a
  ratings CSV (card batches) or `wp* isolated footage/` (podcast batches),
  `transcripts/`, `props/`, `card art/`, `thumbs/`, `music/`, `sfx/`,
  `exports/`. Mezzanines/staged assets go to gitignored `public/shorts-src/`.

## Card-rating workflow (summary)

The finished product: a 46-80s 1080x1920@60 MP4 per card — cold open mid-take
on the hottest line → word captions (white uppercase Akzidenz ExtraBold,
active word in the BlueGreen #11b6fb→#1bef19 gradient, chest height) →
champion renders flying in tilted when named → hard cut on the last strong
line. No music, no outro. The pre-formatted source already composites facecam,
star rating, and the card — shorts add captions and fly-ins ONLY.

1. Transcribe the full source video (never windowed — CSV timestamps map to
   the horizontal edit, not the vertical re-cut).
2. Grep the transcript for the card; if it misses, the name is misheard —
   grep phonetic fragments or the rating phrase. Read the full segment plus a
   line beyond both ends.
3. Pick the cut: cold open on the verdict/meme/blooper, never the rules read;
   end exactly where the next segment's first word starts; 30-60s target, up
   to ~80s; comedy arcs outrank analysis; no interior jump-cuts (single
   continuous takes).
4. Write `props/<id>.json` (schema + fix semantics in the technical
   reference). Proofread the window; fix EVERY mishear. Legends from the CSV
   fly-in column with possessives + mishears in `match`.
5. `build-short.ts <config> --skip-render` → check token count and that every
   legend logged mentions ("no mentions found" = extend `match`).
6. Render (sequential background job, ~4-5 min per short), then verify:
   ffprobe duration + audio, frames at cold open / fly-in / last second.
7. Package `exports/TITLES-AND-DESCRIPTIONS.txt` per
   `references/shorts-packaging.md`.

Gate for a new batch's first short: render a still and LOOK before batching.

## Podcast workflow (summary)

The finished product: a 30-60s 1080x1920@60 MP4 per moment — 3-frame
thumbnail title card (dark grain, WP logo, gold circle headshot, tilted card,
escalating gold text) → cold open → hard cuts between tight face crops
following whoever speaks → captions on a dark band, active word in WP gold
#F2A93B, fresh page per speaker → card inserts when cards are named → music
bed + whooshes post-mixed under untouched speech. Full detail, commands, and
the failure table live in `references/podcast-pipeline.md` — read it first.

1. **Audit the feeds** (once per batch): ffprobe all files, confirm mic
   isolation with volumedetect windows, note truncated feeds, extract a frame
   per feed and identify everyone + the program feed.
2. **Envelopes + offsets** (once): `speaker-activity.ts` → offsets sane
   (±0.5s expected; an edge-locked offset is wrong).
3. **Transcribe the program feed** (full, small.en). Read the whole
   transcript; shortlist moments with hot lines AND multi-speaker energy.
4. **Boundaries + trims**: token peeks for every segment edge; interior trims
   for laugh-gaps and rambles (keep ~0.5-0.7s of each laugh); verify garbles
   against isolated mics before writing any phraseFix.
5. **Configs**: segments, feeds with crop defaults, inserts anchored
   `atPhrase` on post-fix tokens, thumb spec, fixes.
6. **`--cuts-only` pass** → per-cut midpoint frames from raw feeds → READ
   them → tune crops / add cropKeyframes (face at 35-45% canvas height; low
   faces need HIGHER zoom before cropY can help). Extract expressive headshot
   frames for thumbs in the same pass.
7. **Stills gate**: thumb frame + one face + one insert still; check the
   z-order (captions above cards, thumb above everything).
8. **Render** all shorts as one sequential background job; verify each per
   the reference checklist.
9. **Music post-mix**: Epidemic Sound via the signed-in browser pane (ask the
   user to log in; click Download once per track for the license record, then
   fetch the lqmp3 CDN URLs; user approval before downloading). Prefer beds
   from the channel's own download history. `mix-podcast-audio.ts` per short
   — video is stream-copied, so music never costs a re-render.
10. **Package** per `references/shorts-packaging.md` (podcast section: no
    Sideways Scale line; funnel to the full episode; thumb text never repeats
    the title).

## Deck-guide workflow (summary — locked on the First 40 Akali batch)

The finished product: a 25-80s 1080x1920@60 MP4 per moment — 3-frame title
card (dark grain, "FIRST 40 · <LEGEND> · <SET>" gradient line, hook, tilted
card render) → the 16:9 source letterboxed on a TES plate (1080x608 at y=430)
under a FIRST 40 header → BlueGreen word captions at y≈1370 → the discussed
card springing in tilted over the clip when named (the letterboxed source is
too small to read card text; the fly-in is what makes it legible) → TES logo.
No music, no outro.

- Toolchain: `scripts/shorts/build-guide-short.ts` +
  `src/remotion/shorts/GuideShort.tsx` (composition `GuideShort`,
  `guide-props.ts`). Card art via `fetch-cards.ts` — **the live tcgcsv catalog
  names champions "Name, Epithet" with a COMMA** ("Aphelios, Exalted",
  "Irelia, Fervent", "Akali, Rogue Assassin"). A dash silently resolves to
  nothing and the fetch reports it as UNRESOLVED at the end; re-run with the
  comma form. (An older snapshot used dashes — trust the live catalog, and if a
  name still misses, list the matching products before guessing again.)
- Config schema mirrors the match pipeline (wordFixes/phraseFixes/dropWords,
  ms-exact startSec/endSec from token peeks) plus `cards[]`: per-card `match`
  tokens, `side` (pick the side that covers the source's own small card
  render, not the facecam — extract a frame inside each window to check), and
  `holdMs` (raise to ~12000 when the mention leads into a rules read).
- Mention merging: appearances closer than max(5s, holdMs+2s) merge so the
  card doesn't re-spring twitchily; leading orphan punctuation tokens at the
  cut seam are stripped automatically.
- `--still <sec>` renders a PNG gate frame without a video render — gate the
  first short of a batch on the title card (0) plus one mid-fly-in frame.
- Title-card hook must never repeat the short's own planned title (thumb law).
- Package per `references/shorts-packaging.md`, podcast-style deltas: no
  Sideways Scale line, funnel to the long-form deck guide, champion hashtag.

## Judge two-hander workflow (locked on the Vendetta FAQ batch, 2026-08-14)

Judge's Corner records as ONE 1920x1080 file: host cold-opens solo, the guest
judge joins on a call, and TES-branded card plates sit beside the webcams. There
are no isolated feeds, so the podcast pipeline does not apply. **Reuse
`GuideShort` unchanged** and rebrand it — the answers below are locked, so a
repeat batch skips the interview.

- `series`: `JUDGE'S CORNER`. `topic`: `VENDETTA` (the set alone).
  **The title card renders `series · topic` as one wrapping line**, so anything
  longer than about 25 characters total splits mid-phrase and ruins the
  thumbnail frame. `VENDETTA FAQ · L3 JUDGE` and even `VENDETTA FAQ` both wrap
  badly. Keep the credential in the upload title, not the burned-in topic.
- **Fly-ins only where the source has no card plate up.** This footage already
  shows big card art for much of its runtime, so a fly-in of the card already
  on screen is pure duplication. Extract a frame from inside each window first,
  then add cards only for the webcam-only stretches. On the Vendetta batch that
  meant fly-ins on 2 of 5 shorts.
- Two fly-ins on opposite sides DO fire simultaneously and together cover the
  whole clip plate. That is correct when the ruling is about two cards
  interacting (Svellsongur onto Aphelios) and wrong otherwise.
- Known cosmetic: the fly-in lanes (`left: 28` / `left: 572`, width 480, ±7°
  tilt) let a rotated card bleed ~11px off each frame edge. Pre-existing, also
  present in First 40, deliberately not "fixed" — do not change the shared
  composition for one batch without asking.
- Packaging follows the podcast deltas in `references/shorts-packaging.md`:
  no Sideways Scale line, funnel to the long-form judge breakdown.

## Revision requests

"Make X longer / fix a caption / change the fly-in / recenter a face / new
music" = edit that one config in `props/` (or re-run the mixer with a
different bed), re-run the matching build script, re-verify frames. Whisper
outputs, envelopes, and configs all persist. If the user reports a defect,
find it in the failure table of the matching reference before debugging from
scratch.

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.

## Remotion reference (community skill: remotion-best-practices)
Before changing or adding Remotion compositions, load `remotion-best-practices` for current API, timing, caption, and render guidance. Our pipeline rules in this skill and its references win on any conflict.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
