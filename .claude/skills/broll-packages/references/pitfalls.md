# Pitfalls (learned building the first three packages, December 2026)

## Where the footage can come from

- **Cloud sessions cannot download from YouTube.** The agent proxy refuses the video hosts (googlevideo.com) and
  YouTube answers anonymous clients with "Sign in to confirm you're not a bot". Do not work around either. Build
  the specs in the cloud if that is where you are, and render on the person's computer.
- **Vyra** (the video-editor connector) imports YouTube links at 1080p, but only whole videos, and it charges
  credits by the hour of footage. A package needs minutes from dozens of 3-6 h VODs, which comes to hundreds of
  hours of imports. Do not use it for this.
- **The local VOD library made by the rift-vod-clips skill is 720p.** That pipeline's overlay coordinates are
  1280x720. `--source-dir` pointed at it works, but every moment is flagged below 1080p. Use it only as a fallback,
  and say so.
- Player and 3P links can be private or deleted by now. A failed download becomes a MISSING slate and a flag; the
  run carries on.

## yt-dlp

- `python -m pip install -U "yt-dlp[default]"` and `--js-runtimes node`: YouTube needs a JS runtime for its
  challenges, so old yt-dlp builds fail.
- `--cookies-from-browser firefox` uses the person's signed-in session. Ask first. On Windows, Chrome cookies fail
  (app-bound encryption).
  - If Firefox is open, the cookie database can be locked. The script stops with "close the browser and rerun".
  - Never read, print or copy the cookie file yourself.
- **Bot check:** when downloads run in parallel, YouTube flags every request. So downloads are strictly one at a
  time, with `--sleep-interval 5 --max-sleep-interval 15` plus `--gap` (8 s) between sections. The first bot
  message stops all downloads.
- `--download-sections "*IN-OUT"` fetches only the needed stretch.
  - With `--force-keyframes-at-cuts`, yt-dlp re-encodes the section so the first frame is exactly IN. Tested: an
    asked-for 10.000 s came back as 10.000 s.
  - Without it (`--fast-cuts`), the section starts at the keyframe before IN (asked for 13 s, got 12 s), and the
    log's timecodes would be off by that amount. That is why accurate cuts are the default, and why they are forced
    when a handle was shortened next to a never-air range.
  - yt-dlp drops `-c copy` when forcing keyframes. The re-encode settings go in through
    `--downloader-args "ffmpeg_o:..."`: libx264 veryfast CRF 10, AAC 320k. That is near-lossless, because the clip is
    encoded again for the package.
- The format string tries an exact 1080p stream first, then taller, then the best available. Everything is probed
  afterwards, because a video may simply have no 1080p.
- Never save a raw `yt-dlp -J` dump: it contains signed URLs.

## Keeping the picture where the log says it is

The first version joined AAC-encoded parts with the concat demuxer and `-c copy`. Two things went wrong:

1. Every AAC part starts with about 21 ms of encoder priming, so the whole package came out about 21 ms late.
2. Every clip's audio ran a few ms past its last frame, because AAC frames hold 1024 samples. The concat demuxer
   starts the next part after the longer stream, so the picture slipped a little later at every join. Over 30+
   moments that is several frames, and the log's MOMENT TCs stop matching the picture.

The fix, now in `render_packages.py`:
- Every part (slates and clips) is encoded to `.mov` with PCM audio.
- `conform()` then cuts or pads each part's audio to exactly frames/fps, and checks the picture starts at 0.
- Before that, `encode_clip()` moves picture and sound back by the same offset (`v0`) so their sync is kept.
- The parts are joined with the picture stream-copied, and the audio is encoded to AAC once, for the whole package.

Result: the frame timestamps run without a gap from 0 to the end, and a frame grabbed at a logged MOMENT TC
shows exactly the logged source time. This was checked on the first, eleventh and twelfth moments of a test package.

If you change the encode chain, run the same check again. Use stand-in sections that have their source time burned
in, made with ffmpeg `testsrc2` + `drawtext`, saved under `_cache/sections/<video>_<in>_<out>.mkv`. Render with
`--skip-download --preset ultrafast`, then grab frames at the log's MOMENT TCs.

## Disk and time

- Each hour of 1080p60 footage with handles takes roughly:

  | What | Size per hour |
  |---|---|
  | download cache (CRF 10 sections) | 20 GB |
  | work parts | 10 GB |
  | package | 10 GB |
  | clips folder | 10 GB |
  | ProRes 422 HQ instead of H.264 | about 100 GB for each output |

  The dry run prints an estimate. `_cache` can be deleted once the packages are accepted.
- Everything is cached by content:
  - sections by video, in and out;
  - work parts by moment, video, in, out and fps;
  - the clips in `clips/` are rebuilt when their work part is newer.
  Rerunning after a stop only does what is missing. Slates are always redrawn (they are cheap).
- The fps is the highest source fps in the package, snapped to a standard rate. If a rerun brings in a 60 fps
  section where only 30 fps ones were before, the whole package is re-encoded at 60. That is expected.

## Windows

- Write text files with `encoding='utf-8'` (log and EDL CSVs use `utf-8-sig`, so Excel opens them correctly).
  The scripts already do this. Keep it if you edit them.
- Paths: quote anything with spaces, and forward slashes are fine.
- Fonts: Segoe UI, Arial and Consolas are found automatically. Pillow's default font is the last resort, and it looks bad.
