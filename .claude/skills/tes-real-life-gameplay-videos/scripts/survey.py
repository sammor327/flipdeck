"""Survey the angles of a project: ffprobe facts per angle (codec, size, rate, start timecode, duration) and a
contact sheet per angle at the given times, so you can see who sits where and what each camera covers.

Usage: py -3.14 survey.py <project.json> <out dir> [t1 t2 ...]   (seconds; default 8 evenly spaced)
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw

proj, out = sys.argv[1], sys.argv[2]
P = json.load(open(proj, encoding="utf-8"))
os.makedirs(out, exist_ok=True)
times = [float(t) for t in sys.argv[3:]]
TW = 640
for key, a in P["angles"].items():
    src = a["local"]
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=codec_name,width,height,r_frame_rate,bit_rate:stream_tags=timecode:format=duration", "-of", "json", src],
                       capture_output=True, text=True)
    d = json.loads(r.stdout); st = d["streams"][0]; dur = float(d["format"]["duration"])
    print(f"{key:10s} {st['codec_name']} {st['width']}x{st['height']} {st['r_frame_rate']} tc {st.get('tags', {}).get('timecode')} "
          f"{dur / 60:.2f} min {int(st.get('bit_rate', 0)) / 1e6:.0f} Mbps  {os.path.basename(src)}")
    ts = times or [dur * (i + 0.5) / 8 for i in range(8)]
    tiles = []
    for t in ts:
        p = os.path.join(out, f"{key}_{int(t):05d}.jpg")
        if not os.path.exists(p):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", "-vf", f"scale={TW}:-2", "-q:v", "3", p])
        if os.path.exists(p):
            tiles.append((t, Image.open(p).convert("RGB")))
    if not tiles:
        continue
    th = tiles[0][1].height; cols = min(4, len(tiles)); rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * TW, rows * (th + 18)), (0, 0, 0)); dr = ImageDraw.Draw(sheet)
    for i, (t, im) in enumerate(tiles):
        x, y = (i % cols) * TW, (i // cols) * (th + 18)
        sheet.paste(im, (x, y + 18)); dr.text((x + 4, y + 2), f"{key} {int(t) // 60:02d}:{int(t) % 60:02d}", fill=(255, 255, 0))
    sheet.save(os.path.join(out, f"sheet_{key}.jpg"), quality=85)
print("sheets in", out)
