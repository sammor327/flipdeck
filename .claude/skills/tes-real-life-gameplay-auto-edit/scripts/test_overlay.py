"""Render mock frames of the overlay over real stills, to look at before any long render.
Usage: py -3.14 test_overlay.py <game.json> <out dir> --top <overhead frame.png> --cam <team cam frame.png> [--wide <wide frame.png>]
       [--at <source seconds>]   (default: the first score event, plus the first fly-in 0.35 s in and 3.2 s in)
Writes top_static, top_flyin_springing, top_flyin_parking, cam_flyin, wide_scorebump and faces_static jpgs."""
import argparse, os, sys, time
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import overlay as ov
import cutlib as C

ap = argparse.ArgumentParser()
ap.add_argument("game"); ap.add_argument("out")
ap.add_argument("--top", required=True); ap.add_argument("--cam", required=True); ap.add_argument("--wide")
ap.add_argument("--at", type=float)
A = ap.parse_args()
g = ov.Game(A.game); o = ov.Overlay(g)
os.makedirs(A.out, exist_ok=True)
top = Image.open(A.top).convert("RGBA").resize((1920, 1080))
cam = Image.open(A.cam).convert("RGBA").resize((1920, 1080))
wide = Image.open(A.wide).convert("RGBA").resize((1920, 1080)) if A.wide else cam
first_score = next((e["t"] for e in g.events if e["type"] == "score"), None)
first_fly = next((e["t"] for e in g.events if e["type"] == "play" and e.get("flyin") and e.get("_card")), None)
t_score = A.at or first_score or 0.0
t_fly = A.at or first_fly or 0.0


def comp(mode, t, bg, name, faces=None):
    t0 = time.time()
    s, x, y = ov.scale_for(mode)
    frame = Image.new("RGBA", (ov.W, ov.H), (0, 0, 0, 255))
    frame.alpha_composite(bg.resize((round(ov.W * s), round(ov.H * s)), Image.LANCZOS), (x, y))
    if faces:
        for pid, src in faces.items():
            frame.alpha_composite(src, C.HOLDER_POS[pid])
    fl = g.flyins(t, t + 0.001, mode)
    frame.alpha_composite(o.draw(t, mode, fl))
    frame.convert("RGB").save(os.path.join(A.out, name + ".jpg"), quality=90)
    print(f"{name:26s} t={t:8.2f}  {(time.time() - t0) * 1000:5.0f} ms  flyins {len(fl)}")


comp("top", t_score + 0.25, top, "top_scorebump")
comp("top", t_fly + 0.35, top, "top_flyin_springing")
comp("top", t_fly + 3.2, top, "top_flyin_parking")
comp("top", t_score + 30, top, "top_static")
comp("cam", t_fly + 0.5, cam, "cam_flyin")
comp("cam", t_score + 0.2, wide, "wide_scorebump")
faces = {}
for pid, (angle, (x, y, w, h)) in C.FACES.items():
    src = cam if C.ANGLES[angle]["kind"] == "team" else wide
    faces[pid] = src.crop((x, y, x + w, y + h)).resize((187, 173), Image.LANCZOS)
o2 = ov.Overlay(g)
s, x, y = ov.scale_for("faces")
frame = Image.new("RGBA", (ov.W, ov.H), (0, 0, 0, 255))
frame.alpha_composite(top.resize((round(ov.W * s), round(ov.H * s)), Image.LANCZOS), (x, y))
for pid, src in faces.items():
    frame.alpha_composite(src, C.HOLDER_POS[pid])
frame.alpha_composite(o2.draw(t_score + 30, "faces", []))
frame.convert("RGB").save(os.path.join(A.out, "faces_static.jpg"), quality=90)
print("faces_static (the face crops here come from one still; the renders crop each team cam live)")
