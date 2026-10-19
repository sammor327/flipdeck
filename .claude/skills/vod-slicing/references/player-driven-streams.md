# Player-Driven Streams

Slicing a two-player playtest stream rather than a produced broadcast. Written
from the AnuSam Vendetta stream (4h36m, 1280x720, 30fps, 939 kb/s, 2026-07-27):
ten games across five deck pairings, delivered as five per-match VODs.

The broadcast workflow in `SKILL.md` assumes production: casters, deck-reveal
graphics, a round structure, a game counter. A two-player stream has none of
that. **The players are the production** — they announce matchups, roll for
first, explain mulligans and deliver the post-game verdict out loud. So the
signal that decides every cut point is the audio, not the frame.

## Contents
1. [What replaces the broadcast overlay](#what-replaces-the-broadcast-overlay)
2. [Match vs game granularity](#match-vs-game-granularity)
3. [Cutting on what they say](#cutting-on-what-they-say)
4. [Snap to measured silence, not to word timings](#snap-to-measured-silence-not-to-word-timings)
5. [Measure keyframe spacing before promising precision](#measure-keyframe-spacing-before-promising-precision)
6. [Verify the delivered file, not the timecode](#verify-the-delivered-file-not-the-timecode)
7. [Failure modes](#failure-modes)

## What replaces the broadcast overlay

This stream's overlay (640x360 survey coordinates; scale for other encodes):

| region | box (x,y,w,h) | carries |
|---|---|---|
| left legend panel | `8,54,102,24` | Sam's legend + champion, two lines |
| right legend panel | `530,54,102,24` | Anu's legend + champion |
| mirrored score track | `218,1,204,17` | `1…8…1`, a gold marker per player |
| name plates | `0,0,110,12` / `530,0,110,12` | constant all stream |

Two things do the work the broadcast's `GAME n` chip did:

**The legend panels segment matches.** They change only when a player swaps
decks, so a contact sheet of just those two crops across the whole VOD gives
you the deck pairings — five of them here — in one pass.

**The score track segments games.** It is a mirrored race to 8, one gold marker
per player. Gold is the only strongly yellow thing in the strip, so it reads
programmatically: sample `(R+G)/2 - B` at each circle centre and take the argmax
above a threshold. Over 1,106 scan frames that produced an exact score-vs-time
series; a reset to 0–0 is the end of a game's bookkeeping.

Calibrate circle centres from two frames with known, different scores rather
than measuring the art. Here: left `228.0 + 12.8i` for i=0..7, right
`411.75 - 12.75i` for i=0..6 then the shared centre 8 at `317.6`. Note the two
halves have **separate offsets** — the enlarged centre circle puts a gap in the
middle, so one linear fit across all 15 positions is wrong.

**The overlay may never show the winning point.** On this stream the operator
reset the track from 6 or 7 rather than clicking the 8th, in all ten games. The
track therefore segments games perfectly and **names no winner** — do not infer
one from it, and say so in the manifest.

## Match vs game granularity

A "match" is a deck pairing; each pairing here was two games. Per-game and
per-match are different deliverables and the choice changes everything
downstream, so **ask before cutting**:

- **Per game** — tighter clips, better as Shorts source, but each file drops
  the deck choice and the sideboarding that explains the second game.
- **Per match** — the whole story: deck choice, both games, the sideboard
  between them, the verdict. This is what "the entire match" means to a viewer.

This batch delivered per-game first and was asked to re-cut per-match. Cheap to
redo (stream copy), but the transcripts and any Shorts configs are indexed to
the old files, so keep the per-game cut around rather than deleting it.

## Cutting on what they say

Players hand off between matches in a recognisable shape:

```
…final play → post-game verdict on the deck →
  "what do you want to play next?" → the choice →
  deck registration (legend, champion, battlefields) →
  banter → the die roll ("evens or odds") → mulligans → play
```

Every boundary you need is a line of dialogue. On this stream:

| | line |
|---|---|
| match intro | "So now we're gonna move on to Diana versus Draven — and this is not just anybody's Diana deck, this is the Swain-bot Diana deck" |
| next-match pivot | "Okay, so the last deck that we have right now is Nasus, so far" |
| pivot | "What should we play now?" |
| pivot | "Are there any new decks that we want to play?" |
| die roll | "Oh right — um, even or odd?" |
| verdict | "I'm gonna retire this one… it does not spark joy" |

So: **transcribe the inter-match gaps first.** They are the part a game-only
transcription pass skips, and they contain every cut point. Four gaps totalling
38 minutes took ~11 minutes with `small.en` and settled all four boundaries.

Where the in-point goes is a taste call worth asking about. The default that
was accepted here: **start a few seconds before the die roll**, with a little
banter in front — not at the start of the deck build, which is long and dull.
That leaves the registration segments in no file at all.

**Clips need not tile the source.** Roughly 20 minutes of this stream ended up
in no deliverable and that was the desired outcome. Do not pad in-points
backwards just to make the set contiguous; say in the manifest what was dropped
and why.

## Snap to measured silence, not to word timings

Word-level timings from whisper are the right tool for *finding* a line and the
wrong tool for *placing the cut*. Two independent problems:

1. **They drift**, by up to a second on this footage.
2. **Whisper drops non-speech entirely** — laughter, a high-five, cards hitting
   the table. A "3.8s gap" between two tokens can be full of audible noise.

On this batch one boundary sat a full second *inside* a −29 dB speech burst
while the word timings showed it comfortably inside a gap. The fix is to scan
actual audio level across the candidate window:

```bash
python scripts/find_silence.py "<vod.mp4>" 10513.6 10516.9
```

It decodes the window once and reports RMS per 0.4s window, naming the quietest.
In that window the boundary sat inside a speech burst while the word timings
showed a comfortable 3.8s gap; the true minimum (−79 dB) is ~0.5s later.

**Do not measure by calling ffmpeg per window with `-ss` before `-i`.** That
seeks to a keyframe, so several adjacent requests collapse onto the same audio
and the readings are wrong by tens of dB — the first pass on this batch got
−37 dB and −72 dB for the same nominal timestamp, and picked a boundary off the
bad reading. `find_silence.py` decodes the range once to PCM for this reason.

Sometimes **there is no silence** — the two of them talk straight through the
hand-off. Two of four boundaries here had none. Cut on the sentence boundary
instead, ending on a completed thought, and accept that the delivered file ends
on a word rather than in a pause. That is fine; it is only a defect if it lands
mid-word.

## Measure keyframe spacing before promising precision

`SKILL.md` says stream-copy cuts can land "up to a GOP early". Measure the GOP —
do not assume it is small:

```bash
ffprobe -v error -read_intervals "<t-16>%+20" -select_streams v -skip_frame nokey \
  -show_entries frame=best_effort_timestamp_time -of csv=p=0 "<vod.mp4>"
```

This encode's keyframes were **5–6 seconds apart**, so a requested in-point
could be delivered up to ~6s early. That only ever *adds* lead-in, so the
requested line is always present — but it means sub-second tuning of an
in-point is wasted effort, and it can pull a clip's opening into the middle of
the previous sentence. If a frame-exact start genuinely matters, re-encode;
otherwise pick the target and verify what you actually got.

## Verify the delivered file, not the timecode

Because of the above, the requested start and the delivered start differ.
Transcribing the first 25s of each delivered clip is the check:

```bash
npx tsx scripts/shorts/transcribe.ts "Match VODs/01 - ….mp4" 0 25
```

That confirmed all five openings on this batch in one pass. Do the same at the
tail with `volumedetect` over the last 0.5s to confirm the clip ends in silence
or on a completed word.

## Failure modes

**Frame surveys mislead on talk-heavy footage.** Contact sheets were misread
twice here, both times in the same direction — reading "hands holding cards" as
cleanup when it was actually a mulligan. Game 10's start was placed ~2m15s late
as a result, and an inter-match boundary was put in the wrong place. The
transcript corrected both. On a produced broadcast frames are primary and audio
is corroboration; **on a player-driven stream that is inverted.**

**A board-occupancy metric does not find game boundaries.** Counting bright
pixels in the play area (cards against a dark mat) gave 0.16–0.45 fill with
between-game dips of the same magnitude as ordinary mid-game swings — hands and
arms over the mat swamp the signal. Abandoned in favour of reading the score
track. Do not rebuild it.

**Non-contiguous does not mean wrong.** A first pass made the five match VODs
tile the whole recording, which looked tidy and buried the deck choice under
seven minutes of deck building. The user's preference was the opposite.

**A "missing" export may have been a deliberate drop.** Game 10 here was
dropped as incomplete with the user's agreement, then later read as a failed
export. Record drops prominently in the manifest, and re-check the record
before re-cutting.
