---
name: tes-real-life-gameplay-auto-edit
description: >
  Auto-edit a prepped real-life TES Riftbound table game (the project.json + game.json + transcripts that
  tes-real-life-gameplay-videos produces) into two or three editor-ready cuts in the Game Knights style: decision
  on the team's camera, outcome on the overhead with a Sideways Studio igo2v2-style sidebar (team scores and pips,
  battlefields, last card played, event line), card fly-ins with a soft whoosh, score bumps with a pip, graded
  cameras, per-segment audio focus and dialogue levelling, optional music beds, slate; rendered MP4s (NVENC), a
  Premiere package per cut where every piece is a native clip (all angles cut on every segment, ProRes 4444 overlay
  strips with handles, card clips with keyframes, stems with levels, SFX, beds, markers), notes with timecodes,
  a README, language flags, and the YouTube package through tes-video-packaging. Use it whenever someone wants a
  multi-cam table game "cut", "auto-edited", "a first slice", "versions of the edit", "the overlay like Sideways
  Studio", "fly-ins on the gameplay", or asks for a Game Knights / Command Zone style gameplay episode. Not for
  vMix shows (f40-packaging, winning-point-slice), broadcast VODs (vod-slicing) or Shorts (tes-short-creation).
---

# TES Real Life Gameplay Auto Edit

In: a project folder from the prep skill (`project.json`, `game.json`, `transcripts/`, local ISOs and stems). Out:
`out/v1.mp4` .. plus an `EDIT <MM-DD>` delivery with a Premiere package per cut, notes, README and packaging, on
the local drive and on Drive. The cut is a first slice **for an editor**: everything it decides stays editable in
Premiere (native clips, handles, markers), and every judgement it could not verify is flagged, never hidden.

Read `references/game-knights-formula.md` first: it is the style target (The Command Zone's Game Knights / Extra
Turns, ported to Riftbound 2v2), and the three cuts below are how this pipeline gets as close to it as a one-day
shoot with no confessionals allows. Then `references/edit-style.md` (how the C9 cuts were built, with numbers),
`references/ss-2v2-overlay.md` (the sidebar geometry and look) and `references/premiere-package.md` (the track map,
handles, short names, verification). Scripts in `scripts/`; `project.json` is found through `$CUT_PROJECT`, beside
the JSON a script is given, or in the current folder. Run scripts with the project folder as the working directory.
Machine paths have this PC's defaults and environment overrides: `FLIPDECK_DIR` (brand fonts, TES logo, legend art),
`SS_IGO2V2_DIR` (the Sideways Studio igo2v2 mask webps), `FLYIN_LIB` (the Sideways Fly-In card library, `H:\Riftbound\nsideways-flyin`), `WHISPER_MODELS` (the faster-whisper model folder), `TES_MUSIC_DIR` (music beds; licensed tracks never
go in the repo, default `<project>/assets/music`), `STEMS_LOCAL_DIR` (where an XML should find the stems; otherwise
`<package>/stems`, `<package>/../stems`, then the manifest's `stems.local_dir`). Work pieces (`work/`) and the card glow
cache (`cache/cards`) are written beside the project, never beside the scripts.

## Rules that do not bend

- **The thread first.** Before writing a single segment, name the one question the edit keeps returning to (Game
  Knights lever 1). On C9 Game 2 it was "Nack & Yamato have the win on board at 10-7: does the gamble pay off?"
  Plant it early, return to it, pay it off, and say it in the notes. A cut without a thread is a VOD.
- **Decision, then outcome.** A team's deliberation is heard on that team's camera with the score bug; the play
  resolves on the overhead with the full sidebar. Full-table banter is skipped unless the teams are talking to each
  other. Cut dead air, shuffling, searching and silent tanking (the hosts of Game Knights do exactly that).
- **The score is the story.** Every point and every battlefield change shows on screen the moment it happens; a
  point nobody announced is a `score` event with `"check": true`, which becomes a CHECK marker and a README line.
- **Cards stay readable.** A named play flies in (left side first; on a team cam the side away from the players),
  holds, then parks in LAST PLAYED on the overhead so it stays visible; don't fly the same card again within 90 s;
  a card named but not in the Fly-In library is listed in the notes, never faked. (Sam's F40 card rules, 2026-10-18,
  adapted: a 10 s hold is the First 40 explanation norm; gameplay fly-ins hold 3.4-4.2 s then park.)
- **Show mocks before rendering.** `test_overlay.py` frames over real stills (an overhead with a fly-in mid-flight,
  a score bump, a camera shot with the bug, a faces frame) are looked at before any 45-minute render.
- **Editor first.** Nothing is baked that the editor might want to move: cams, overlay strips, cards, stems, SFX
  and beds are separate clips; strips carry 1.5 s handles; the MP4 is the preview, the XML is the edit.
- Copy rules: no em dashes anywhere, card names as printed, Drive links with `?usp=sharing`, no "DATA: RIFT REGISTRY".
- Nothing is published; the YouTube package is a draft for Sam.

## 1. Finish the game log and pick the beats

Read `transcripts/GAME.txt` end to end (not just the grep hits). Complete `game.json`: every named play as a `play`
event (`scripts/cards.py "name"` resolves the printing; battlefields are landscape and handled), every score with
`note` copy for the event line ("Prismat takes Treasure Hoard: first point, 0-1"), battlefield control and swaps,
legend changes, `note` events for the lines that frame the game. Then mark the beats on paper: format explained,
intros, picks, first point, every lead change, the decisive turn, the ending, outro; for each, which team's camera
carries the decision and where the outcome is seen. Timecodes to the half second come from `raw.py --words`.

## 2. Write the cuts (`cuts.py` -> `v1.json` ..)

Copy `scripts/cuts_template.py` into the project as `cuts.py`, replace the tables, run it. Three cuts have earned
their place (lengths from C9: 46 / 18 / 45 min out of a 58-min game):
- **V1 Broadcast**: the episode. Team cam for every decision, overhead + sidebar for every outcome, host on the
  wide for format, augments and the ending, slate up front, beds under the slate, cold open and outro.
- **V2 Tight**: decision then outcome and nothing else (the "what happened" cut): the sentence that commits and the
  shot that pays off, opposing team ducked to -13 dB, more fly-ins per minute.
- **V3 Faces**: the overhead stays up in SS webcam mode (the four holders are the live faces cut from the team
  cams) so a decision is heard and seen while the board is visible; team cams only for the biggest moments.
Each cut carries `short`, `name`, `blurb`, `audio`, `slate`, `highlights` (source in point -> why it is worth
watching; they become the "watch these first" list) and optional `music` cues (a cue's `file` is a bare track name,
found in `$TES_MUSIC_DIR`, the manifest's `music_dir` or `<project>/assets/music`; `cuts.py` itself needs nothing beside it). Segment rules, audio focus numbers,
the simultaneous-talk rewind rule and the music-bed rules are in `references/edit-style.md`.

## 3. Mocks, then renders

```bash
py -3.14 scripts/test_overlay.py game.json mocks/ --top <overhead frame> --cam <team cam frame> --wide <wide frame>
py -3.14 -X utf8 scripts/render_cut.py v1.json out/v1_raw.mp4        # NVENC 1080p, overlay piped from overlay.py
py -3.14 -X utf8 scripts/relevel.py work/v1 out/v1.mp4               # per-segment dialogue levelling, -14 LUFS, TP -1.9
py -3.14 -X utf8 scripts/add_music.py v1.json out/v1.mp4 out/v1_m.mp4 && mv out/v1_m.mp4 out/v1.mp4   # if the cut has beds
py -3.14 -X utf8 scripts/qc.py v1.json out/v1.mp4 qc/v1              # cut-frame sheet + per-segment levels: look at it
```
Render speed about real time per process; two at once with Premiere open was the safe limit (5 GB RAM free);
faces segments run at 0.4x while another render shares the CPU. `render_cut.py` writes pieces to `work/<cut>/` and
reuses them, so a changed segment re-renders alone (`--force` to redo all). Grade a frame before trusting a new
room: `references/edit-style.md` has the two filter chains and how they were checked.

## 4. The Premiere package

```bash
py -3.14 scripts/readme.py . v1 v2 v3                          # README.md (reads INFERRED.md if present)
py -3.14 -X utf8 scripts/package.py . v1 v2 v3 --drive         # export strips + cards + sfx + slate + beds, XML twins, notes, copy
py -3.14 scripts/language.py v1.json transcripts > finishing_v1.md   # language table for the notes (edit, then repackage)
py -3.14 scripts/verify.py "EDIT 10-18/V1/V1.prproj" "EDIT 10-18/V1/V1 F.xml"   # after a Premiere import
```
`export.py` writes the overlay as ProRes 4444 strips with 1.5 s handles (sidebar 412x1080 + event band 1508x116 +
one static top band on overhead segments, a 1920x150 score-bug strip on camera segments; full-frame ProRes was 106
Mbps and made 30 GB packages), the glow-baked card PNGs, the SFX, the slate and the beds under `a/`. `build_xml.py`
lays every angle cut on every segment (only the used one enabled; the overhead carries the 78.54% window transform),
the strips, the cards with Center + Scale keyframes, the stems with per-segment levels, SFX, beds, and markers (one
per segment, CHECK on inferred scores). Verified against Premiere Pro 2026 on 2026-10-18 with zero mismatches on
three cuts; the import flow and Premiere's storage facts are in `references/premiere-package.md`. Premiere holds a
project's `a/slate.png` open, so repackaging while a project is loaded fails on that file: close projects first.

## 5. Finish and package for YouTube

For the cut Sam picks: `language.py` table and the CHECK list appended to the notes (`finishing_<cut>.md`, which
`package.py` appends to `Vn NOTES.md`), beds if wanted (`add_music.py`; the song's quiet passages matter, see
edit-style), then `tes-video-packaging` with the cut's own clock for chapters (write `PACKAGING <cut>.md` in the
project folder; `package.py` copies it as `Vn PACKAGING.md`). Two hand edits the formula always wants and this
pipeline leaves to the editor: a 6 s cold-open tease before the slate (the biggest reaction, cut to black before the
result) and ending on the next-episode line if one was said after the sign-off.

## Report

What each cut is and how they differ, the proud timestamps on each cut's clock, lengths and loudness, what the
overlay shows, what was inferred (and marked CHECK), the Premiere track map and handles, where everything is (F: and
Drive), what was verified in Premiere and what was not, and what is left for the editor. Then write the memory.
