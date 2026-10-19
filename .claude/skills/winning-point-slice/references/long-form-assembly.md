# Long-form assembly (the editor's build, measured)

`scripts/wp/wp-final.ts` rebuilds the editor's Premiere final from the raw
program. Every constant in it was read from the EP67 project
(`PROJECT FILES/WPEP67_1.prproj`) and checked against the editor's export
(`FINALS/ep67.mp4`). On EP67 the planner landed every event within 0.1 s of the
editor's and the intro and outro audio within about 1 dB; the full build ran
0.03 s shorter than the editor's export, sat 0.085 to 0.106 s ahead of it at
every point across the hour (r 0.96 to 0.98), and matched its loudness
(-17.8 LUFS integrated).

## Contents
1. The build, in final-clock order
2. What `plan` detects, and how
3. Assets
4. Checking a build before the full render
5. Watching FINALS for the editor's export
6. Aligning and retiming against the editor's final
7. When the template changes: re-measuring from the project

## 1. The build

Times relative to T, the first stinger (EP67: T = 6.87 s). P0 = T + 3.37 is
where the program starts.

| element | when | detail |
|---|---|---|
| tease | 0 to P0 | `TWP EP <N> Intro.mkv` from 0.33 s before its first word; Motion scale 129%, centre (845, 540), so punched in and shifted left; gained to -19.4 LUFS |
| bug | 0 to T+0.32 | `Logo.png` at 65%, top-left (151, 136) |
| frame | 0 to T+0.82 | `Frame.png` full frame |
| stinger 1 | T, 1 s | `Transition.mov` (gold wipe, logo panel slide, dark wipe; alpha) |
| intro bed | T, 12.43 s | `ES_Falling (Instrumental Version)` from 0. Its big hit is 2.00 s in and lands 0.26 s before the tease's speech ends, on "...The Winning **Point**". Level keyframes: 0 s -2.4 dB, 0.67 s -6.1, 7.58 s -4.5, 10.67 s -45.5 |
| logo card | T+0.32 to P0+0.12 | `BG.png` + `Frame.png` + `Logo.png` at 200%, top-left (646, 409) |
| stinger 2 | T+2.80, 1 s | `Transition.mov` |
| program | P0 to stinger 3 + 1.86 | raw from the cut-in (0.35 s before the first word after the countdown's "1"). Cold intro (cut-in to the first pause 10 to 14 s in) and the body are each gained to -17.8 LUFS (EP67: +12.8 and +7.1 dB; the editor used +12 and +5 with Essential Sound) |
| outro bed | from "turn" in "for the whole Turn'em Sideways crew" to the end | `ES_Falling` from 0, keyframes 0 s -21.2 dB, 2.06 s -15.3, 3.54 s -5.2, then held; 0.5 s tail fade |
| stinger 3 | 0.2 s after the last spoken word | `Transition.mov` |
| credits | stinger 3 + 0.49 s, for 14.61 s | `BG.png` + `Frame.png`, then `credits.png` (the members list) fading in 0.8 s later |

Without a tease, T = 0: the bed and stinger open the episode and the logo card
leads into the cold intro (the EP66 shape).

Output: 1920x1080 at 60 fps (the program's rate; the editor's sequence was
59.94, which drifts about 0.1 s over the hour against our build), h264_nvenc
VBR CQ 20 around 16 Mbps (the editor's export is about 16.6 Mbps), AAC 320k,
a gentle -1 dB limiter, faststart. The trim is the program alone from the
cut-in to the program end, CQ 17 with audio copied untouched.

## 2. What `plan` detects

- **Cut-in.** The first Whisper "1" with a "2" and "3" just before it in the
  first 15 minutes. Whisper's countdown times are synthetic, so the audio
  decides: the last silence of 0.3 s or more that ends before the next word,
  cut 0.35 s before that silence ends. (EP67: "1" at 181.30 to 182.25 s,
  silence to 183.50, cut-in 183.19; the editor's 183.15.)
- **Outro bed.** The last "whole" followed by "turn..." or "term...", at that
  word's start. Fallback: 1.5 s before "...been Blevins", with a NOTE.
- **Last word.** The first 1.5 s silence that starts more than 1 s after the
  outro bed.
- **Tease timing.** Speech onset and end from the tease's own energy
  envelope (not Whisper; Whisper put Cas's first word 1.2 s early).
- **Gains.** EBU R128 integrated loudness of the cold intro and the body.

**Overrides** for shows without the usual shape: `plan ... --cut-in <raw sec>`
and `--bed-out <raw sec>` skip the countdown and sign-off detection (each logs a
NOTE). The EP67 bonus (10-15) had no countdown (the program audio came up 13 s
in, mid-banter) and Cas signed off instead of Blevins ("So let us know and
we'll see you on the next episode of the Winning Point"). It cut in at the dip
before "Welcome to the bonus episode" (find it with a 20 ms energy read, then
transcribe 3 s from the candidate to prove the first word is clean) and
brought the bed in on "So let us know", about 4 s before the last word, like
the "Turn'em Sideways crew" line.

Silence is relative: the threshold is halfway between the 10th and 90th
percentile of the window's 50 ms energies. That works on the noise-gated
program (true digital zero between lines); an ungated program would still work,
less sharply.

## 3. Assets (`scripts/wp/assets/`)

Copied 2026-10-15 from `Resources/Old/Working Project/Copied_TheWinningPoint-WIP/`
on the show's Drive (Sam was reorganizing `Resources/` that day into
`Project Template/`, so the Drive path may move again; the local copies are the
ones the script uses).

| file | what |
|---|---|
| `BG.png` | 1920x1080 navy pattern |
| `Frame.png` | 1920x1080 gold frame, alpha |
| `Logo.png` | 298x131 WP logo, alpha |
| `Transition.mov` | 1 s 60 fps QuickTime Animation stinger with alpha (275 MB) |
| `ES_Falling (Instrumental Version) - SRA_001.mp3` | the intro/outro bed (Epidemic Sound) |
| `credits.png` | the "Special Thanks to our YouTube Members" card as of EP67's final |

`credits.png` goes stale as members change. The editor builds it from
Premiere text layers; refresh ours from a clean frame of the editor's latest
credits card (about 8 s before the end of their export).

## 4. Checking a build before the full render

Render the two windows (`--from 0 --to 30`, `--from <end - 40>`, about 10 s
each) and check:

- Frame strip at 5 fps across 5 to 11 s and across the outro stinger
  (`$FF -ss <t> -t 5.4 -i <mp4> -vf "fps=5,scale=320:180,tile=9x3" -frames:v 1 strip.jpg`).
  Read it: tease with bug and frame, gold wipe, logo card, dark wipe, the
  3-up; at the end, the hosts' waves, the wipe, a bare navy card, then the
  names.
- The front: the first program word is the first word after "1" and no part
  of "1" is audible (extract 2 s around P0 and transcribe it).
- Levels: `ebur128` on the cold-intro stretch and a body stretch should both
  read about -18 LUFS (the cold intro reads louder because the bed is under
  it); the credits' bed alone about -16.5 LUFS.
- If an editor's final for this episode already exists, compare 0.5 s RMS
  envelopes of the two windows; EP67 matched within about 1 dB on average.

## 5. Watching FINALS

The editor's Media Encoder writes straight into `FINALS/`: first a 24-byte
`ep<N>.mp4` placeholder beside `.m4v`, `.aac` and `.tmp` parts, then the real
file, then `ep<N>_1.mp3` a minute later. A watcher that only waits for a
stable mp4 fires on the placeholder. Wait until the parts are gone and the mp4
is over 1 GB and steady:

```bash
F="<episode>/FINALS"; end=$(( $(date +%s) + 3000 )); prev=""; stable=0
while [ $(date +%s) -lt $end ]; do
  temps=$(ls "$F" 2>/dev/null | grep -ciE '\.(tmp|m4v|aac)$')
  cur=$(ls -l "$F"/*.mp4 2>/dev/null | awk '$5>1000000000{print $5, $NF}')
  if [ -n "$cur" ] && [ "$temps" = 0 ] && [ "$cur" = "$prev" ]; then stable=$((stable+1)); else stable=0; fi
  [ $stable -ge 3 ] && { echo DONE; ls -la "$F"; exit 0; }
  prev="$cur"; sleep 20
done; echo TIMEOUT; ls -la "$F"
```

Run it with `run_in_background`; skip our own `-AUTO-ASSEMBLY` file if it is
already there (match the editor's name, `ep<N>.mp4`).

## 6. Aligning and retiming

```bash
$FF -i "<FINALS>/ep<N>_1.mp3" -ac 1 -ar 8000 -f s16le final-8k.pcm
$FF -i "<B>/ep<N>.mp4" -vn -ac 1 -ar 8000 -f s16le raw-8k.pcm
node scripts/wp/align-final.js raw-8k.pcm final-8k.pcm <rawToFinal> 40 <chapter raw times...>
```

Each line prints raw -> final, the offset and r. EP67: -172.84 s at every
chapter with r 0.98 to 0.997 (the first point, under the intro bed, scores
lower at 0.51 and is still right). A step in the offset between two chapters
means the editor cut something out between them: retime each side separately.
If the offset differs from the plan's `rawToFinal` by more than 0.5 s, shift the
package:

```bash
node scripts/wp/retime-package.js "<package.md>" "<package-retimed.md>" <deltaSec>
```

It prints every change. Then diff the Drive copy against what you last wrote
before replacing it.

## 7. Re-measuring from the project

If a final stops matching the build (new intro, different bed, moved logo),
re-read the editor's latest project. A `.prproj` is gzipped XML;
`scripts/wp/prproj-timeline.js` reads it directly:

```bash
node scripts/wp/prproj-timeline.js "<PROJECT FILES>/WPEP<N>_1.prproj"            # list sequences
node scripts/wp/prproj-timeline.js "<PROJECT FILES>/WPEP<N>_1.prproj" ep<N>       # every track item with #ObjectID
node scripts/wp/prproj-timeline.js "<PROJECT FILES>/WPEP<N>_1.prproj" --params <id>...   # Motion and audio Level keyframes
```

Items with a numeric "media" name (EP67: `1196574294`) are Premiere text
graphics; their content can't be read here, so use a frame of the export.
Position is normalized (multiply by 1920 and 1080); the top-left of a scaled
layer is centre minus half its scaled size. Level 0.1778 is 0 dB. Copy new
assets into `scripts/wp/assets/` and update the constants block at the top of
`wp-final.ts`, then re-run section 4's checks against the editor's export.
