"""Build a labelled contact sheet from a VOD, so boundaries can be read by eye.

Two sources:
  --scan-dir scan/        reuse scan_vod.py frames (fast, no decoding)
  --video    <vod.mp4>    extract fresh at --step (use for sub-15s precision)

Regions crop the part of the frame that answers your question. Reading a strip
of just the name plates or just the game counter is far quicker and far more
reliable than squinting at 40 full frames:

  full     whole frame — segment structure, graphics, transitions
  plates   both player-name plates stacked — who is on screen
  chip     the game/turn counter — complete match vs mid-series pickup
  x,y,w,h  any explicit crop, in source pixels

Examples:
  python contact_sheet.py --scan-dir scan/ --region plates \\
      --start 0 --end 32520 --step 300 --cols 6 --out map.jpg
  python contact_sheet.py --video vod.mp4 --start 4780 --dur 40 \\
      --step 1 --region full --cols 10 --out tail.jpg
"""
import argparse
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import ffmpeg, hhmmss, load_font, run  # noqa: E402

# Regions for the Riftbound "Sideways Showdown" broadcast at 1280x720.
# Other layouts differ — see references/boundary-detection.md for how to find
# them (crop a candidate box, upscale 3x, look, adjust).
PRESETS = {
    "full": [(0, 0, 1280, 720)],
    "plates": [(1100, 138, 1280, 198), (1100, 430, 1280, 490)],
    "chip": [(958, 4, 1062, 22)],
    "ticker": [(240, 632, 780, 712)],
}
SCALES = {"full": 1, "plates": 1.6, "chip": 4, "ticker": 1.4}


def parse_region(spec):
    if spec in PRESETS:
        return PRESETS[spec], SCALES.get(spec, 1)
    try:
        x, y, w, h = (int(v) for v in spec.split(","))
    except ValueError:
        sys.exit(f"--region must be one of {list(PRESETS)} or 'x,y,w,h'")
    return [(x, y, x + w, y + h)], 1


# ffmpeg's fps filter takes the middle of each bucket, so frame n of an fps=1/step
# decode shows t = n * step + step / 2 (n from 0), not n * step. Tiles are labelled
# with that true time, so a time read off a sheet can go straight into a cut.
def frames_from_scan(scan_dir, start, end, step, scan_step):
    step = max(scan_step, step - step % scan_step)
    for t in range(start, end + 1, step):
        idx = int(t // scan_step)  # the bucket that contains t; its frame is the bucket middle
        p = os.path.join(scan_dir, f"{idx + 1:05d}.jpg")
        if os.path.exists(p):
            yield idx * scan_step + scan_step / 2, p


def frames_from_video(video, start, dur, step, tmp):
    """Decode the window once at 1/step fps rather than seeking per frame."""
    run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-ss", str(start),
         "-i", video, "-t", str(dur), "-vf", f"fps=1/{step}", "-q:v", "4",
         os.path.join(tmp, "%04d.jpg"), "-y"])
    for n, fn in enumerate(sorted(f for f in os.listdir(tmp) if f.endswith(".jpg"))):
        yield start + n * step + step / 2, os.path.join(tmp, fn)


def label(t):
    """h:mm:ss, plus tenths when the time is not a whole second."""
    frac = t % 1
    return hhmmss(t) + (f".{int(round(frac * 10)) % 10}" if frac else "")


def main():
    ap = argparse.ArgumentParser()
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--scan-dir")
    src.add_argument("--video")
    ap.add_argument("--out", required=True)
    ap.add_argument("--region", default="full")
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--end", type=int, help="with --scan-dir")
    ap.add_argument("--dur", type=int, help="with --video")
    ap.add_argument("--step", type=int, default=15)
    ap.add_argument("--cols", type=int, default=6)
    ap.add_argument("--scan-step", type=int, default=15,
                    help="the --step scan_vod.py was run with")
    ap.add_argument("--tile-width", type=int, default=0,
                    help="override tile width in px")
    a = ap.parse_args()

    boxes, scale = parse_region(a.region)
    tmp = tempfile.mkdtemp()
    if a.scan_dir:
        if a.end is None:
            sys.exit("--end is required with --scan-dir")
        source = frames_from_scan(a.scan_dir, a.start, a.end, a.step, a.scan_step)
    else:
        if a.dur is None:
            sys.exit("--dur is required with --video")
        source = frames_from_video(a.video, a.start, a.dur, a.step, tmp)

    font = load_font(14)
    lab = 20
    tiles = []
    tw = th = 0
    for t, path in source:
        im = Image.open(path)
        crops = [im.crop(b) for b in boxes]
        w = max(c.width for c in crops)
        if a.tile_width:
            scale_f = a.tile_width / w
        else:
            scale_f = scale
        cw = int(w * scale_f)
        parts = [c.resize((cw, int(c.height * scale_f)), Image.LANCZOS) for c in crops]
        th_ = sum(p.height for p in parts)
        tile = Image.new("RGB", (cw, th_ + lab), (12, 12, 12))
        y = 0
        for i, p in enumerate(parts):
            tile.paste(p, (0, y))
            y += p.height
            if i < len(parts) - 1:
                ImageDraw.Draw(tile).line([(0, y), (cw, y)], fill=(255, 60, 60))
        ImageDraw.Draw(tile).text((4, th_ + 2), label(t), fill=(255, 230, 60), font=font)
        tiles.append(tile)
        tw, th = cw, th_ + lab

    if not tiles:
        sys.exit("no frames matched that range")

    rows = (len(tiles) + a.cols - 1) // a.cols
    sheet = Image.new("RGB", (a.cols * (tw + 4) + 4, rows * (th + 4) + 4), (35, 35, 35))
    for n, tile in enumerate(tiles):
        sheet.paste(tile, (4 + (n % a.cols) * (tw + 4), 4 + (n // a.cols) * (th + 4)))
    sheet.save(a.out, quality=90)
    print(f"{a.out}  {sheet.size[0]}x{sheet.size[1]}  {len(tiles)} tiles "
          f"({a.region}, every {a.step}s)")


if __name__ == "__main__":
    main()
