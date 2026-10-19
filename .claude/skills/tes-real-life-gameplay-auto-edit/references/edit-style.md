# How the C9 ARAM Game 2 cuts were built (2026-10-18), with the numbers to reuse

The game: Riftbound "ARAM Mayhem" at the Cloud9 studio, four players (Nack & Yamato vs Prismat & Kangas), host Cas
on a handheld, random legends, one shared 300-card deck, 2v2 to 11, two augment rounds. Recording 87:10 at 59.94
(four ISO angles: overhead, wide table, two team cams); the show starts at 13:58, the game runs 26:59 to 84:59
(Prismat & Kangas win 11-10), outro to 86:40. Delivered: V1 Broadcast 45:59, V2 Tight 18:20, V3 Faces 44:58.

## Segment writing

- A segment is `(in, out, angle, focus, note)` in source seconds. Ins land ~0.3 s before the first word, outs just
  after the phrase; `raw.py --words` gives word times. Notes are what the markers and the timeline table say.
- **Decision on the team cam, outcome on the overhead.** When both teams talk at once, show one team then the other
  and accept a rewind of up to ~10 s of source time (it reads as "meanwhile at the other side"); trim one side rather
  than rewind 17 s.
- Long single-cam stretches (over ~45 s) get an overhead bridge in the middle so the board stays in view.
- The host carries format, rulings, augments and the ending on the wide; keep his instructions whole.
- Skip: mulligans and setup (C9: 21:35-26:58), shuffling, searching, silent tanking, cross-table banter that is not
  the game. Keep: rituals, intros, the one-liner that becomes the thread, reactions to the decisive card.
- Fly-ins: a `play` event with a card in the Fly-In library flies in automatically; `flySide` per segment (team cams:
  the side away from the players, "R" on both C9 team cams; the wide: the player's own side); the overhead fly-in
  rests at (1338, 540) 420 px tall then shrinks into LAST PLAYED; a camera fly-in rests at x 320 / 1600, 648 px tall
  (the F40 numbers). Don't fly the same card twice within 90 s; a named card missing from the library is listed in
  INFERRED.md, not faked.

## The three cuts, by the numbers

| | V1 Broadcast | V2 Tight | V3 Faces |
|---|---|---|---|
| segments / length | 96 / 45:59 | 45 / 18:20 | 63 / 44:58 |
| overhead : wide : team cams (s) | 696 : 455 : 1604 | 411 : 140 : 546 | 2074 : 387 : 234 |
| average segment | 29 s | 24 s | 43 s |
| focus | team at 0, other -9 dB | team at 0, other -13 dB | more "all" |
| fly-ins | 29 | 24 | 29 |
| slate / beds | 2.5 s / cold open + outro | 2.0 s / none | 2.5 s / none |

Audio focus keys (linear gains per stem): a team key = that team 1.0, the other 0.35 (-9 dB), host 0.9; `all` =
everyone 1.0; `host` = players 0.6, host 1.0; `table` = players 0.85, host 1.0. The tight cut passes `levels`
with the other team at 0.22 (-13 dB). Hard cuts carry 20 ms fades. The host mic is in every mix.

## Levelling, loudness, music

- Players whisper to each other: raw segment loudness ranged from -12 to -37 LUFS. `relevel.py` measures every
  rendered piece and brings it to -18 LUFS (clamped +9 / -8 dB), adds a 2:1 compressor (threshold -22 dB, makeup
  1.5), re-concats with video copied, then one global gain to -14 LUFS and a true-peak limiter at -1.9 dBFS. Result
  on all three cuts: -14.6 LUFS integrated, LRA 12.6-13.1 LU, true peak -0.8 to -1.5 dBFS. Always run it; the first
  concat had an LRA of 22.7.
- Music: `add_music.py` lays cues under a finished MP4 (video copied); `build_xml.py` puts the same cues on A8/A9
  with keyframed Audio Levels. The F40 cold-open track (thoitintheback, Instrumental, Keegan Konsor) has 15 dB dips
  at 30-35 s and 70-85 s: bed the cold open from 40 s for at most 29 s, the outro from 100 s. Levels that worked:
  -12 dB under the slate, -22 dB under the host, -21 dB under the outro rising to -14 dB after the sign-off, out by
  the last frame. Do not bed the game itself.
- SFX: `make_sfx.py` synthesizes the fly-in whoosh (0.55 s band-swept air with a soft landing thump, peaks -12 dBFS)
  and the score pip (0.35 s, G5 + D6, -13 dB under the whoosh). Royalty free by construction.

## Grades (ffmpeg, in `cutlib.py`)

Cams: `curves=master='0/0.012 0.25/0.235 0.5/0.52 0.75/0.775 1/1', eq=contrast=1.06:brightness=0.01:saturation=1.10,
colorbalance=rm=0.03:bm=-0.03:bs=0.01, unsharp=3:3:0.25` (lifted blacks, gentle S, warmer mids: the C9 LEDs are cold).
Overhead: `curves=master='0/0.0 0.25/0.26 0.5/0.55 0.75/0.79 1/1', eq=contrast=1.10:brightness=0.03:saturation=1.14,
colorbalance=rm=0.02:bm=-0.02, unsharp=5:5:0.45` (cards must read at 78.5% scale). Check on a before/after pair of
frames per angle before a new room; override per project with `project.json` `grade.cam` / `grade.top`.

## Render facts

- `render_cut.py`: one ffmpeg per segment, the overlay piped as RGBA at 30 fps from `overlay.py` (frames re-drawn
  only when the overlay state or an animation changes; a 20 s static overhead draws ~250 of 600 frames), NVENC h264
  p5 cq 21 (~16 Mbps), AAC 192k, 59.94. About 1.0-1.3x real time alone, 1x each for two in parallel; faces segments
  0.4x while sharing the CPU (three 60 Mbps decodes). Pieces persist in `work/<cut>/`; `--only 3,4` re-renders some.
- Memory: two renders + Premiere open left 5 GB free of 31 (commit 93 of 119 GB); hold the third.
- Overlay export (`export.py`): ProRes 4444 q18 strips at 29.97 with 1.5 s handles; sidebar ~7 MB/s, band ~1.3,
  score-bug strip ~1.1; a full-frame strip was 106 Mbps, so never export full frames. Fly-ins are not in the strips.
- Drive: the SYNCED LAVS stems were served from DriveFS's cache (uploaded the day before) with no quota hit; check the
  `quotaExceeded` count in the DriveFS log around one test copy before pulling anything else from G:.

## What the first slice deliberately leaves to the editor

The cold-open tease before the slate, the next-episode line after the sign-off, confessional inserts (none on a
one-day shoot), language calls (the `language.py` table lists every strong word with both clocks), the five score
pips nobody announced (CHECK markers), whip transitions, and anything the transcript cannot see (a card held up
that nobody names, a reaction on a camera that was not cut to).
