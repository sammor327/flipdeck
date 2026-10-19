"""Check the face windows (SS holder 187x173, from project.json "faces") and the closeup boxes (16:9, "closeups")
against frames of the real cameras: a contact sheet per set plus one full frame per angle with the boxes drawn.

Usage: py -3.14 face_calib.py <project.json> <out dir> [t1 t2 ...]   (seconds; default six spread over the recording)
Adjust the boxes in project.json and rerun until every face sits centred with headroom through the game.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw

proj, out = sys.argv[1], sys.argv[2]
P = json.load(open(proj, encoding="utf-8"))
os.makedirs(out, exist_ok=True)
dur = float(P.get("duration", 3600))
times = [float(t) for t in sys.argv[3:]] or [dur * (i + 0.5) / 6 for i in range(6)]
frames = {}


def frame(angle, t):
    k = (angle, t)
    if k not in frames:
        p = os.path.join(out, f"{angle}_{int(t)}.png")
        if not os.path.exists(p):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", P["angles"][angle]["local"], "-frames:v", "1", p], check=True)
        frames[k] = Image.open(p).convert("RGB")
    return frames[k]


for setname, size in (("faces", (187, 173)), ("closeups", (320, 180))):
    boxes = P.get(setname, {})
    if not boxes:
        continue
    w, h = size
    sheet = Image.new("RGB", (len(times) * (w + 4), len(boxes) * (h + 18)), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    for r, (name, (angle, (x, y, bw, bh))) in enumerate(boxes.items()):
        for c, t in enumerate(times):
            im = frame(angle, t).crop((x, y, x + bw, y + bh)).resize((w, h), Image.LANCZOS)
            sheet.paste(im, (c * (w + 4), r * (h + 18) + 18))
            d.text((c * (w + 4) + 3, r * (h + 18) + 2), f"{name} {int(t) // 60}:{int(t) % 60:02d}", fill=(255, 255, 0))
    sheet.save(os.path.join(out, f"{setname}_sheet.jpg"), quality=88)
    print(setname, "sheet:", os.path.join(out, f"{setname}_sheet.jpg"))
t_mid = times[len(times) // 2]
for angle in P["angles"]:
    used = [(n, b) for s in ("faces", "closeups") for n, (a, b) in P.get(s, {}).items() if a == angle]
    if not used:
        continue
    im = frame(angle, t_mid).copy(); dd = ImageDraw.Draw(im)
    for n, (x, y, bw, bh) in used:
        dd.rectangle([x, y, x + bw, y + bh], outline=(0, 255, 0), width=4); dd.text((x + 6, y + 6), n, fill=(0, 255, 0))
    im.resize((960, 540)).save(os.path.join(out, f"boxes_{angle}.jpg"), quality=85)
print("boxes drawn at", int(t_mid), "s in", out)
