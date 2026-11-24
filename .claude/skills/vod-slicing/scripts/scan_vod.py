"""Sample one frame every N seconds across a whole VOD, in a single decode pass.

    python scan_vod.py "<vod.mp4>" --out scan/ [--step 15] [--width 1280]

Every later question about the VOD — who is playing when, where matches start
and end, which segments are mid-series pickups — gets answered from this one
folder, so it is cheaper to take the single sequential pass than to seek
repeatedly. A 9h VOD at --step 15 is ~2,170 frames and runs at roughly 240x
realtime.

Frame N (1-indexed filename) shows t = (N-1) * step + step/2 seconds. ffmpeg's
fps filter takes the middle of each step-long bucket, not its start: at --step 15,
00001.jpg is t = 7.5 s, not 0. Checked against a 1 fps decode on the Gen.G batch
(2026-11-24). Add the half step to any time you read off a frame number.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import duration, ffmpeg, hhmmss, run  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out", default="scan")
    ap.add_argument("--step", type=int, default=15, help="seconds between samples")
    ap.add_argument("--width", type=int, default=0,
                    help="downscale width; 0 keeps native (recommended — small "
                         "overlay text has to stay legible in crops)")
    ap.add_argument("--quality", type=int, default=5, help="JPEG q:v, 2=best")
    a = ap.parse_args()

    os.makedirs(a.out, exist_ok=True)
    vf = f"fps=1/{a.step}"
    if a.width:
        vf += f",scale={a.width}:-2"

    total = duration(a.video)
    print(f"{os.path.basename(a.video)}  {hhmmss(total)}  "
          f"-> ~{int(total // a.step) + 1} frames every {a.step}s")

    run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-stats",
         "-i", a.video, "-an", "-vf", vf, "-q:v", str(a.quality),
         os.path.join(a.out, "%05d.jpg"), "-y"], stderr=None)

    n = len([f for f in os.listdir(a.out) if f.endswith(".jpg")])
    print(f"wrote {n} frames to {a.out}/  (frame N -> t = (N-1) * {a.step} + {a.step / 2:g} s)")


if __name__ == "__main__":
    main()
