---
name: lav-sync
description: >
  Sync a table's lavalier recorders (timecode-less 32-bit float recorders that
  write 30-minute chunks) to an ATEM ISO camera recording and deliver
  Premiere-ready audio: one continuous file per recorder run, one SYNCED file
  per lav cut to the cam's exact extent with a BWF start timecode, an ISOLATED
  stem per lav with everybody else's bleed ducked (owner-wins automix), an
  automix sum, a README that explains the files, and an FCP7 XML sequence with
  every cam angle and every synced lav sitting at 0. Measures the sync
  (envelope coarse correlation, 48 kHz fine correlation, robust fit per
  recorder run, a piecewise warp through every measured window) instead of
  trusting any clock. Use this
  whenever someone asks to sync, line up, label or stitch lav recordings,
  "32Float" recorder chunks, or an "Audio Sources"/"LAV ONLY"/"LAVS" folder to
  table cams or ISO footage, to clean other players' bleed off the lavs, to
  figure out which recorder chunk belongs to which game, or to rebuild the
  SYNCED LAVS folder for an event (RQ Los Angeles C9 ARAM and 2v2 Gameplay were
  done this way). Not for vMix call-mic sync (winning-point-slice) or for
  cutting the footage (vod-slicing).
---

# Lav sync

In: a folder of recorder chunks (`YYYYMMDD_HHMM_NNNN_32Float.wav`) plus the ATEM
ISO files of the session(s) they belong to. Out: a `SYNCED LAVS` folder beside
the sources with, per ATEM session, the SYNCED / ISOLATED / automix WAVs (+ MP3
copies), `README.txt`, `premiere_spec.json`, `sync_report.json` and
`<title>.xml`, plus one `continuous` file per recorder run, plus a
`WHICH ... IS WHICH.txt` at the root when there is more than one session.

Everything is measured. The recorders have no timecode and their clocks are
set by hand; the ATEM's timecode is its own clock. Nothing here assumes they
agree, and the README states what was measured.

## Scripts (`scripts/`, Python 3.11: numpy, scipy, soundfile, soxr; ffmpeg/ffprobe on PATH)

| step | script | what it does |
|---|---|---|
| 1 | `survey.py <lavs root> <manifest.json> [--names LAV1=Jimmy ...]` | lists every chunk (clock, take, length, header, format), groups gapless runs, writes the manifest skeleton |
| 2 | `ffmpeg -i <ISO.mp4> -vn -map 0:a:0 -c:a pcm_f32le -ar 48000 ref.wav` | the reference: the cam's own audio track |
| 2b | `probe_mics.py <ATEM wav> <ref wav> [minutes]` | optional: what an ATEM MIC/CAM audio input carries and its lag to the reference |
| 3 | (edit the manifest) | ref, table, tc, fps, date, title, people, cams, host, dest, notes |
| 4 | `align.py <manifest> <work dir> [lav ...]` | measures every chunk against the reference; `--refit` recomputes the fit from stored windows |
| 5 | `render_sync.py <manifest> <work> <out> [--continuous-dir D \| --skip-continuous] [--no-knots]` | continuous + SYNCED files (piecewise warp through the measured windows), `sync_report.json` |
| 5b | `render_host.py <manifest> <out>` | the host handheld (an ATEM MIC track) on the cam clock, if the manifest has a host |
| 6 | `automix.py <out> <time_ref> <desc> name=path ...` | ISOLATED stems + `ALL LAVS - SYNCED - automix sum` |
| 6b | `hostfilter.py <out> <host name> <players,comma,separated> <time_ref> <desc>` | host handheld only: rewrites the host's ISOLATED stem; lower of a bleed-predicting threshold gate (couplings measured from the recording, 10 dB threshold, 3 dB/dB slope) and owner-wins, every level peak-held 80 ms (owner-wins alone leaves 5-15 dB of the players on a handheld) |
| 6c | `sum_stems.py <out> <time_ref> <desc>` | re-sum every ISOLATED stem into `ALL LAVS - SYNCED - automix sum` after 6b (peak-normalised to 0.99) |
| 6d | `measure_bleed.py <out> <host name> <players>` | host handheld only: how much of each player is left on the raw and ISOLATED handheld |
| 6e | `measure_all.py <out> <names,comma,separated (players then host)>` | the raw>isolated bleed matrix for every pair of tracks; the ISOLATED column should read -25 dB or lower on median |
| 9 | `build_variants.py <manifest> <label> <out> <dest> <host name> <host atem wav> <host shift samples>` then `verify_variants.py <dest> <ref> <host atem wav>` | when an edit already exists on the raw chunks: one ISOLATED file per original chunk with the original's sample count, in two layouts (A keeps each chunk's start, B assumes chunks dropped at the cam start) plus a host drop-in for the ATEM WAV, for Replace Footage in Premiere |
| 7 | `pad_fix.py <out> <ref> <time_ref> <desc>` | automix outputs padded to the exact reference length |
| 8 | `make_delivery.py <manifest> <out>` | `premiere_spec.json` + `README.txt` pointing at the final Drive paths |
| 9 | `build_xml.py <out>/premiere_spec.json "<out>/<title>.xml"` | FCP7 xmeml v5 sequence, everything at 0 |
| 10 | `verify_sync.py <out> <ref>` | every SYNCED file vs the reference on the wearer's own loudest windows, and each MP3 vs its WAV |
| all | `run_pipeline.py <manifest> <work> <out> [--continuous-dir D \| --skip-continuous] [--steps ...] [--force]` | steps 4-10 in order, re-runnable |

Then `robocopy "<out>" "<dest>" /E /Z /R:2 /W:5 /XF _*` (and the continuous folder) to Drive;
`/XF _*` leaves the `_automix_gains.npy` debug dump behind.

`references/` holds the C9 ARAM manifests (`make_manifest_c9_example.py`,
`manifest_c9_game1_example.json`) and the 2v2 Part 2 manifest as worked examples.

## The flow

1. **Survey the recorders.** Run `survey.py` on the LAVS root. Read what it
   prints: which recorder folders exist (the folder names usually say who wore
   it: `LAV1-JIMMY`, `LAV3 - Nack Mic`), how many chunks, how many runs per
   recorder, full vs short chunks. A recorder run = chunks with consecutive
   take numbers whose clock stamps step by 30 min after a full-length chunk;
   a short chunk ends a run. Chunks that are not `..._32Float.wav` are listed
   and left out (the C9 folders had a `MIC WARNING DON'T USE THIS ONE.wav`).
   Check the sources are local first: Drive's download quota is shared and ran
   out on 2026-10-15 and 10-16 (grep `%LOCALAPPDATA%\Google\DriveFS\Logs\drive_fs.txt`
   for `quotaExceeded`); uncached Drive files stream at about 54 MB/s. RQ LA
   lives on `F:\RQ-LA` (and `D:\ORGANIZED`), and the 2v2 recorder chunks were
   ONLY there (the Drive LAV folders were empty).
2. **Survey the cams.** `ffprobe -show_entries format=duration:stream_tags=timecode`
   on every ISO mp4. One ATEM session = one start TC + one duration shared by
   all its ISOs; list every session of the day (the 2v2 day had four, two of
   them filed under the wrong folder). Pick the reference per session: the ISO
   whose audio is the program mix and whose picture the editor will cut from
   (the overhead / full table cam). Check once that the ISOs' audio tracks are
   identical (they were, to 0.00 ms, on both RQ LA days: the ATEM writes the
   program mix into every ISO and the "Audio (n).mp4" files are copies).
3. **Extract the reference audio** with ffmpeg (step 2 above). It reads only
   the audio region: a 52 GB ISO took about a minute from a local SSD, a 6 GB
   one 7 s. Keep the ref WAV in the work dir; it is read by align, render,
   pad and verify.
4. **Write the manifest**, one per ATEM session, from the skeleton:
   - `ref`: the ref WAV. `tc`: the cam's first-frame TC exactly as ffprobe
     prints it (`10:48:48;02`). `fps`: 59.94. `date`: the recording date.
   - `table` (one line), `title` (becomes the XML and README name), `people`
     (who hosts on what, who wears which lav).
   - `cams`: every ISO angle, the reference first and `enabled: true`, the
     others `enabled: false`; `path` = the final Drive path, `probe` = a local
     copy to ffprobe when Drive must not be read.
   - `host`: `null`, or `{name, atem_wav, channel, lag_ms}` for a host handheld
     recorded by the ATEM (lag measured with `probe_mics.py`; C9 MIC WAVs sat
     +0.25 to +0.31 ms behind the ISO audio).
   - `dest`: the Drive folder the files will live in. `notes`: README lines.
   - `lavs`: from the survey. Give each extra run a `group_labels` entry that
     says what it is ("Pastry - after recorder restart at 05-34",
     "Yamato - soundcheck at recorder 00-38 (not on cam)").
   When several sessions share one recorder run, the lavs block is the same in
   every manifest; only ref / tc / title / cams / dest change.
5. **Align.** `align.py` prints, per chunk, the coarse offset with its z-score
   against the next-best peak, how many fine windows were confident, and
   after the fit the per-chunk mean residual and anchor. Read it:
   - A chunk on the reference: z well above z2 (12-39 vs 4-10), most windows
     confident, mean residual within a few tenths of a ms. A chunk off the
     reference: z about equal to z2 (3-4), `0/n good`. A chunk that only
     partly overlaps may have a weak coarse peak but still 2-5 good windows.
   - Drift about 1 ppm (C9 day: +1.0; 2v2 day: -1.3 against a different
     ATEM clock). Tens of ppm or a slope that differs between lavs on the same
     reference means a wrong group or a bad window; look at the windows.
   - Per-chunk residual steps of 1 ms or more with the other recorders NOT
     showing the same pattern: that recorder's run is not gapless there;
     split the group. The same pattern on every recorder is the ATEM's clock
     wandering (±0.4 ms over 105 min on the 2v2 day); the knot warp follows it.
   - `--refit` redoes only the fit from the stored windows (seconds).
6. **Render.** `render_sync.py` writes the continuous files (recorder clock,
   butt-joined) and the SYNCED files: the run warped piecewise-linearly through
   every window align.py kept (knots about 150 s apart, each good to 0.01-0.03
   ms), group slope before the first and after the last knot, cut to the cam's
   extent. One anchor per 30-min chunk was not enough on the 2v2 day: the ATEM
   wandered 0.3 ms within a chunk and the verify medians came out at 0.1-0.2
   ms; the knots bring them under 0.1 ms. `--no-knots` falls back to per-chunk
   anchors (used automatically when a run has fewer than 3 knots). With several sessions on one recorder run, write the
   continuous files once with `--continuous-dir` and `--skip-continuous` for
   the other sessions. Then `render_host.py` if there is a host.
7. **Automix, host filter, pad.** `run_pipeline.py` feeds every SYNCED file
   (lavs + host) to `automix.py`; the host must be a track so the host's lines
   have an owner. With a host, `hostfilter.py` then rewrites the host's
   ISOLATED stem: a handheld hears the players only 9-20 dB under their own
   lavs, so owner-wins leaves 5-15 dB of them; the filter predicts the bleed
   from the four lav signals (couplings measured from the recording) and opens
   the handheld only for voice the lavs do not explain; `sum_stems.py` then
   re-sums the automix sum from the rewritten stems and `measure_bleed.py`
   prints what is left on the handheld. `measure_all.py` (the `bleed` step)
   prints the raw vs ISOLATED bleed matrix for every pair of tracks. (The host
   scripts were written for the C9 delivery; the 2v2 day had no host.) `pad_fix.py` brings the automix outputs (whole 10 ms frames) to the
   exact length.
8. **Delivery files + XML.** `make_delivery.py` then `build_xml.py`. Open the
   XML text once: `pathurl`s must be the Drive paths, the sequence duration
   the cam's frame count. The XML layout is what Premiere Pro 2026 accepted on
   2026-10-17 (see "Premiere import facts"): ISOLATED stems on top and ON, raw
   SYNCED tracks below and OFF, automix sum OFF, cams video-only.
9. **Verify.** `verify_sync.py` reports, per SYNCED file, the median and max
   lag against the reference on the wearer's own seven loudest windows, and
   the MP3 decoded against its WAV. Expect `len=OK`, median under 0.1 ms, max
   under 0.5 ms on most files, MP3 lag 0.000 ms with a length difference of
   0 or +1152 samples (encoder padding, harmless). Bleed windows can show as 3-20 ms outliers on
   one window; a median off by milliseconds means the sync is wrong.
10. **Copy to Drive** with robocopy, then re-list the destination and compare
    file counts and sizes. Write a root `WHICH ... IS WHICH.txt` when there is
    more than one session, saying which recorder clock range maps to which
    cam session and why (the coarse offsets prove it).

## Picking the host mic (learned the hard way on C9 Game 1)

Never choose the host's ATEM MIC input by its correlation with the program mix. On the Pastry table the input that
correlated with the cam (MIC 1) was a table mic carrying nothing but the players' bleed (its level matched the
lavs' prediction within 3 dB all game), while the real handheld (MIC 2) had been left out of the ATEM mix and
looked like noise. Test every candidate with `hostfilter.py ... --dry`: the host mic shows a wide signal-to-bleed
spread with a tail far above +15 dB (voice the lavs cannot explain); a bleed-only mic stays within a few dB of 0.
A mic that never clears the threshold has no host on it: leave it out of the delivery.

## Measured facts (RQ Los Angeles, 2026-09-22 and 09-23)

- Recorder chunks: 48 kHz mono 32-bit float, plain 44-byte header, full
  chunks exactly 1800.15 s (345,628,844 bytes); the last chunk of a run is
  short. Runs are gapless (C9: every join within 0.05 ms; 2v2: per-chunk
  residuals agree across all four recorders, so no join errors).
- Recorder names: `YYYYMMDD_HHMM_NNNN`; HHMM is the recorder's own clock
  (RQ LA: about 8h22m behind the ATEM's TC on day 1, 7h22m on day 2 after the
  ATEM clock moved an hour), NNNN a running take number per recorder.
- Recorders vs ATEM: about 1 ppm (C9 +1.0 ppm, 2v2 -1.3 ppm), i.e. 5-20 ms
  over a session; always resample it out (python-soxr, float rates).
- The ATEM's clock wandered ±0.4 ms relative to a straight line over the
  105 min 2v2 game, and 0.3 ms within a single 30-min chunk, identically on
  all four recorders; the knot warp follows it (verify medians under 0.1 ms).
- The ATEM ISO audio track is the program mix; on the 2v2 day the program mix
  was the ATEM's Mic 1 input (the live lav mix, correlation 1.000 at -0.04 ms)
  and Mic 2 was empty, so there was no host handheld. The C9 day had the lavs
  live in the mix and the host handheld on MIC 2 at both tables (in the program
  mix on the Yamato table, left OUT of it on the Pastry table); MIC 1 on the
  Pastry table was a table mic of nothing but bleed (see "Picking the host mic").
- Lavs correlate to the program mix sample-tight; fixed verification windows
  catch other people's bleed (3-20 ms off), so verify on the wearer's own
  loudest windows.
- Bleed removal: owner-wins automix, 10 ms frames, level-matched on each
  track's 99.5th percentile, 80 ms peak hold, gain = power ratio to the loudest
  track, floor -35 dB, 5 ms open / 30 ms close.
- Drive names with illegal characters (`"`, trailing space) are stored as
  U+F0xx (`\uf028` for a trailing space); Git Bash shows the ASCII character
  and native tools then fail. Use PowerShell with the real code point, or
  `-LiteralPath`, or rename. The C9 "LAV1 - Cas Mic " folder is such a name.
- ATEM `.drp` files are JSON with `masterTimecode` and the per-camera
  `startTimecode`; the mp4 `timecode` tag matches.

## Premiere import facts (Premiere Pro 2026, tested 2026-10-17 on the C9 XMLs)

- Define each media file once in the XML (`<file id>` with name/pathurl/rate/
  duration/media) and refer to it afterwards with a bare `<file id="..."/>`;
  `build_xml.py` keeps a FILES dict for this.
- Do not percent-encode `&` in `pathurl`: Premiere does not decode `%26` and
  the clip goes offline. `&` stays raw and XML-escaped (`&amp;`); spaces, `%`
  and `#` are percent-encoded.
- Never place a video file's audio as separate stereo audio clipitems: a video
  file that also appears as stereo audio tracks makes Premiere fail with
  "project appears to be damaged". The cam's audio stays inside the cam master
  clip; the editor can drag it from the Project panel.
- Mono WAV tracks (`premiereTrackType="Mono"`, channelcount 1) at timebase 60 /
  ntsc TRUE import fine.
- Premiere reuses media already in the project by name, so test an import in a
  fresh project. In the Import dialog, typing a full file path into the File
  name box fails: type the folder, click Open, then double-click the file.
- With the layout above both C9 XMLs imported clean with every clip online.

## Rules

- Never read multi-GB ISOs from Drive twice; extract audio once into the work
  dir and probe local copies (`probe` in the manifest).
- Never guess who wore which lav: take it from the folder names or the
  operator, and say in the README where the mapping came from.
- Everything in the README is measured in this run; copy numbers from
  `sync_report.json` and the align output, not from memory.
- Deliver beside the sources (`<sources>/SYNCED LAVS/`); do not move or rename
  the ISO files even when they are filed under the wrong folder; note it.
- Scratch work goes in the session scratchpad; the delivery is the robocopy.
