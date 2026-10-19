# Gotchas

Each of these cost at least one render on 2026-10-12. The player-card
pipeline's list (`hero-social-card/references/gotchas.md`) also applies:
heredocs that will not parse, `py -3` not `python`, no `fs` under
`src/remotion/`, output folders are shared space.

## 1. The drive fills up

**Symptom:** a render dies with `ENOSPC: no space left on device, copyfile
... remotion-webpack-bundle-...`, possibly after hours of renders that worked.
**Cause:** Remotion's `bundle()` copies the whole `public/` folder into a new
`%TEMP%\remotion-webpack-bundle-*` folder on every call and never deletes it.
`public/` is 11 GB here. One afternoon left 395 copies, 153 GB, and 0 bytes
free.
**Fix (in place):** `scripts/players/bundle.ts` stages real copies of
`brand`, `players`, `deck-cards` and only the legend art files the cards use
(about 120 MB) into a fixed TEMP folder that is removed when the render
ends. Junctions were tried first and fail: the bundler recreates them as
directory symlinks, which Windows refuses without admin. Other pipelines
still copy the full folder; if the drive fills again, delete
`%TEMP%\remotion-webpack-bundle-*`, and keep PSD masters out of `public/`.

## 2. The video dies at 60% on a font

**Symptom:** `legendcard:video` stops partway with `A delayRender() "Loading
font Akzidenz-Grotesk Next ..." was called but not cleared after 28000ms`.
**Cause:** every render tab loads the brand fonts through `@remotion/fonts`,
which holds a delayRender until the file arrives. With eight tabs hammering
the static server, one stalled past the 28 s default. Stills never hit this
because they run one tab at a time.
**Fix (in place):** `renderMedia` runs with `concurrency: 6` and
`timeoutInMilliseconds: 120000`. If it recurs, drop concurrency further
before touching the fonts.

## 3. The wrong Master Yi

**Symptom:** a dot, crown or run portrait shows a legend's alternate art.
**Cause:** portraits were looked up by champion; Master Yi has two legends in
the Registry's portrait index, and the second overwrote the first.
**Fix (in place):** `portraitFor()` in `registry.ts` matches the full legend
name and falls back to the champion only for a row with no legend. The race
itself is by full legend name, so this cannot recur there; it can in the run
dots if an opponent's row has only a champion.

## 4. The head in the wrong place

**Symptom:** the legend's helmet sits off-centre or the figure is cropped
oddly on the race card.
**Cause:** `hero.focal` was taken from the wrong entry of `focal_points.json`
(entries are keyed by file stem, and some champions have two files), or the
default anchor does not suit the pose.
**Fix:** check the stem, then set `anchor` on the roster entry and re-render
`--card-only`. Both sizes follow the one anchor. A focal `cx` near 0.8 (the
head at the art's right edge, as on Kennen and Master Yi) will need
`anchor.x` around 600; the formula in SKILL.md step 1 says before a render.

Not every file has an entry: `Irelia_Base_Riftbound_Final` is missing from
`focal_points.json` (29 entries for 49 files). Downscale the art with the
ffmpeg in `node_modules/@remotion/compositor-win32-x64-msvc/` and read the
head off it (Irelia: cx 0.475, cy 0.17, head 0.11), then confirm on the
card. Pillow and sharp are not installed here.

## 5. Two pilots at once

**Symptom:** during a transition in the animation, the outgoing and incoming
pilots' faces overlap into a ghost.
**Cause:** the pilot handoff ran as a crossfade.
**Fix (in place):** the previous pilot steps down and out over frames 0 to
14, the next rises from below the frame over 14 to 40. The Swiss runs are
staggered the same way (0 to 10 out, 12 to 30 in) because their dots never
line up. Keep any new transition sequential, not simultaneous.

## 6. Crowded transitions overlap

Dropped cards cross the grid on their way down and arrivals pass over cards
already in place, so for a moment things overlap. That is the honest version
of "cards move" and reads clearly at speed. Sam has seen it and not objected;
if he does, departures first and arrivals after a clear row is the change.

## 7. The Write tool refuses a file a patch script touched

**Symptom:** `File has been modified since read` when writing a composition
with the Write tool after a Python patch edited it.
**Fix:** write the new file to the scratchpad and `cp` it over, or Read the
file first. Patches themselves go through small Python scripts (`py -3 -I`)
with an `assert a in s` per replacement, never long bash heredocs.

## 8. Check frames before the video

The video is about three minutes and 45 MB per render. `--frames=` renders
any frame of the animation as a PNG in twenty seconds. Every layout fault
found tonight was found in a frame, never in the video.
