---
name: vod-slicing
description: >
  Cut a multi-hour tournament broadcast VOD into per-match MP4s and generate
  matching VS thumbnails. Covers surveying an unfamiliar VOD by frame-sampling,
  reading the game client's own overlay to tell a complete match from one the
  broadcast joined mid-series, choosing deck-reveal-in / result-out cut points,
  lossless stream-copy slicing, and rebuilding a layered PSD thumbnail template
  with real card art and per-match text. Use this whenever the user wants to
  slice, cut, split, chop, or extract matches/games from a tournament VOD,
  stream archive, broadcast recording, or "the full VOD" — even when they only
  hand over a list of timestamps and say "make each match its own file", and
  even when they ask only for the thumbnails. Also use it when timestamps need
  verifying, when a clip's start or end point needs finding, or when someone
  asks which matches in a VOD are actually complete. Covers both produced
  broadcasts and player-driven playtest streams, where the cut points come from
  what the players say rather than from graphics, and handles per-game vs
  per-match granularity. Not for vertical Shorts — that is tes-short-creation.
---

# VOD Slicing

Turn one long recording into per-match deliverables: a clean MP4 per match plus
a thumbnail per match. Written from two batches:

- **CN vs The World playoffs** — a produced broadcast (9h02m, 8 supplied
  timestamps, 5 complete matches, 2026-07-26).
- **AnuSam Vendetta stream** — a two-player playtest stream (4h36m, 10 games
  across 5 deck pairings, delivered per-match, 2026-07-27). See
  `references/player-driven-streams.md`.

The expensive mistakes in this job are not technical. They are **cutting a
match the broadcast only joined halfway through**, **trusting supplied
timestamps**, and **trusting your own timecodes instead of checking what the
delivered file actually contains**. All three are cheap to check and costly to
miss, so the workflow front-loads verification.

## What you produce

```
<batch folder>/
├── Match Slices/          one MP4 per complete match
├── Thumbnails/            one 1920x1080 JPEG per match
└── MANIFEST.md            cut points, what was dropped and why
```

## Two source types — check which you have first

**A produced broadcast** (casters, deck-reveal graphics, a round structure, a
game counter) is what the phases below assume. Frames are the primary signal.

**A player-driven stream** — two people at a table with an overlay, no
production — inverts that. The players *are* the production: they announce
matchups, roll for first, explain mulligans and deliver the verdict out loud, so
**audio decides the cut points and frames only corroborate.** Reading contact
sheets as if it were a broadcast produced two wrong boundaries on the reference
batch, both later corrected by the transcript.

If it is the second kind, read `references/player-driven-streams.md` before
Phase 4 — it covers reading the score track and legend panels, cutting on the
hand-off dialogue, snapping to measured silence, and the failure modes.

## Toolchain

Everything is local. `scripts/_common.py` finds ffmpeg automatically (repo
`node_modules/ffmpeg-static`, then the `imageio_ffmpeg` bundled binary, then
system `ffmpeg`) — no system install required. Python needs `pillow` and
`numpy`; thumbnails additionally need `psd-tools`.

## Phase 1 — Survey before you plan

Never plan cuts off supplied timestamps alone. Probe the file, then sample it:

```bash
python scripts/scan_vod.py "<vod.mp4>" --out scan/ --step 15
```

One frame per 15s of a 9h VOD is ~2,170 frames and takes about 2 minutes at
~240x realtime. This single decode pass is what every later question gets
answered from, so it is worth doing up front rather than seeking repeatedly.

Then look at a handful of frames and **find the overlay's anatomy** — where the
player names sit, where the game/turn counter sits, what the lower-third ticker
says. Every later step keys off these regions and they differ per broadcast.
`references/boundary-detection.md` has the regions for the Riftbound
"Sideways Showdown" layout and how to locate them on an unfamiliar one.

## Phase 2 — Map who is playing when

Build a contact sheet of just the player-name plates across the whole VOD:

```bash
python scripts/contact_sheet.py --scan-dir scan/ --region plates \
  --start 0 --end 32520 --step 300 --cols 6 --out map.jpg
```

Read the sheets. Five-minute sampling over 9 hours is ~110 tiles across four
sheets and gives you the entire bracket: who is on screen, when the names
change, where the breaks are. This is far more reliable than automated
signature matching — a 400 kb/s stream VOD is too noisy for pixel comparison of
small text, and that approach was tried and abandoned on the first batch.

Refine boundaries with tighter sampling (`--step 30`, then `--step 15`) only
around the transitions you care about.

## Phase 3 — Separate complete matches from mid-series pickups

**This is the step that earns the skill.** A broadcast covering one table at a
time will cut to a secondary table already in progress. Those segments look
like normal matches — correct player plates, real gameplay — but the audience
never saw games 1 and 2.

The game client shows its own game counter. Read it directly:

```bash
python scripts/contact_sheet.py --scan-dir scan/ --region chip \
  --start 4800 --end 5400 --step 60 --cols 8 --out chip.jpg
```

A segment that opens on `GAME 1` with a low clock is a complete match. One that
opens on `GAME 3` at turn 11 with 20 minutes elapsed is a pickup. On the first
batch this reclassified **three of eight** supplied timestamps as game-3-only,
including both quarterfinals — which meant that round had no complete match
anywhere in the recording.

Corroborating signals, in rough order of trust:

1. **The game counter chip** — decisive, always check it.
2. **The lower-third ticker** — often labels secondary coverage explicitly
   (`BACKUP GAME: <players>`).
3. **Segment duration** — a 12-minute "match" against 45–90 minute siblings is
   a pickup. Suggestive, not conclusive.
4. **Battlefield/loadout lines changing between games** — a segment where they
   never change is probably one game.

Report the classification and its consequences before cutting. If dropping the
pickups leaves a whole round uncovered, say so plainly — the user may want them
anyway, labelled. That is their call, not yours.

## Phase 4 — Choose cut points

Default shape, which reads as a complete match VOD: **in on the deck reveal
that precedes game 1, out a few seconds after the deciding game's result
locks.**

Broadcasts are usually regular about the pre-match sequence — break countdown →
casters → bracket graphic → each player's decklist → the game client. Start on
the first decklist. Where a match has no deck reveal (the show's opening match,
or a fast turnaround), start ~20–30s before the client appears so the caster
hand-off is included.

For the out point, run past the final play to the post-game beat: many
broadcasts play a VICTORY card that makes a clean closing frame. Check the tail
at 1 fps rather than guessing:

```bash
python scripts/contact_sheet.py --video "<vod.mp4>" --start 4780 --dur 40 \
  --step 1 --region full --cols 10 --out tail.jpg
```

Avoid opening on a break countdown or closing mid-transition-wipe — both read
as mistakes. Both happened on the first batch and were caught by looking at the
first and last frames of the cut files, not by reasoning about timecodes.

## Phase 5 — Slice

Write a manifest, then cut. Stream copy is the default: bit-identical, seconds
per clip, no generation loss. Cuts snap to the nearest keyframe, so an in-point
can land up to a GOP early. **Measure the GOP, do not assume it is small** —
the player-driven reference batch had 5-6s keyframes, enough to pull a clip's
opening into the middle of the previous sentence:

```bash
ffprobe -v error -read_intervals "<t-16>%+20" -select_streams v -skip_frame nokey   -show_entries frame=best_effort_timestamp_time -of csv=p=0 "<vod.mp4>"
```

Snapping only ever adds lead-in, so a requested line is always present — but it
means sub-second tuning of an in-point is wasted effort. It is harmless given
lead-in padding, and worth
mentioning to the user. Re-encode only if they need frame-exact cuts and accept
recompressing an already-compressed source.

```json
[
  {
    "n": 1, "round": "TOP 32", "start": 1655, "end": 4496,
    "left":  {"name": "YU MANG",   "champ": "Annie"},
    "right": {"name": "PRISMATISM","champ": "Kennen"}
  }
]
```

```bash
python scripts/slice_matches.py "<vod.mp4>" matches.json --out "Match Slices/"
```

The script writes the MP4s and then a `verify.jpg` sheet of every clip's first
and last frame. **Look at that sheet.** It is the only step that reliably
catches a cut opening on a countdown or ending mid-wipe.

## Phase 6 — Thumbnails

If the user supplies a layered PSD template, rebuild it rather than editing
flattened exports. Piece exports are routinely useless — on the first batch the
`TEXT.jpg` layer was white type on white with no alpha, i.e. a blank frame.

```bash
python scripts/build_thumbnails.py --psd "SAMPLE.psd" --calibrate
```

Calibration reports the solved card placement (angle, size, centres) and the
exact typography the PSD records — font, size after layer transform, tracking,
justification, baseline. Use those numbers rather than eyeballing; a PSD's text
engine stores the real values and matching them is what makes a rebuild look
like the template instead of like an approximation.

Then render:

```bash
python scripts/fetch_card_art.py --champions Annie Kennen Diana --out cards/
python scripts/build_thumbnails.py --psd "SAMPLE.psd" --manifest matches.json \
  --cards cards/ --out "Thumbnails/"
```

Composite in PSD layer order. Layers above the artwork in the template (a VS
mark, an event logo) must stay above it, which means you cannot simply paste
onto a flattened background export. `references/thumbnails.md` covers the
geometry solve, card art sourcing and the template traps in detail.

## Interview checklist

Ask these before building — each one changed the deliverable on the first
batch. Offer a recommendation with each rather than an open question.

- **Granularity — one clip per game, or per match?** A "match" is a deck
  pairing and usually several games. Per-game clips are tighter and better as
  Shorts source; per-match clips carry the deck choice, the sideboarding and
  the verdict, which is what "the whole match" means to a viewer. Getting this
  wrong means re-cutting everything, so ask before Phase 4.
- **Out-points**: supplied, auto-detected, or fixed length?
- **Mid-series pickups**: drop, or keep and label? (Ask *after* you know how
  many there are and what dropping them costs — it is a different decision when
  it removes a whole round.)
- **Clip padding**: deck reveal in / result out, tight, or include post-match
  analysis?
- **Encoding**: stream copy or re-encode?
- **Name spellings**: broadcast on-screen names are usually the right default,
  especially with non-Latin handles. Note that plates are not always consistent
  — one player was `PRISMATISM` for two games and `PRISMATICISM` after.
- **Round labels and any subtitle line** on the thumbnails.
- **Must the clips tile the source?** They usually should not. On the reference
  player-driven batch the accepted answer was to start each match a few seconds
  before the die roll and leave the long deck-building stretches in no file at
  all — about 20 minutes of the recording is deliberately unused. Dead space
  between clips is fine; say what was dropped in the manifest rather than
  padding in-points backwards to close the gaps.

## Handing off to Shorts

The sliced matches are the input for vertical Shorts. That pipeline —
transcription, caption styling, the `MatchShort` composition and
`scripts/shorts/build-match-short.ts` — belongs to **tes-short-creation**; read
that skill rather than rebuilding it here. Two findings from this batch that
save real time there: the board-area crop slices the edges off full-frame
broadcast graphics, so windows containing victory cards or caster cams need
native 16:9; and whisper's word timing can pin a run of tokens to the end of a
file, which is best fixed by re-transcribing just that window.

## Reference files

- `references/boundary-detection.md` — overlay anatomy, the crop regions for
  the Riftbound broadcast layout, how to find them on an unfamiliar one, and
  the failure modes (including the signature-matching approach that did not
  work and why).
- `references/player-driven-streams.md` — two-player playtest streams: reading
  a mirrored score track and legend panels instead of a game counter, match vs
  game granularity, cutting on the hand-off dialogue, snapping to measured
  silence, and why frame surveys mislead on talk-heavy footage.
- `references/thumbnails.md` — PSD rebuild in detail: geometry solving, text
  engine values, card art sourcing and printing selection, template traps.

`scripts/find_silence.py` places a cut in an actual pause: it decodes a window
once to PCM and reports windowed RMS, so it does not suffer the per-window
`-ss` seeking error that corrupted the first attempt at this.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
