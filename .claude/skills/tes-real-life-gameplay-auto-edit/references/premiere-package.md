# The Premiere package: what `build_xml.py` writes, and what Premiere does with it

Verified in Premiere Pro 2026 on 2026-10-18: three XMLs (1,085 / 518 / 795 clips) imported with zero mismatches
against the saved projects (`verify.py <prproj> <xml>`): timing, in points, enabled flags, Basic Motion static
and keyframed, audio Level static and keyframed, frame rate, media folders and markers.

## Track map (bottom to top)

| Track | Content |
|---|---|
| V1 | the top angle, cut on every segment, enabled where used, Basic Motion scale 78.54 at (754, 540) = the SS game window |
| V2 | the wide, cut on every segment, enabled where used |
| V3.. | each team cam, cut on every segment, enabled where used |
| next | SIDEBAR strip (412x1080 ProRes 4444, alpha; faces cut has the live faces baked in) at (1714, 540), or the SCORE BUG strip (1920x150) at (960, 75) on camera segments |
| next | EVENT LINE band (1508x116 ProRes 4444) at (754, 1022) on overhead segments |
| next | TOP BAND still (`a/ov/top.png`, 1508x116) at (754, 58) on overhead segments |
| next two | CARDS left / right: glow PNGs (card + 40 px pad) with Center + Scale keyframes every 2 frames while moving: camera fly-ins hold at x 1600 (R) / 320 (L), y 538, scale 62.37; overhead fly-ins hold at (1338, 540) scale 40.4 (22.6 landscape... read from the PNG) then end at (1634, 636) scale 16.2 (the LAST PLAYED slot) |
| top | the slate still |
| A1.. | one mono track per isolated stem, cut on every segment, Audio Levels = the segment's focus gain |
| next pair | SFX stereo pair: whoosh at every fly-in start, pip at every score (Premiere merges the pair into one stereo track) |
| next pair | music beds when the cut has them, keyframed Audio Levels (dB -> linear) |
| markers | one per segment (name = the note, comment = angle + source range); CHECK markers on score events with `check` or "hold" in the note |

Overlay strips carry 1.5 s handles each side; `a/ov/index.json` records each strip's start so the XML in-point is
right. Everything references the originals with full handles, so any cut can be rolled.

## Short names (Windows path limit)

Deep Drive folders (218 characters before the EDIT folder on the RQ LA tree) leave ~40 characters for everything
below. Hence `EDIT Auto 10-18/V1/a/ov/s000.mov`: version folders `V1`.., files `V1.mp4`, `V1 F.xml`, `V1 Drive.xml`,
`V1 NOTES.md`, `V1 PACKAGING.md`, `V1 CHECK.txt`, `V1.prproj`, assets under `a/` (`ov/s000 b000 t000 top.png
index.json`, `cards/<id>.png`, `sfx/whoosh.wav pip.wav`, `music/bed.mp3`, `slate.png`), transcripts under `tx/`, tool
scripts under 15 characters. `rename_short.py <root> [--title "<long title>"] [--cuts "V1 Broadcast,V2 Tight"]` converts a tree in place (on Drive a rename is metadata, no
re-upload). Keep every path under ~250 characters and check with a walk before delivering.

## Two XML twins

`Vn F.xml` points at the ISOs on the local drive and the stems in `..\stems` (resolved in order: `$STEMS_LOCAL_DIR`,
`<pkg>\stems`, `<pkg>\..\stems`; the build fails loudly if a stem is missing, it never points at a temp folder).
`Vn Drive.xml` points at the Drive ISOs and the SYNCED LAVS originals. Both XMLs live in the package; the editor
imports the one for the machine they are on, into a NEW project (Premiere reuses media by name).

## Premiere facts the verifier relies on

- FCP XML Center is a fraction of the CLIP's own size; Premiere stores Position as a fraction of the SEQUENCE frame.
- Audio Level is stored as linear gain / 10^(15/20) (1.0 -> 0.1778, 0.35 -> 0.0622); audio Level keyframes carry
  no IsTimeVarying flag (video keyframes do).
- A disabled clip is `IsMuted`; a zero Start is omitted; an exploded stereo track pair comes back as one stereo
  track; sequence markers are stored twice (sequence + master clip) but shown once.
- Premiere holds `a/slate.png` (and the media it indexed) open while a project is loaded: repackaging a cut whose
  project is open fails with Access denied on the slate, and the folder cannot be renamed. Close projects first.

## Driving Premiere with computer use (when allowed)

Ask first (allowed 2026-10-17 and 10-18, declined once 10-16). New Project > Browse > type the full .prproj path
into File name in 10-character chunks (longer `type` strings go through the clipboard and can paste stale content)
> tick Skip import mode > Create > Ctrl+I > type the XML path > double-click > wait for "Media pending" to clear
> Ctrl+S. Import and Save go to the ACTIVE project (last focused panel), not the front Project tab. Discard a bad
import by closing without saving and recreating, never by deleting items. Then `verify.py` on the saved file; the
Program monitor lags a click behind and Effect Controls numbers are unreadable on the 5120-wide monitor, so the
saved project is the readout. A linked session can do this while the main session keeps working (that is how the
C9 cuts were verified).
