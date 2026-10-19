# Episode sources (Drive layout, who is who, sync and levels)

Measured on EP67 (recorded Tue 2026-10-14, the first episode delivered as a raw
vMix folder). Verify each point on a new episode instead of assuming it; the
notes say which ones changed between episodes before.

## Folder layout

`G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast\<yyyy>\<yyyy-mm-dd>_WP-EP<N>\`

| folder | holds | ours to write? |
|---|---|---|
| `VODS/VMIX VODS/` | MultiCorder recordings + `MultiCorder - Timeline - <stamp>.xml` + `logs/` | add `... - COMBINED.mp4` and `... - TRIMMED.mp4` |
| `VODS/TALENT VODS/` | each host's local recording + the tease | no |
| `PROJECT FILES/` | the editor's Premiere project (`WPEP<N>.prproj`, then `WPEP<N>_1.prproj` after Save As) | no |
| `FINALS/` | the editor's export `ep<N>.mp4` + audio-only `ep<N>_1.mp3` | add `ep<N>-AUTO-ASSEMBLY.mp4` |
| `Thumbnails/` | the editor's thumbnails | no |
| `SHORTS/` | our shorts + `TITLES-AND-DESCRIPTIONS.txt` | yes |
| root | `PACKAGING - WP EP<N>.md` | yes (others edit it too: diff first) |

Older episodes use other names (`Talent VODS`, `VMIX`, `FOOTAGE/TALENT VODS`,
`VODS/SHOW VODS`, the tease at the episode root); search the whole episode
folder when something isn't where this table says.

## vMix MultiCorder

Every input records separately and splits at exactly 1 hour
(`... - 00000.mp4`, `... - 00001.mp4`). The timeline XML shows the parts butt
within one frame, so a `-c copy` concat is seamless.

| file | content |
|---|---|
| `MultiCorder6 - Output 1` | **the program**: switched, mixed, 1920x1080 60 fps, about 31 Mbps. The only thing to join. |
| `MultiCorder7 - Output 2` | a constant 3-up |
| `MultiCorder8 - Output 3` | the slides layout |
| `MultiCorder1 - Call 6427885838` | Blevins's vMix Call (EP67: 640x360 video) |
| `MultiCorder2 - Call 8779027555` | Cas's call |
| `MultiCorder3 - Call 6487282718` | Charmer's call |

The call numbers are vMix call SLOTS, not people: on the EP67 bonus (10-15,
Cas and Charmer only) MultiCorder1 / 6427885838 was Charmer and MultiCorder2 /
8779027555 was Cas. Confirm who is on each with a frame of each call video (or
a 30 s transcription of its mic) every episode. A two-host show records only
two calls, and a recording under an hour is one part with nothing to join. The
call
audio is each person's own noise-gated mic on the program clock: the cleanest
speaker-attribution source there is. Extract audio only from both parts:

```bash
$FF -i "<part 00000>" -i "<part 00001>" -filter_complex "[0:a][1:a]concat=n=2:v=0:a=1" -c:a aac -b:a 128k "<B>/work/calls/call-<name>.m4a"
```

(or `-vn -c:a copy` per part and a concat-demuxer join).

## The raw program's shape

- About 2 min 40 s of off-air pre-show (EP67: Charmer explaining a Jarvan IV
  interaction, a Rengar rant, "button has been pressed"), then a spoken
  countdown "10 ... 1" (EP67 raw 2:43 to about 3:02).
- The pod starts right after "1" and opens with the cold intro, the hosts' bit
  before "It's The Winning Point, episode number N" (EP67: "Welcome to the
  new show, Between Two Beards"). The cold intro is often recorded quieter
  than the rest of the show (EP67: -30.6 LUFS against -24.9), so it gets its
  own gain.
- The sign-off ends "...for the whole Turn'em Sideways crew, I've been
  Blevins", sometimes with a tag ("We'll see you at the Pre-Rift"). Then a few
  seconds of silence and the recording stops.
- Sponsor read early (EP67: Endgame TCG at about 4:30, code TURN10, a paid
  read).
- vMix lower thirds and decklists are burned in. A wrong label (EP67: a Kennen
  list captioned "Momsky's Riven") survives into every output.

## Talent recordings (TALENT VODS)

The best camera angles: `Blev TWP <N>.mov` (640x360 60 fps on EP67),
`CHARM3R_<N>.mp4` (1080p60), `TWP Ep <N> Cas.mkv` (1080p30). They start about
140 to 150 s after vMix (EP67: Blevins +147.08, Charmer +140.56, Cas +142.04 s
in programTime = feedTime + offset).

Traps, all hit on EP67:
- Correlating a talent file against the PROGRAM mix gave wrong offsets for
  two of three hosts (r 0.04). Correlate each against that person's own call
  mic instead (`merge-activity.ts` does).
- Cas's local file is a mix with digital-silence stretches: never use talent
  audio for who-is-speaking envelopes. The call mics do that job.
- The call mics' speech levels differ about 8x (p95: Blevins 0.026, Charmer
  0.018, Cas 0.170). `build-podcast-short` gates at an absolute 0.02 and takes
  the loudest feed, so without normalization Cas wins every overlap and
  Charmer never gets a cut. `merge-activity.ts` normalizes every mic's p95 to
  0.15.

Faces, for checking frames: Cas wears a beanie and glasses, Charmer has the
Iron Man poster room, Blevins the Malmö Game Week cap.

## The tease

`TWP EP <N> Intro.mkv` (spellings vary: `TWP <N> Intro.mkv`, `TWP Ep <N>
Intro.mkv`, `INTRO`), a 1080p30 clip recorded separately (EP67: Cas to camera,
about 11 s, speech from 1.5 to 10.3 s): "What does the Radiance meta have in
store? And we finally discuss the Coco situation on this week's episode of...
The Winning Point." It is not in the program, the calls or the talent files.
Some episodes have none (EP66): the final then opens on the bed and logo card.
The editor puts it first and lands the bed's hit on its last word.

## Copying and speed

- vMix records on this PC: the same MultiCorder files (calls and Output 2
  included, which are sometimes left off the Drive) sit in
  `F:\Vmix Records\<session>\` (the bonus was `WP67-2`). Search there first;
  it is local disk, so no Drive reads at all.
- **Drive download quota.** On 10-15 every Drive read failed with "Invalid
  request code" (`.NET`: "Incorrect function") while listings still worked.
  `%LOCALAPPDATA%\Google\DriveFS\Logs\drive_fs.txt` showed 403
  `quotaExceeded` and Drive's own notice: "allow one day for the download
  quota to reset." Uploads still worked (separate quota), and our own uploads
  read back from the local cache. Anything only on the Drive (the talent
  cams) waits a day; cut the shorts from the call videos (1280x720 on the
  bonus) and re-render on the talent cams later.
- Drive for desktop streams reads at about 20 MB/s; copy every source local
  before envelope, transcription or render work.
- `node_modules/ffmpeg-static/ffmpeg.exe` is the full build (tile, drawtext,
  NVENC). The Remotion compositor's ffmpeg lacks filters; its ffprobe is fine.
- NVENC (RTX 5070 Ti here) encodes the full program at 3 to 5x real time. Keep
  ffmpeg's progress output off any pipe you capture (`-nostats -loglevel
  error`): through Node's spawnSync it cut EP67's trim to 1.6x.
