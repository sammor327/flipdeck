# Worked example: C9 ARAM Game 2 (RQ Los Angeles, prepped 2026-10-18)

The first run of this skill. Numbers here are measured on that recording; use them as the shape to expect, not as
values to copy.

## The recording

| Angle | key | kind | file (local `F:\RQ-LA\C9 Aram - Game 2 (Nack, Yamato, Cas, Kangas, Prismat)\C9 Aram Game 2 Video ISO Files\`) |
|---|---|---|---|
| Overhead Cam | overhead | top | `C9 Game 2 - Overhead Cam.mp4` |
| Full Table Cam | table | wide | `C9 Game 2 - Cas\uf022Full Table Cam.mp4` (U+F022 where the ATEM wrote an illegal character; the Drive copy under `TEMP 1` is spelled `C9 Game 2 - Full Table Cam.mp4`) |
| Nack & Yamato Cam | nackyam | team A | `C9 Game 2 - Nack & Yamato Cam.mp4` |
| Prismat & Kangas Cam | priskan | team B | `C9 Game 2 - Prismat & Kangas Cam.mp4` |

All four: H.264 1920x1080 at 59.94, one ATEM session, start timecode `10:16:18;04`, 5230.058 s (87:10), ~40 GB each
on F:. Stems: lav-sync's `SYNCED LAVS\Game 2 - Yamato table\ISOLATED` wavs for Nack, Yamato, Prismat, Kangas and
Cas (host handheld), served from DriveFS's cache without touching the download quota (uploaded the day before).

## Who sits where (confirmed by Sam with an annotated table-cam frame)

Overhead: Nack & Yamato are the TOP team (A, green), Prismat & Kangas the BOTTOM team (B, blue). Table cam (host's
view): Nack is the white-haired player nearest the camera on the left, Yamato in the dark shirt and glasses behind
him, Kangas in the cap on the right nearer Cas, Prismat with the curls on the right nearest the camera. The first
guess had Nack and Yamato swapped: ask before writing names.

## Boxes (`project.json`)

Faces (187:173 holder crops, team cams): Nack `nackyam [640,108,480,444]`, Yamato `nackyam [860,58,480,444]`,
Prismat `priskan [1020,278,480,444]`, Kangas `priskan [560,108,480,444]`. Closeups (16:9 punch-ins): Cas `table
[640,70,640,360]` (3x), Nack `nackyam [400,60,960,540]`, Yamato `nackyam [620,10,960,540]`, Prismat `priskan
[780,230,960,540]`, Kangas `priskan [320,60,960,540]` (2x). Calibrated on six frames across the game with
`face_calib.py`; people lean 100-200 px over an hour, so the boxes centre the head at most times, not all.

## The clock

Setup 0-13:58 (lights, mics, the players arriving), show open 13:58 (Cas explains ARAM Mayhem: random legends 1 of
3, one shared 300-card deck, 2v2 to 11, three battlefields, augment rounds), mulligans 21:35-26:58, game 26:59-84:59
(Prismat & Kangas win 11-10), outro to 86:40, dead tail after. Augment rounds at 34:42 and 58:36. Legends: Nack
Irelia > Miss Fortune > Kha'Zix, Yamato Jax > Renekton > Rek'Sai, Prismat Lee Sin > Kai'Sa > Draven, Kangas Darius >
Ahri > Nasus.

## Transcripts

faster-whisper large-v3-turbo on the RTX 5070 Ti: 2-3 min per 87-min stem; 4,163 lines across five stems, 1,648
kept after the loudest-stem (8 dB) and near-duplicate passes. Five score pips were never said out loud and are
inferred from "we're at six" style lines later (CHECK markers): B to 3 at 44:30, A to 6 at 55:42, A to 7 at 58:30, B
to 6 at 61:38, B to 9 at 81:50. 81 events in `game.json` became 81 markers.

## Proxies and the PREP timeline

`make_proxies.py`: 960x540 NVENC cq 28, 59.94, two-channel AAC, timecode kept; the overhead took 416 s (12.6x real
time) and is 924 MB. `build_prep_xml.py` on this manifest: "87.2 min, 4 angles, 5 closeups (Cas, Nack, Yamato,
Prismat, Kangas), 9 audio tracks, 81 markers".

## Paths

Drive chain before the EDIT folder: 218 characters (`G:\Shared drives\TES-CONTENT\Live Streams + Events\2026\2026-09
Riftbound RQ Los Angeles\Footage\C9 Aram - Game 2 (...)\C9 Game 2 Audio Sources (Cleaned)\SYNCED LAVS\Game 2 - Yamato
table\`). With the short scheme the longest delivered path is 257 characters and nothing is over 259. Delivery:
`F:\RQ-LA\C9 Aram - Game 2 (...)\EDIT Auto 10-18` and the Drive twin under the table folder.
