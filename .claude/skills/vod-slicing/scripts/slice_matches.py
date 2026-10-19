"""Cut each match out of the VOD and build a first/last-frame verification sheet.

    python slice_matches.py "<vod.mp4>" matches.json --out "Match Slices/"

matches.json is a list of objects; only n/round/start/end are required:

    [{"n": 1, "round": "TOP 32", "start": 1655, "end": 4496,
      "left":  {"name": "YU MANG",    "champ": "Annie"},
      "right": {"name": "PRISMATISM", "champ": "Kennen"}}]

Stream copy is the default: bit-identical, seconds per clip, no generation
loss. Cuts snap to the nearest keyframe so an in-point can land a GOP early —
fine when the cut has lead-in padding, but tell the user. Use --reencode when
they need frame-exact boundaries and accept recompressing the source.

The verification sheet is not optional busywork: a clip that opens on a break
countdown or ends mid-transition looks correct in every timecode and only
reveals itself in the frame.
"""
import argparse
import json
import os
import sys
import tempfile

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import ffmpeg, hhmmss, load_font, run  # noqa: E402


def filename(m):
    def side(s):
        if not s:
            return ""
        champ = f" ({s['champ']})" if s.get("champ") else ""
        return f"{s['name'].title()}{champ}"
    who = ""
    if m.get("left") and m.get("right"):
        who = f" - {side(m['left'])} vs {side(m['right'])}"
    safe = f"{m['n']:02d} - {m['round'].title()}{who}".replace("/", "-").replace(":", "-")
    return safe + ".mp4"


def cut(video, m, out_dir, reencode):
    dst = os.path.join(out_dir, filename(m))
    dur = m["end"] - m["start"]
    codec = (["-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
              "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k"]
             if reencode else ["-c", "copy"])
    run([ffmpeg(), "-hide_banner", "-loglevel", "error",
         "-ss", str(m["start"]), "-i", video, "-t", str(dur),
         *codec, "-movflags", "+faststart", dst, "-y"])
    return dst, dur


def verify_sheet(clips, out_path):
    """One row per clip: the frame it opens on and the frame it ends on."""
    tmp = tempfile.mkdtemp()
    font = load_font(15)
    TW, TH, LAB = 400, 225, 22
    tiles = []
    for m, dst, dur in clips:
        for tag, at in (("FIRST", 1), ("LAST", max(1.5, dur - 2))):
            p = os.path.join(tmp, f"{m['n']}_{tag}.jpg")
            run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-ss", str(at),
                 "-i", dst, "-frames:v", "1", "-q:v", "3", p, "-y"])
            tile = Image.new("RGB", (TW, TH + LAB), (12, 12, 12))
            if os.path.exists(p):
                tile.paste(Image.open(p).resize((TW, TH), Image.LANCZOS), (0, 0))
            ImageDraw.Draw(tile).text(
                (4, TH + 3), f"#{m['n']} {tag}  {m['round']}",
                fill=(255, 230, 60), font=font)
            tiles.append(tile)
    rows = (len(tiles) + 1) // 2
    sheet = Image.new("RGB", (2 * (TW + 4) + 4, rows * (TH + LAB + 4) + 4), (35, 35, 35))
    for n, t in enumerate(tiles):
        sheet.paste(t, (4 + (n % 2) * (TW + 4), 4 + (n // 2) * (TH + LAB + 4)))
    sheet.save(out_path, quality=90)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("manifest")
    ap.add_argument("--out", default="Match Slices")
    ap.add_argument("--reencode", action="store_true")
    ap.add_argument("--no-verify", action="store_true")
    a = ap.parse_args()

    matches = json.load(open(a.manifest, encoding="utf-8"))
    os.makedirs(a.out, exist_ok=True)

    clips = []
    for m in matches:
        dst, dur = cut(a.video, m, a.out, a.reencode)
        mb = os.path.getsize(dst) / 1e6
        print(f"{m['n']:2d}  {hhmmss(m['start'])}-{hhmmss(m['end'])}  "
              f"{int(dur) // 60:3d}m{int(dur) % 60:02d}s  {mb:7.1f} MB  "
              f"{os.path.basename(dst)}")
        clips.append((m, dst, dur))

    if not a.no_verify:
        sheet = os.path.join(a.out, "verify.jpg")
        verify_sheet(clips, sheet)
        print(f"\nwrote {sheet}")
        print("LOOK at it before shipping: it is the only check that catches a "
              "clip opening on a countdown or ending mid-transition.")


if __name__ == "__main__":
    main()
