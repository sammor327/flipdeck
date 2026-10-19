# <Title> (prepped <YYYY-MM-DD>)

One timeline, every camera and every voice lined up at 0, the game's beats as markers. Nothing is cut.

## Open it

| Where you are | Import this into a NEW Premiere project (File > Import) |
|---|---|
| This PC, originals on <local drive> | `PREP F.xml` |
| Any PC with Drive | `PREP Drive.xml` (reads the ISOs and SYNCED LAVS from Drive: slow the first time) |
| Offline / laptop | `PREP Proxy.xml` (the 960x540 proxies in `<ISO folder>\Proxies`; relink to the originals before export) |

Proxies for the originals: select the four master clips > Proxy > Attach Proxies > `Proxies\<ANG>_Proxy.mp4`.

## Tracks (bottom to top)

V1 <top angle> (on, the board), V2 <wide> (off), V3.. <team cams> (off); then CLOSEUP <host>, CLOSEUP <player>..
(off): the same cameras punched in on one person for the whole recording. Razor and enable a closeup where you
want a single; move it in Effect Controls if the person leaned. A1.. one isolated lav per voice (on), then the raw
synced lavs (off, only if you need the room). Markers: one per game event, the inferred ones say CHECK.

## Who sits where

<Angle>: <names left to right>. <Overhead>: <team A> at the top, <team B> at the bottom.

## The clock (source time)

Show opens <mm:ss>, game <mm:ss> to <mm:ss> (<winner> <score>), outro to <mm:ss>. Augments / format beats: ...

## What was inferred

<Score pips or battlefield changes nobody said out loud, with the line that implies them; see INFERRED.md.>

## Files

`project.json` (angles, stems, seats, boxes), `game.json` (every event), `INFERRED.md`, `tx/` (GAME.txt the
attributed transcript, DROPPED.txt what was dropped as bleed, CARDS.txt card mentions, per-stem JSON with word
times), `tools/` (the scripts that built this, for re-runs), `stems/` (local copy only).
