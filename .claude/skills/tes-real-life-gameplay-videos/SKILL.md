---
name: tes-real-life-gameplay-videos
description: >
  Prepare a real-life (physical table) TES Riftbound gameplay recording for an editor: survey the ATEM ISO angles
  and the synced lav stems from lav-sync, confirm who sits where, transcribe every mic on the GPU and attribute each
  line to its real speaker, scan the talk for card names and score calls, write the project manifest and the game
  log, make Premiere-attachable proxies of every angle, and build the PREP timeline: one Premiere XML with every angle
  stacked at 0, a CLOSEUP track per host and player (punch-ins the editor can razor and enable), every isolated stem
  on, raw lavs off, and a marker for every game event, delivered with short names that survive the Windows path limit
  on deep Drive folders. Use this whenever someone has a multi-camera table recording of Riftbound (ARAM, 2v2, 1v1,
  a C9 studio game, an RQ side event) and wants it "prepped for the editor", "synced up in Premiere", "proxied",
  "transcribed", "logged", or wants "closeups of the host and each player on their own tracks". It runs after
  lav-sync (the stems) and before tes-real-life-gameplay-auto-edit (the cuts). Not for vMix shows (First 40, The
  Winning Point), tournament broadcast VODs (vod-slicing), or Shorts.
---

# TES Real Life Gameplay Videos (prep for the editor)

In: the ISO angles of one table session and the `SYNCED LAVS\<table>` folder lav-sync delivered (ISOLATED stems,
README, LAV SYNC xml). Out: an `EDIT <MM-DD>` folder beside the footage (and its Drive twin) holding `project.json`,
`game.json`, the transcripts, proxies, and `PREP F.xml` / `PREP Drive.xml` / `PREP Proxy.xml`, plus a README. The
editor opens one timeline and has every camera, every closeup and every voice lined up at 0 with the game's beats
as markers. First run: C9 ARAM Game 2 (RQ Los Angeles, 2026-10-18), which is the worked example in `references/`.

Scripts live in `scripts/` (Python 3.14 with numpy/Pillow; `ffmpeg`/`ffprobe` on PATH; the GPU whisper venv at
`C:\Users\sammo\source\repos\sammor327\tes-media-library\.venv`). Every script that needs the manifest finds
`project.json` through `$CUT_PROJECT`, beside the JSON it was given, in the current folder, or beside itself.
Machine paths have this PC's defaults and environment overrides: `FLIPDECK_DIR` (brand fonts, TES logo, legend art),
`SS_IGO2V2_DIR` (the Sideways Studio igo2v2 mask webps), `FLYIN_LIB` (the Sideways Fly-In card library, `H:\Riftbound\nsideways-flyin`), `WHISPER_MODELS` (the faster-whisper model folder), `TES_MUSIC_DIR` (music beds; licensed tracks never
go in the repo, default `<project>/assets/music`), `STEMS_LOCAL_DIR` (where an XML should find the stems; otherwise
`<package>/stems`, `<package>/../stems`, then the manifest's `stems.local_dir`). Work pieces (`work/`) and the card glow
cache (`cache/cards`) are written beside the project, never beside the scripts.

## Rules that do not bend

- **Read big files from the local drive, never from `G:\`.** Drive's download quota is shared and runs out; RQ LA
  lives on `F:\RQ-LA`. Files uploaded from this PC the day before are usually still in Drive's cache (a 200 MB stem
  copied in 5 s with no `quotaExceeded` in `%LOCALAPPDATA%\Google\DriveFS\Logs\drive_fs.txt`), so check the log
  count before and after one test copy; if it grows, stop and work from the local copy.
- **Confirm who sits where with the operator before writing names on anything.** On C9 Game 2 the white-haired
  player nearest the table cam was Nack, not Yamato; Sam fixed it with an annotated frame. Make a table-cam frame,
  write your guess per seat, and ask. The lav stems are named by their audio, so a seating mistake only hurts
  closeups, holders and captions, but it hurts them everywhere.
- **Short names.** The Drive chain to a table folder is ~218 characters; Windows apps die at 260. The EDIT folder is
  `EDIT <MM-DD>` or `EDIT Auto <MM-DD>`, versions are `V1`.., files are `V1 F.xml`, `PREP F.xml`, assets under `a/`,
  transcripts under `tx/`, no file name over ~20 characters. `scripts/rename_short.py` converts an old-style tree.
- **Nothing is cut here.** The prep timeline is the whole recording; cutting is the auto-edit skill's job.
- **Never `rm -rf` a delivery folder**; scripts delete only what they wrote. Deleting Premiere's `Adobe Premiere Pro
  Auto-Save` / `Audio Previews` folders from a delivery is fine (os.remove + os.rmdir; PowerShell's Remove-Item is
  blocked on these paths).

## 1. Survey the footage

```bash
py -3.14 scripts/survey.py project.json survey/            # after step 2's skeleton, or pass a temporary manifest
```
`survey.py` prints codec, size, rate, start timecode and length per angle and writes a contact sheet per angle.
What to establish: one ATEM session = one start TC and one duration shared by every ISO (C9: `10:16:18;04`, 87.17
min, 59.94); which angle is the **top** (overhead board), the **wide** (host + whole table) and the **team** cams;
whether the ISO names carry illegal characters stored as U+F0xx (`C9 Game 2 - Cas\uf022Full Table Cam.mp4`: open it
from Python or PowerShell `-LiteralPath`, Git Bash cannot); and whether the recording starts before the game (C9:
14 min of setup, the show starts at 13:58, the game at 26:59).

## 2. Write `project.json`

Copy `references/project.example.json` and fill it: `title`, `short`, `fps`, `tc`, `duration`; `angles` (key,
`kind` top|wide|team, `team`, `short` 3-4 letters for proxy names, `label`, `local` and `drive` paths); `stems`
(`local_dir`, `drive_dir`, `files` per speaker: the lav-sync ISOLATED names); `speakers` (players then the host),
`host`; `teams` (`A` is the team at the TOP of the overhead, `B` the bottom, each with `name`, `short`, `players`);
`faces` (187:173 boxes, one per player, in the team cam: the SS holder windows) and `closeups` (16:9 boxes, one per
host and player: the punch-ins); `delivery.local` / `delivery.drive`; optional `grade`, `focus`, `hotwords`, `prompt`.

Calibrate the boxes: `py -3.14 scripts/face_calib.py project.json survey/faces` draws every box on a mid-game frame
and tiles the crops at six times. People lean; aim for the head centred with headroom at most times. C9 boxes:
faces 480x444 at 2.57x, closeups 960x540 (2x) on the team cams and 640x360 (3x) on the wide for the host.

## 3. Stems, transcripts, speaker attribution, card scan

Copy the ISOLATED stems locally (`<stems>/<Speaker>.wav` and `.mp3`), then on the GPU:

```bash
V=C:/Users/sammo/source/repos/sammor327/tes-media-library/.venv/Scripts/python.exe
PYTHONIOENCODING=utf-8 $V -X utf8 scripts/transcribe.py stems transcripts project.json   # large-v3-turbo, 2-3 min per 87-min stem
py -3.14 -X utf8 scripts/merge.py transcripts            # GAME.txt / GAME.json / DROPPED.txt
py -3.14 -X utf8 scripts/scan_cards.py transcripts/GAME.txt > transcripts/CARDS.txt
py -3.14 -X utf8 scripts/raw.py 37:00 38:00 transcripts [--words]   # every stem in a window, bleed flagged
```
Facts: whisper's console print needs `-X utf8` or it dies on a stray character; the ISOLATED stems still carry the
other mics at -25 to -35 dB and whisper transcribes that bleed, so `merge.py` keeps a line only on the stem that is
loudest in its window (8 dB rule) and then drops near-duplicate wordings; read `DROPPED.txt` when a line you need
seems missing. `raw.py --words` gives word times for exact cut points.

## 4. The game log (`game.json`)

Read `GAME.txt` end to end (an 87-minute table is ~1,600 kept lines). Write `game.json` from
`references/game.example.json`: players (legend, legend art from `flipdeck/public/players/legends`), teams,
battlefields, and events in source seconds: `play` (player, card printId from `scripts/cards.py "Card Name"`, a
`note` for the event line), `score` (team, points, note; add `"check": true` when nobody said the number out loud),
`bf` (control change or `name` swap), `legend` (augments), `note`. Every event becomes a prep-timeline marker and,
later, the overlay's state. Write `INFERRED.md` beside it: what was heard versus deduced, so the editor knows which
score pips to confirm on the table.

## 5. Proxies

```bash
py -3.14 scripts/make_proxies.py project.json          # <angles folder>/Proxies/<short>_Proxy.mp4
```
Quarter-size H.264 (NVENC, 960x540, cq 28), same frame rate and duration, two-channel AAC, the original start
timecode kept: about 12x real time (an 87-min angle in ~7 min, 600-900 MB). In Premiere: select the four master clips
> Proxy > Attach Proxies > pick these; Toggle Proxies switches the whole edit. `--test 60` makes a one-minute sample
first.

## 6. The PREP timeline

```bash
py -3.14 scripts/build_prep_xml.py project.json "EDIT 10-18/PREP F.xml" --game game.json --media local
py -3.14 scripts/build_prep_xml.py project.json "EDIT 10-18/PREP Drive.xml" --game game.json --media drive
py -3.14 scripts/build_prep_xml.py project.json "EDIT 10-18/PREP Proxy.xml" --game game.json --media proxy
```
Track layout: V1 the top angle (on), V2 the wide, V3.. the team cams (off); then `CLOSEUP <host>`, `CLOSEUP <player>`
per person (off): the angle with Basic Motion scale 1920/box width and the centre moved so the box fills the frame,
full length, so the editor razors and enables instead of keyframing; A1.. every ISOLATED stem on (mono), then every
raw synced lav off when the delivery folder still has them; one marker per game event. Timebase 60 drop-frame for
59.94. FCP Center is a fraction of the CLIP's own size (verified in Premiere 26 on 2026-10-17): the scripts already
do this; do not convert to sequence fractions.

Verify the import when the operator allows desktop control of Premiere (ask; it was allowed 10-17 and 10-18): New
Project > Browse > type the full path in 10-character chunks > Create > Ctrl+I > the XML > Ctrl+S, then
`py -3.14 scripts/verify.py "<prproj>" "<xml>"` decodes the saved project and diffs every clip, motion, level and
marker against the XML (zero mismatches on all three C9 cuts). `references/premiere-import.md` has Premiere's storage
conventions and the computer-use pitfalls. Without desktop control, say the import is unverified.

## 7. Deliver

`EDIT <MM-DD>/`: `README.md` from `references/README.template.md` (what each file is, who sits where, the marker list,
what was inferred), `project.json`,
`game.json`, `INFERRED.md`, `PREP F.xml`, `PREP Drive.xml`, `PREP Proxy.xml`, `tx/` (GAME.txt, DROPPED.txt, CARDS.txt,
per-stem JSON), `stems/` (local copy only; the Drive XML points at SYNCED LAVS), `tools/` (these scripts + the json).
Proxies stay beside the originals. Copy to Drive with robocopy from Python (`/E /Z /XD stems __pycache__`; a bash
`robocopy /E` mangles the slashes). Re-list both sides and compare counts. Then hand the folder to
`tes-real-life-gameplay-auto-edit`, which reads the same `project.json` and `game.json`.

## Report

Angles and what each covers, who sits where (confirmed by whom), the game's span on the source clock, transcript
line counts (kept/dropped), the events logged and which are inferred, proxy sizes, the three XMLs and whether the
import was verified, and the Drive path. Keep a task list; transcription, proxies and the Drive copy run in the
background.
