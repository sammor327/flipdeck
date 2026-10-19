"""Build the Premiere package assets for a cut: the overlay per segment as ProRes 4444 (alpha) at 29.97 fps,
the fly-in card PNGs (glow baked), the SFX, the slate, and (local package) copies of the stems.

Usage: py -3.14 export.py <cut.json> <package dir> [--only 0,1] [--no-overlay] [--stems]

  top/faces segments: full 1920x1080 overlay (bands + sidebar; faces mode bakes the live face windows under it)
  cam segments:       a 1920x150 strip (the SS score bug and its "plays" chip)
Everything is source-time aligned: overlay_NNN.mov starts at the segment's in point.
"""
import argparse, json, math, os, shutil, subprocess, sys, time
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C
import overlay as ov
import cards as cardlib
from render_cut import slate_png

OV_FPS = 30000 / 1001
STRIP_H = 150


HANDLE = 1.5


def export_segment(seg, game, overlay, out):
    a = max(0.0, seg["a"] - HANDLE)
    dur = min(seg["b"] + HANDLE, 5230.0) - a
    mode = seg["mode"]
    seg = dict(seg, a=a, b=a + dur, dur=dur)
    full = mode in ("top", "faces")
    piece = seg.get("_piece", "strip")   # sidebar | band | strip
    if piece == "sidebar":
        box = (ov.WIN["w"], 0, 1920, 1080)
    elif piece == "band":
        box = (0, ov.WIN["y"] + ov.WIN["h"], ov.WIN["w"], 1080)
    else:
        box = (0, 0, 1920, STRIP_H)
    w, h = box[2] - box[0], box[3] - box[1]
    args = ["ffmpeg", "-v", "error", "-y", "-nostdin"]
    face_in = {}
    n_in = 0
    if mode == "faces":
        for angle in ("nackyam", "priskan"):
            args += ["-ss", f"{a:.3f}", "-t", f"{dur:.3f}", "-i", C.ANGLES[angle]["local"]]
            face_in[angle] = n_in; n_in += 1
    args += ["-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-framerate", f"{OV_FPS:.6f}", "-i", "pipe:0"]
    ov_in = n_in
    fc = []
    if mode == "faces" and piece == "sidebar":
        # the face windows are opaque video; the overlay goes on top with its punched holders
        fc.append(f"color=black@0.0:s={w}x{h}:r={OV_FPS:.6f}:d={dur:.3f},format=rgba[base]")
        last = "[base]"
        for k, (pid, (angle, (x, y, cw, ch))) in enumerate(C.FACES.items()):
            hx, hy = C.HOLDER_POS[pid]
            fc.append(f"[{face_in[angle]}:v]crop={cw}:{ch}:{x}:{y},scale=187:173:flags=lanczos,{C.GRADE_CAM},fps={OV_FPS:.6f},format=rgba[f{k}]")
            fc.append(f"{last}[f{k}]overlay={hx - box[0]}:{hy - box[1]}:format=rgb[c{k}]")
            last = f"[c{k}]"
        fc.append(f"{last}[{ov_in}:v]overlay=0:0:format=rgb,format=rgba[v]")
        args += ["-filter_complex", ";".join(fc), "-map", "[v]"]
    else:
        args += ["-map", f"{ov_in}:v"]
    args += ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-qscale:v", "18", "-vendor", "apl0",
             "-r", f"{OV_FPS:.6f}", "-t", f"{dur:.3f}", out]
    p = subprocess.Popen(args, stdin=subprocess.PIPE)
    n = int(math.ceil(dur * OV_FPS)) + 1
    flys = game.flyins(a, seg["b"], mode) if seg["flyins"] else []
    if seg.get("flySide"):
        for e, _, _ in flys:
            e["side"] = seg["flySide"]
    last_key, last_bytes, drawn = None, None, 0
    try:
        for k in range(n):
            t = a + k / OV_FPS
            active = [(e, s, e_) for e, s, e_ in flys if s <= t <= e_] if full else []
            key = overlay.frame_key(t, mode, active)
            if key != last_key:
                im = overlay.draw(t, mode, active).crop(box)   # fly-ins are native card clips in Premiere
                last_bytes = im.tobytes(); last_key = key; drawn += 1
            p.stdin.write(last_bytes)
    except BrokenPipeError:
        pass
    p.stdin.close(); p.wait()
    if p.returncode:
        raise SystemExit(f"overlay export failed for segment {seg['i']}")
    return drawn, n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cut"); ap.add_argument("pkg")
    ap.add_argument("--only"); ap.add_argument("--no-overlay", action="store_true"); ap.add_argument("--stems", action="store_true")
    A = ap.parse_args()
    cut = C.load_cut(A.cut)
    game = ov.Game(os.path.join(os.path.dirname(os.path.abspath(A.cut)), cut.get("game", "game.json")))
    assets = os.path.join(A.pkg, "a")
    for d in ("cards", "sfx", "ov"):
        os.makedirs(os.path.join(assets, d), exist_ok=True)
    # cards: every fly-in printing with the glow baked
    pids = sorted({e["card"] for e in game.events if e["type"] == "play" and e.get("flyin") and e.get("_card")})
    for pid in pids:
        src = cardlib.glow_card(pid, ov.CARD_CACHE)
        dst = os.path.join(assets, "cards", pid + ".png")
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
    for f, short in ((C.SFX_WHOOSH, "whoosh.wav"), (C.SFX_PIP, "pip.wav")):
        dst = os.path.join(assets, "sfx", short)
        if not os.path.exists(dst):
            shutil.copy2(f, dst)
    if cut.get("slate") and not os.path.exists(os.path.join(assets, "slate.png")):
        slate_png(cut, game, os.path.join(assets, "slate.png"))   # left alone once written: Premiere may hold it open
    for cue in cut.get("music", []):
        os.makedirs(os.path.join(assets, "music"), exist_ok=True)
        dst = os.path.join(assets, "music", "bed.mp3")
        if not os.path.exists(dst):
            shutil.copy2(C.music_path(cue["file"]), dst)
    if A.stems:
        os.makedirs(os.path.join(A.pkg, "stems"), exist_ok=True)
        for n in C.SPEAKERS:
            dst = os.path.join(A.pkg, "stems", n + ".wav")
            if not os.path.exists(dst):
                shutil.copy2(os.path.join(C.STEMS_LOCAL, n + ".wav"), dst)
    print(f"assets: {len(pids)} cards, sfx, slate{' , stems' if A.stems else ''}", flush=True)
    if A.no_overlay:
        return
    overlay = ov.Overlay(game)
    # fly-ins are NOT drawn into the strips (they are native card clips); hand the overlay no active fly-ins
    segs = cut["segs"]
    if A.only:
        pick = {int(x) for x in A.only.split(",")}
        segs = [s for s in segs if s["i"] in pick]
    # the static top band (title, format, venue, TES mark) once, as a PNG
    tb = os.path.join(assets, "ov", "top.png")
    if not os.path.exists(tb):
        overlay.chrome("top").crop((0, 0, ov.WIN["w"], ov.WIN["y"])).save(tb)
    t0 = time.time()
    ixp = os.path.join(assets, "ov", "index.json")
    index = json.load(open(ixp)) if os.path.exists(ixp) else {}
    for s in segs:
        pieces = ["sidebar", "band"] if s["mode"] in ("top", "faces") else ["strip"]
        for piece in pieces:
            name = f"{ {'sidebar': 's', 'band': 'b', 'strip': 't'}[piece] }{s['i']:03d}.mov"
            out = os.path.join(assets, "ov", name)
            if os.path.exists(out) and os.path.getsize(out) > 1000 and name in index:
                continue
            s2 = dict(s); s2["flyins"] = False; s2["_piece"] = piece
            drawn, n = export_segment(s2, game, overlay, out)
            index[name] = {"start": max(0.0, s["a"] - HANDLE), "seg": s["i"], "piece": piece, "mode": s["mode"]}
            json.dump(index, open(ixp, "w"), indent=0)
            print(f"  {piece:7s} {s['i']:3d} {s['mode']:5s} {s['dur']:6.1f}s drawn {drawn}/{n}  {os.path.getsize(out) / 1e6:7.1f} MB  "
                  f"{time.time() - t0:6.0f}s", flush=True)


if __name__ == "__main__":
    main()
