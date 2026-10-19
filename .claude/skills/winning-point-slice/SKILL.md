---
name: winning-point-slice
description: >
  Run a whole The Winning Point (WP) podcast episode end to end from the raw
  vMix folder on the TES shared Drive: join the Output 1 program, sync the
  talent cameras to the vMix Call mics, transcribe with speaker labels, build
  the trimmed program (cut right after the countdown's "1") AND a full final
  assembled the way the editor builds it (recorded tease, Falling bed hitting
  on "The Winning Point", logo stinger, outro bed on the sign-off, members
  credits), write the upload package with chapters on the final's clock, cut
  6-8 vertical shorts, deliver everything to the episode's Drive folders, then
  check and retime against the editor's own export when it lands in FINALS.
  Use this whenever the user mentions a new Winning Point / WP / "the pod"
  episode (EP68, "this week's episode", "the 10-21 recording"), a
  "<date>_WP-EP<N>" Drive folder, vMix MultiCorder recordings, wants the pod
  sliced, trimmed, packaged, clipped into shorts, or given chapters, or asks
  to check the final in FINALS, even if they only name one piece. Not for
  other shows' packaging alone (tes-video-packaging) or non-WP shorts
  (tes-short-creation).
---

# Winning Point Slice

One episode in, everything out: a trimmed program, an assembled final, the
package, the shorts, and a chapter check against the editor's export. Built on
EP67 (recorded 2026-10-14), where every step below was done by hand first and
every number was measured against the editor's real final.

This skill orchestrates. The craft lives in two sibling skills; read them at
the step that needs them, not up front:
- `tes-video-packaging` for titles, thumbnails, description, tags, chapters,
  first comment, machinery check.
- `tes-short-creation` (its `references/podcast-pipeline.md`) for shorts:
  cut craft, config schema, inserts, thumbs, face-centering, music.

Two references in this folder hold the WP-specific detail:
- `references/episode-sources.md`: the Drive layout, which file is who, the
  sync and level traps. Read before step 1.
- `references/long-form-assembly.md`: the editor's build, measured, what
  `wp-final.ts` detects, how to re-measure if the template changes, and the
  final-check procedure. Read before step 5 and step 8.

## Why it's shaped like this

- **The editor still cuts the official final in Premiere.** Ours is a
  revision fallback (Sam: "just in case there's revisions") and the clock
  the package is timed on. Never overwrite or rename anything the editor
  made; our files carry `TRIMMED` / `AUTO-ASSEMBLY` in their names.
- **Chapters must be timed on the final's clock, not the raw program.** The
  raw program opens with minutes of pre-show and a countdown; the final opens
  with a tease and a logo card. EP67's first chapters were 10 s early because
  they were timed on raw minus the pre-show. `wp-final.ts plan` prints
  `rawToFinal` (final = raw + rawToFinal); use it from the start.
- **Speaker attribution comes from the vMix Call mics, never from the slides
  or a packaging guess.** Each call mic is one person, noise-gated, on the
  program clock. Every named quote in the package and every short's speaker
  cuts trace back to `ep<N>.speakers.txt` or the speaker-activity file.
- **Shared Drive docs get edited by others.** The packaging doc on the Drive
  is the live copy (EP67's was edited mid-day: links removed, "Dunk" fixed to
  "Dunc"). Diff before you overwrite, carry their edits forward.

## Before you start

- Free space: `df -h /c`. Plan for 120 GB: program 16 GB, talent 8 GB, trim
  and final 25 GB, shorts, plus Remotion's bundle copies (13 GB each while a
  short renders). `build-podcast-short.ts` removes its own on exit,
  `npm run remotion:cleanup` clears the rest (step 9), and the hourly
  Windows task `FlipDeck Remotion Temp Sweep` deletes any Remotion temp
  folder over 24 hours old.
- Episode folder: `G:\Shared drives\TES-CONTENT\Recurring Content\Main
  Shows\The Winning Point Podcast\<yyyy>\<yyyy-mm-dd>_WP-EP<N>\`. Local batch:
  `video review/<m-d> WPEP<N>/` in the flipdeck repo (EP67's is the template:
  `wp<N> isolated footage/`, `transcripts/`, `work/`, `props/`, `exports/`,
  `card art/`, `thumbs/`, `music/`, `sfx/`, `audit/`).
- Read the previous episode's `PACKAGING - WP EP<N-1>.md` on the Drive for
  running bits, sponsor code, owed shout-outs and open items.
- Use a task list; this is a long run. Long steps (transcribe, renders) go in
  the background; read results while they run. What overlaps well: the
  transcription runs alone (it uses every core); the NVENC trim and final run
  on the GPU while you write the package; Remotion short renders go one at a
  time after the long-form renders finish.

## 1. Join the program

vMix MultiCorder splits every recording at exactly 1 hour. **Output 1 is the
switched, mixed program; join only its parts** (Output 2 is a 3-up, Output 3
the slides layout). Lossless concat demuxer, `-c copy`:

```bash
FF=node_modules/ffmpeg-static/ffmpeg.exe   # the full build; the Remotion one has no tile filter
V="G:/Shared drives/TES-CONTENT/Recurring Content/Main Shows/The Winning Point Podcast/<yyyy>/<folder>/VODS/VMIX VODS"
printf "file '%s'\n" "$V/MultiCorder6 - Output 1 - <stamp> - 00000.mp4" \
  "$V/MultiCorder6 - Output 1 - <stamp> - 00001.mp4" > "<B>/concat.txt"
$FF -f concat -safe 0 -i "<B>/concat.txt" -c copy "<B>/ep<N>.mp4"
```

The list needs `G:/...` paths: ffmpeg can't read Git Bash's `/g/...` form
inside a list file.

Copy it to the Drive as `... - Output 1 - <stamp> - COMBINED.mp4` beside the
parts. Drive reads stream at about 20 MB/s, so work from local copies of
everything (program, talent files, tease).

## 2. Gather the sources

Per `references/episode-sources.md`: copy the TALENT VODS (cameras) and the
tease (`TWP EP <N> Intro.mkv`, name and folder vary) into
`<B>/wp<N> isolated footage/` as `ep<N>-blevins.mov`, `ep<N>-cas.mkv`,
`ep<N>-charmer.mp4`, `ep<N>-intro.mkv`; extract each vMix Call mic
(MultiCorder1-3, both parts, `-vn`, concat) to `<B>/work/calls/call-<name>.m4a`.
Confirm who is on which call with a 30 s transcription of each mic before
trusting the mapping.

## 3. Transcribe

```bash
WHISPER_THREADS=16 npx tsx scripts/shorts/transcribe.ts "<B>/ep<N>.mp4"     # background, ~11 min for 70 min
```

Whisper's word starts run up to half a second early and the countdown words
are synthetic (exact 2 s spacing), so anything frame-critical is refined from
audio energy, never taken from Whisper alone (`wp-final.ts` does this).

## 4. Speakers

```bash
npx tsx scripts/shorts/speaker-activity.ts "<B>/work/callact" "<B>/ep<N>.mp4" blevins=<call-blevins.m4a> cas=... charmer=...
npx tsx scripts/shorts/speaker-activity.ts "<B>/work/talent"  "<B>/ep<N>.mp4" blevins=<talent .mov> cas=... charmer=...
npx tsx scripts/wp/merge-activity.ts "<B>/work/callact/speaker-activity.json" "<B>/work/talent/speaker-activity.json" "<B>/speaker-activity.json" blevins cas charmer
npx tsx scripts/wp/transcript-text.ts "<B>/transcripts/ep<N>-0-end.captions.json" "<B>/ep<N>" "<B>/work/callact/speaker-activity.json" blevins cas charmer
```

`merge-activity` finds each talent camera's offset by correlating its own
audio with that person's call mic (the program mix gives wrong offsets), and
normalizes the mics (they differ about 8x in level). It prints the best and
runner-up offsets; a WARNING means check by eye and pass `name=<offset>`.
Talent files start roughly 140 to 150 s after vMix. `transcript-text` writes
`ep<N>.ts.txt` (one sentence per line) and `ep<N>.speakers.txt`.

## 5. Trimmed program and assembled final

```bash
npx tsx scripts/wp/wp-final.ts plan  "<B>/ep<N>.mp4" "<B>/transcripts/ep<N>-0-end.captions.json" "<B>/work/final/plan.json" "<B>/wp<N> isolated footage/ep<N>-intro.mkv"
npx tsx scripts/wp/wp-final.ts final "<B>/work/final/plan.json" "<B>/work/final/test-intro.mp4" --from 0 --to 30
npx tsx scripts/wp/wp-final.ts final "<B>/work/final/plan.json" "<B>/work/final/test-outro.mp4" --from <end-40>
```

`plan` prints each detected point with the words around it: the cut-in after
"1", the tease's speech end (the bed's hit lands on "Point"), the outro bed on
"for the whole Turn'em Sideways crew", the last spoken word, the cold-intro
and body gains, the final's length and `rawToFinal`. Read every line; a NOTE
means a fallback fired. Then look at the two test windows (frame strips every
0.2 s across both stingers, and the levels per
`references/long-form-assembly.md`). No countdown, or no Blevins sign-off
(bonus episodes, a different host closing): `plan` stops and asks for
`--cut-in <raw sec>` / `--bed-out <raw sec>`; how to pick them is in the same
reference. Then the full renders:

```bash
npx tsx scripts/wp/wp-final.ts trim  "<B>/work/final/plan.json" "<B>/work/final/ep<N>-trimmed.mp4"        # ~13 min for 65 min, NVENC
npx tsx scripts/wp/wp-final.ts final "<B>/work/final/plan.json" "<B>/work/final/ep<N>-auto-assembly.mp4"  # ~13 min
```

Deliver: the trim to `VODS/VMIX VODS/<Output 1 name> - TRIMMED.mp4`, the final
to `FINALS/ep<N>-AUTO-ASSEMBLY.mp4`. With no tease file the build opens on the
bed and logo card (the EP66 shape) and says so in its notes.

## 6. Package

Follow `tes-video-packaging` (read its rulebook first), with the WP layer:

- `PACKAGING - WP EP<N>.md` goes in the episode folder root and the local
  batch. Header block: source file, transcript, the timing convention
  ("Timestamps are FINAL times: final = raw + <rawToFinal>"), runtime, hosts,
  sponsor read time, and that speakers are mic-verified.
- Every time in the doc is on the final's clock (raw + rawToFinal) except
  ones explicitly labelled "raw". The Chapters table carries both columns
  (Final, Raw) so a later retime is mechanical. Write durations in words
  ("2 min 40 s"), not m:ss, so the retime tool never shifts them.
- Card names, set numbers, decklists and quotes on slides come off the
  program's frames (sample every 2 min, crop the card area), never off
  Whisper; Whisper garbles card names constantly.
- Name speakers only from `ep<N>.speakers.txt`.
- Carry forward running bits and owed items from last week's package. No em
  dashes anywhere. `[CONFIRM NEXT VIDEO]` stays until Sam confirms.
- Include a "Material for shorts" note: the 10 to 15 strongest clip windows
  with times. Step 7 picks from it.
- **Create the thumbnail task in Notion** once the package is written, so the
  concepts reach whoever makes the thumbnail. Search for `WP EP<N>: thumbnail`
  first so a re-run does not duplicate it. Then add one row to TES Content
  HQ / Tasks: pass `collection://fccce6e4-abf8-4f09-b978-35acd2c51f61` as
  `data_source_id`, or the row loses its properties.
  - Properties: Task `WP EP<N>: thumbnail`, Area Design, Priority High,
    Status Not started, Checklist source One-off, Due on the upload day.
  - Assigned to: copy the previous episode's thumbnail task (Sam on EP67 and
    EP67.5).
  - Project: the episode's Projects row if there is one (EP67 had
    `2026-10-16_WP-EP67`; the bonus had none).
  - Page body: the recommended and alternate titles; the three thumbnail
    concepts from the package (composition, prop, thumb text, pairing); the
    look line; and Drive links ending `?usp=sharing` to the package, TALENT
    VODS, the assembled final and the episode folder.
  - Example: TASK-226, "WP EP67.5: thumbnail".

## 7. Shorts

Pick the 6 to 8 strongest moments from the package's shorts list and render
them without stopping for approval (Sam's standing choice). Follow
`tes-short-creation`'s podcast pipeline; WP specifics that held on EP67:

- Before writing configs, preflight the cameras:
  `node scripts/wp/feed-preflight.js blevins=<talent .mov> cas=<...> charmer=<...>`.
  WP67's struck-as-choppy shorts came from Charmer's 30 fps camera and
  Blevins's ~38 fps camera inside 60 fps files; every feed is now conformed to
  a steady 30 fps (`fps` per feed, default 30). Use the `fps` it prints.
- After `--cuts-only`, run `node scripts/wp/cut-audit.js "<B>" <id>...` and fix
  every GLITCH (a same-camera trim under 1.5 s reads as a dropped frame) and
  FLASH (two picture changes under 0.5 s apart) before rendering.
- Set every segment boundary by ear (`scripts/wp/words-at.sh`) and prove
  them all with `scripts/wp/bounds-check.sh` before rendering: the long-form
  Whisper times drift up to a second in fast talk, and the bonus episode's
  first renders clipped or leaked words at 20 of 36 cuts. Check each short's
  call offset too (the call buffer can step mid-show). Both are in the
  podcast reference.
- Short configs run on the RAW program clock (`ep<N>.mp4`, `ep<N>.ts.txt`),
  while the package's shorts list is on the final's clock: raw = final -
  rawToFinal.
- Configs reference the local talent files as feeds and the merged
  `<B>/speaker-activity.json`; `build-podcast-short.ts` scales every
  mezzanine to 1920x1080 (Blevins's feed is 640x360). EP67's
  `work/make-configs.js` is a working template for a whole batch.
- Starting crops (talent feeds): blevins 1100/560 zoom 1.0 (drifts right:
  keyframe 970 to 1270), cas 1150/580 zoom 1.3 (520 when he sits up), charmer
  1000/470 zoom 1.3 early, about 578 after 35 min as he slumps. Re-check with
  frames every episode.
- A speaker's first word landing on the previous speaker's caption page:
  add a `speakerOverrides` entry and start the segment 0.1 s earlier.
- Card art: `scripts/shorts/fetch-cards.ts`. Headshots for thumbs: extract
  expressive full-res frames from the talent files into `thumbs/`.
- Render one at a time. "No frame found at position" on a clean mezzanine is
  transient: retry once.
- Check every render: `node scripts/wp/verify-shorts.js "<B>" <id>...` (it
  also flags CHOPPY motion above 9 off-rhythm frames/s) and
  READ each strip (thumb, cold open, every speaker cut, every insert, the
  end). Durations must match the props.
- Post-mix the bed and whooshes with `scripts/shorts/mix-podcast-audio.ts`
  (EP67 used Wild Slide; the Epidemic download recipe is in the podcast
  reference).
- `exports/TITLES-AND-DESCRIPTIONS.txt` in EP67's format: global conventions
  (one ALL-CAPS word, three hashtags, related video = the episode, drop
  order), then per short TITLE, ALT, THUMB, DESCRIPTION.
- Deliver the mp4s and the titles file to the episode's `SHORTS/` folder and
  confirm each copy byte-for-byte (`cmp`).

## 8. When the editor's final lands

The editor encodes straight into `FINALS/`. While Media Encoder runs there is
a 24-byte `ep<N>.mp4` beside `.m4v`/`.aac`/`.tmp` parts; it is done only when
those are gone and the size holds steady. Watch for that in the background
(see `references/long-form-assembly.md` for the loop), then:

1. Decode both to 8 kHz PCM (use `ep<N>_1.mp3`, the editor's audio-only
   export, for the final: it is small and fast to read).
2. `node scripts/wp/align-final.js raw.pcm final.pcm <rawToFinal> 40 <every chapter's raw time>`.
   A constant offset with r above about 0.9 everywhere means no mid-show
   cuts. Compare it with the plan's `rawToFinal`; if they differ by more than
   half a second, shift the package with
   `node scripts/wp/retime-package.js <in.md> <out.md> <deltaSec>`.
3. Look at the final's intro and outro (frame strips every 0.2 s) and confirm
   the front cut is right after "1", the tease and beat, the outro bed and
   stinger, and the credits. Check any lower third the package flagged:
   vMix lower thirds are burned into the program, so a wrong label survives
   into the final unless the editor covered it.
4. If the members credits changed, refresh `scripts/wp/assets/credits.png`
   from a clean frame of the editor's credits card.
5. Update the package on the Drive (diff first; carry others' edits) and the
   local copy.

## 9. Report

First run `npm run remotion:cleanup` (after the last short is verified). It
deletes Remotion's leftovers in `%TEMP%` (bundle copies, frame folders,
asset downloads, headless Chrome profiles) and never touches the repo or
`work/`; while another render is still running it only takes items over 24
hours old.

Say what is delivered and where (with Drive paths and the Notion thumbnail
task's link), what was verified and how
(frames read, durations, alignment r), and what was not (pacing needs a full
watch; nothing is uploaded). List the open items for Sam: placeholders still
in the description, `[CONFIRM NEXT VIDEO]`, anything on tape that is
sensitive or unverified, lower-third errors, owed shout-outs.

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
