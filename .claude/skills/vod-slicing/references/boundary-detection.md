# Boundary Detection Reference

How to read a tournament broadcast's own overlay to find match boundaries and
tell complete matches from mid-series pickups. Written from the CN vs The World
playoffs batch (9h02m, 1280x720, 30fps, ~540 kb/s Twitch-style VOD).

## Contents
1. [Overlay anatomy](#overlay-anatomy)
2. [Finding regions on an unfamiliar broadcast](#finding-regions-on-an-unfamiliar-broadcast)
3. [The game-counter test](#the-game-counter-test)
4. [Typical segment structure](#typical-segment-structure)
5. [Choosing cut points](#choosing-cut-points)
6. [Failure modes](#failure-modes)
7. [Sideways Studio overhead-table layout](#sideways-studio-overhead-table-layout)

## Overlay anatomy

For the Riftbound "Sideways Showdown" layout at 1280x720 (these are the
`PRESETS` in `contact_sheet.py`):

| region | box (x0,y0,x1,y1) | carries |
|---|---|---|
| top player plate | `1100,138,1280,198` | name + battlefield/loadout line |
| bottom player plate | `1100,430,1280,490` | same, for the other seat |
| game counter chip | `958,4,1062,22` | `GAME n  mm:ss` and turn state |
| lower-third ticker | `240,632,780,712` | round name, coverage notes |
| play area | `0,0,945,632` | the board, free of overlay chrome |

The right rail also holds each player's legend splash art, and the bottom strip
carries sponsor rotations and the bracket schedule.

## Finding regions on an unfamiliar broadcast

Pull one mid-match frame, then crop candidate boxes and upscale them 3x so
small text is legible. `contact_sheet.py --region x,y,w,h` takes an explicit
crop, so this is a two-minute loop:

```bash
python contact_sheet.py --scan-dir scan/ --region 1100,138,180,60 \
  --start 1700 --end 1760 --step 15 --cols 4 --out probe.jpg
```

Look for four things, in this order of usefulness:

1. **A per-game counter.** Almost every competitive card/esports client shows
   one. It is the only signal that distinguishes "game 1 of a fresh match" from
   "we just joined game 3", and everything else is inference.
2. **Player name plates.** These change only between matches, which makes them
   the cheapest way to segment a whole VOD.
3. **A round/coverage ticker.** Often states explicitly when coverage is a
   secondary table.
4. **A match/round clock.** Useful corroboration; note it may count from the
   round start rather than the game start, so a large value at a mulligan is
   not by itself evidence of a pickup.

## The game-counter test

This is the core of the skill. Sample the chip across a candidate segment:

```bash
python contact_sheet.py --scan-dir scan/ --region chip \
  --start 4740 --end 5100 --step 60 --cols 8 --out chip.jpg
```

Read the first tile of the segment:

- `GAME 1` with a low clock → complete match, safe to cut.
- `GAME 2` or `GAME 3`, especially with a mid-game turn count and double-digit
  minutes elapsed → the broadcast joined mid-series. The audience never saw the
  earlier games.

On the reference batch this reclassified three of eight supplied timestamps:

| supplied timestamp | what the chip said | verdict |
|---|---|---|
| 1:22:35 | `GAME 3`, turn 11, 20:18 elapsed | pickup |
| 4:51:16 | `GAME 3`, turn 6, 09:22 elapsed | pickup |
| 5:06:52 | `GAME 3`, turn 4, 09:35 elapsed | pickup |

Both quarterfinals were pickups, so applying "complete matches only" left that
round with no coverage at all. **Surface that consequence before cutting** —
it changes the decision, and it is the user's call whether to ship the deciders
labelled as game 3.

Corroborating signals, weakest last:

- **Ticker text**: the 4:51 segment was labelled `BACKUP GAME: TINGTING VS LAO
  WAN` outright.
- **Duration**: 12–13 minutes against 45–90 minute siblings.
- **Loadout lines never changing**: a segment where both battlefield lines hold
  constant throughout is probably a single game, since players re-pick between
  games.

## Typical segment structure

Broadcasts are regular, which makes cut points predictable once you have seen
one cycle:

```
BE RIGHT BACK countdown  →  casters  →  bracket graphic
  →  player A decklist  →  player B decklist
  →  game client (GAME 1 mulligan)  →  … games …
  →  end-of-game client overlay  →  VICTORY card  →  casters
```

Not every match gets the full pre-roll. The show's opening match and fast
turnarounds go straight from casters into the client, so a decklist-based
in-point rule needs a fallback.

## Choosing cut points

**In:** the first decklist frame of the pre-match reveal. Where there is no
reveal, ~20–30s before the client appears, so the caster hand-off is included.
Starting on a break countdown reads as a mistake — check the actual first
frame.

**Out:** a few seconds past the deciding game's result. The end-of-game client
overlay runs for ~45s and is usually followed by a VICTORY card that makes a
clean closing frame. Cutting into a transition wipe reads as a mistake too.

Nail both edges at 1 fps rather than reasoning from the 15s scan:

```bash
python contact_sheet.py --video vod.mp4 --start 8250 --dur 25 \
  --step 1 --region full --cols 9 --out in-point.jpg
```

## Failure modes

**Pixel-signature matching does not work on stream VODs.** The first attempt
binarised the name-plate crops and compared them frame to frame with IoU. At
~400 kb/s the small text is too noisy: same-name frames scored ~0.5–0.6 and
different-name frames ~0.3, so no threshold separated them. Reading contact
sheets by eye was faster to build and far more accurate. Do not rebuild this.

**Integer overflow in a normaliser.** A `(pixel - lo) * 255 // (hi - lo)`
contrast stretch in `int16` silently wrapped negative and produced empty masks —
the arrays looked plausible (correct shape and dtype) while carrying no signal.
Use `int32` or float for any intermediate that multiplies 8-bit values.

**Supplied timestamps drift.** One timestamp landed on a caster desk segment
rather than the match; the corresponding game started ~40s later. Always
confirm a supplied timestamp against a frame before building on it.

**Player plates are not stable spellings.** One competitor's plate read
`PRISMATISM` for two games and `PRISMATICISM` afterwards; another read
`ROWAN WHITETHORN` in one round and just `ROWAN` in the final. Pick one per
player for the deliverables and say which, rather than mixing.

**Keyframe snapping.** Stream-copy cuts land on the nearest keyframe, up to a
GOP before the requested in-point — measure it rather than assuming (one source
had 5-6s keyframes). Verify what a clip actually opens on instead of trusting
the timecode: transcribing the first 25s of each delivered file is the check.
With deck-reveal padding that is invisible,
but it is worth stating rather than letting the user discover it.

**A board-occupancy metric does not find game boundaries.** Counting bright
pixels in the play area (cards against a dark mat) gave 0.16-0.45 fill, with
between-game dips no larger than ordinary mid-game swings — hands and arms over
the mat swamp the signal. Read the game/score overlay instead. Do not rebuild
this.

**Audio measured with `-ss` before `-i`, once per window, is wrong.** That form
seeks to a keyframe, so adjacent requests collapse onto the same audio: the
reference batch got -37 dB and -72 dB for the same nominal timestamp and picked
a cut point off the bad reading. Decode the range once to PCM and window it in
process — `scripts/find_silence.py` does this.

## Sideways Studio overhead-table layout

TES's own coverage on Sideways Studio (Gen.G Showdown Series, 2026-11-21/22,
two days of 7h25m and 11h12m, 1280x720, 30 fps). There is no game-client
overlay: an overhead table camera, a name plate and legend per player, win
dots, and a green round-clock box. What worked:

- **Survey:** crop strips of the name plates, the legends and the round clock
  every 180 s (`work/strip.py` in the Gen.G batch folder). One strip sheet
  per day gives the whole running order.
- **"Match on air" detector:** the green round-clock box. It shows only while a
  feature table is live (`work/runs.py`).
- **In-point:** the VS card, found by template correlation (`work/vs.py`). It
  misses VS cards drawn in other colours, so look at 10 s sheets for the gaps.
- **Pickups:** a table the broadcast joined mid-series has win dots already lit
  when the plates first appear.
- **Out-point:** every match ends caster desk, then a sponsor slate, a sale
  bumper or the BRB screen. Cut just before that.
- **Keyframes every 6 s.** Stream copy snaps an in-point back to the keyframe
  before it; when that would open on a standings page, push the in-point
  past the next keyframe instead.
- **Scan timing.** A `fps=1/15` scan (`scan_vod.py`) takes the middle of each
  bucket: frame N shows t = (N-1) x 15 + 7.5 s. Before the scripts were
  fixed this put every read-off time 7.5 s early.
