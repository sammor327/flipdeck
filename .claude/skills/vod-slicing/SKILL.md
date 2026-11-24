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
  per-match granularity. Also use it to package the clips or the full broadcast
  for YouTube (titles, descriptions, tags, chapters), all of which must be
  spoiler-free, and for the 30 s end card, the YouTube end screens and the
  playlist thumbnail. Not for vertical Shorts — that is tes-short-creation.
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
├── End Card/              the 30 s end card, encoded to match the slices (Phase 8)
├── Upload/                each slice with the end card appended, for YouTube
├── Thumbnails/            one 1920x1080 JPEG per match
├── PACKAGING.md           titles, descriptions, tags, video ids (Phases 7 and 9)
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

**Frame N shows t = (N-1) x step + step/2, not (N-1) x step.** ffmpeg's fps
filter takes the middle of each bucket, so `00001.jpg` at `--step 15` is
t = 7.5 s. Checked against a 1 fps decode on 2026-11-24. `contact_sheet.py`
labels its tiles with the true time; add the half step yourself to any time
you read off a scan file name.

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

When Sam wants the thumbnails themed on the event instead of the house look,
build them as a Remotion still comp with a `layout` prop, show 4 to 6 mocks
on one contact sheet, and render the batch only after he picks. The Gen.G
comp (`src/remotion/vodthumb/GenGThumb.tsx`) is the model; see "Event-themed
thumbnails in Remotion" in `references/thumbnails.md`.

## Phase 7 — Packaging: no spoilers anywhere

When the clips go to YouTube (per-match titles, descriptions and tags, or
chapters for the full broadcast VOD), **nothing the viewer reads before
watching may give away a result.** This is Sam's standing rule (2026-11-02) and
it covers titles, descriptions, tags, thumbnails and timestamps. The results you
found while slicing go in `MANIFEST.md` for internal use and nowhere else.

Spell out what a spoiler is, because the obvious ones are easy to avoid and the
subtle ones got through on Convergence 4:

- **Result words:** winner, champion, wins, sweep, upset, comeback, eliminated,
  "advances", "goes on to", a score, a record after the match ("moves to 5-0").
- **Series length.** "Game 3", "decider" or "goes the distance" tells the viewer
  the score was 1-1. That includes production notes ("during game 3 the
  broadcast left this table"). Write "late in the match" instead.
- **Pickup labels.** For a table joined mid-series, write "(joined in
  progress)", not "(game 3)" or "(end of game 2)". A game number on a pickup
  gives away the score.
- **Bracket chapters.** In a playoff VOD, a later-round chapter that names its
  players reveals who won the round before. Label the first featured playoff
  round with names. After that, label by round only ("Quarterfinal",
  "Semifinal", "Grand Final"). Swiss rounds can keep names, because a pairing
  does not show a result.
- **Chapter names after the match.** No "Champion interview", "Trophy" or
  "Winner's deck" chapters. Chapters go at the start of each match (its stinger,
  VS card and decklists, or the first game frame if there is no reveal), and
  desk stretches fold into the match before them.

Titles stay matchup only ("Riftbound <Event> <Round>: A (Legend) vs B
(Legend)"). Seeds, records before the match and "for a place in the Grand
Final" are fine, because they state the stakes and not the outcome. Before
upload, read every title, description, tag line and chapter list against this
section. Text that mentions a game number gets a second look.

## Phase 8 — End card and YouTube end screens

Each upload copy ends with a 30 s end card. Its two empty frames mark where
YouTube's end screen elements go: a video (WATCH NEXT) and the event playlist
(EVERY MATCH). Written from the Gen.G Showdown batch (2026-11-23/24).

**Build the card.** The comp is `src/remotion/vodend/VodEndCard.tsx`
(composition `VodEndCard`, 1920x1080, 30 fps, 30 s). Layout `b` is the house
pick: the stream's own "See y'all soon" screen, `public/vodend/seeyall.jpg`.
For a new event, grab that screen from the VOD's break and replace the file.
Layouts `a` and `c` are the alternates.

```bash
npx remotion still  src/remotion/index.ts VodEndCard check.png --frame=90 --props=endcard-guides.json
npx remotion render src/remotion/index.ts VodEndCard "End Card/endcard.mp4" --props=endcard.json
```

Set `"guides": true` in the still's props to draw YouTube's allowed zone (red
dashes) and a minimum-size element in each frame (blue). Look at it before you
render the video. Then encode the card to match the slices exactly (size, fps,
codec, audio rate and channels; Gen.G was 1280x720, 30 fps, H.264 High, AAC
44.1 kHz stereo), lay the stream's break music under it, and append it with the
concat demuxer and `-c copy`. The concat demuxer fails on an apostrophe in a
path (Kai'Sa): copy the clip to a plain temp name first.

**Keep the frames inside YouTube's limits.** Measured in Studio on 2026-11-24,
on a 1920x1080 frame:

- A video or playlist element cannot be smaller than about 618x348 (32% of
  the frame width).
- Elements must stay inside x 46 to 1874 and y 141 to 915. The bottom 15% is
  the player's control bar.
- Studio does not save two elements that are too close. A 44 px gap saved; a
  4 px gap did not.

The comp keeps these numbers in `YT_END` and draws every frame at 640x360, so a
minimum-size element drops inside it with a thin border showing. Do not draw
smaller frames. The first Gen.G card had 400 px frames: the elements could not
fit them, and on the uploads they cover the frames and clip the title. Those 13
VODs keep that card; the fix applies to new batches only.

**Add the end screens after upload** (Studio > the video > End screen):

1. On one video, add Element > Video > Best for viewer, and Element >
   Playlist > the event playlist. Drag each one into its frame. Elements start
   at minimum size.
2. Check the timing: the elements run for the last 20 s, inside the card.
3. Save. If Studio says the elements are too close, move one and save again.
4. On every other video: End screen > Import from video > pick the first
   video > Save. Import keeps the positions and retimes them to each video's
   last 20 s. The End screen button and the import picker load slowly; wait
   for them.

Do not set WATCH NEXT to a specific later-round video. A link from a semifinal
to the grand final shows who won the semifinal (Phase 7). End screens do not
show while a video is private or scheduled; they appear when it goes public.

**Playlist thumbnail.** Studio has no setting for it. On youtube.com, switch
the active channel to the VODS channel (account menu > Switch account), open
the playlist, and use the pencil on the playlist image to upload a 16:9 image.
For an event, use the live stream's thumbnail. Switch the channel back after.
The pencil opens a native file picker that browser automation cannot use: stop
the page's file input from opening it, then upload into the dialog's file input.

## Phase 9 — Upload, declarations and schedule

The batch goes to the Turn 'em Sideways Riftbound VODS channel
(UC3iL6BvwepZ7nrFXJo1okSg), not the main channel. `references/youtube-upload.md`
has the Studio steps and traps. The rules that decide the work:

- Write everything to `PACKAGING.md` and show Sam the change list first.
  Apply it in Studio only after his OK, one change set at a time.
- Never publish, change visibility or schedule unless Sam asks in chat. The
  Paid promotion and Altered content answers are his too; ask before you
  schedule (Gen.G: Paid promotion Yes, Altered content No).
- Read each video's live state before you change it. Sam edits in Studio
  between sessions (on Gen.G he moved the schedule, swapped the partner blocks
  and deleted an untitled PARTIAL), and an older text must not overwrite his.
- Studio links can open under the wrong channel. Start from
  `studio.youtube.com/channel/<VODS id>/...` and click through.
- Decklists go in the description as a `DECKLISTS:` block of Unlisted Piltover
  Archive decks, named without placement (no "2nd Place" on a match video).
- Upload only complete matches unless Sam asks for a PARTIAL, and give any
  upload its packaging before it can go live.
- The batch ends in the Finished Videos archive (video and transcript) once
  the videos are public.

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
- **Thumbnail look:** the house PSD, or themed on the event (mocks first)?
- **Upload:** which channel and playlist, which matches (PARTIALs or not),
  the Paid promotion and Altered content answers, and whether and when to
  schedule. Visibility stays Sam's call.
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
  work and why), plus the method for TES's own Sideways Studio overhead-table
  coverage (Gen.G).
- `references/player-driven-streams.md` — two-player playtest streams: reading
  a mirrored score track and legend panels instead of a game counter, match vs
  game granularity, cutting on the hand-off dialogue, snapping to measured
  silence, and why frame surveys mislead on talk-heavy footage.
- `references/thumbnails.md` — PSD rebuild in detail: geometry solving, text
  engine values, card art sourcing and printing selection, template traps,
  and event-themed thumbnails as a Remotion comp.
- `references/youtube-upload.md` — Studio from the browser: channel context,
  the draft dialog, description shape and decklists, thumbnail swaps,
  declarations, scheduling, the playlist and the automation traps.

`scripts/find_silence.py` places a cut in an actual pause: it decodes a window
once to PCM and reports windowed RMS, so it does not suffer the per-window
`-ss` seeking error that corrupted the first attempt at this.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
