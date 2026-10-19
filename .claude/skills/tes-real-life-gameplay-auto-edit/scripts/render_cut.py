"""Render a cut of C9 ARAM Game 2 to one MP4: graded camera, the SS 2v2 overlay (piped from overlay.py as
RGBA frames), card fly-ins with their soft whoosh, score pips, and the five isolated stems mixed with the
segment's audio focus. NVENC, 1080p59.94.

Usage: py -3.14 render_cut.py <cut.json> <out.mp4> [--only 0,3,5] [--work <dir>] [--no-slate]
"""
import argparse, json, math, os, shutil, subprocess, sys, time, wave
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C
import overlay as ov

OV_FPS = 30
VENC = ["-c:v", "h264_nvenc", "-preset", "p5", "-tune", "hq", "-rc", "vbr", "-cq", "21", "-b:v", "14M",
        "-maxrate", "22M", "-bufsize", "30M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "60000/1001"]
AENC = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]


def run(args, **kw):
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin"] + args, **kw)
    if r.returncode:
        raise SystemExit(f"ffmpeg failed: {' '.join(args)[:400]}")


def sfx_track(seg, game, path):
    """One stereo 48k wav with the whooshes (fly-in starts) and pips (score events) inside the segment."""
    n = int(round(seg["dur"] * 48000))
    out = np.zeros((n, 2), np.float32)

    def add(src, at, gain):
        with wave.open(src) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32).reshape(-1, 2) / 32768.0
        i = int(round(at * 48000))
        if i >= n:
            return
        k = min(len(x), n - i)
        out[i:i + k] += x[:k] * gain

    if seg["flyins"]:
        for e, a, b in game.flyins(seg["a"], seg["b"], seg["mode"]):
            if a >= seg["a"] - 0.05:
                add(C.SFX_WHOOSH, a - seg["a"], C.SFX_GAIN["whoosh"])
    for e in game.events:
        if e["type"] == "score" and seg["a"] <= e["t"] < seg["b"]:
            add(C.SFX_PIP, e["t"] - seg["a"], C.SFX_GAIN["pip"])
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000)
        w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())


def slate_png(cut, game, path):
    bg = Image.open(os.path.join(ov.FLIP, "public", "brand", "bg", "GenericBG1.png")).convert("RGBA").resize((1920, 1080))
    d = ImageDraw.Draw(bg)
    logo = Image.open(os.path.join(ov.FLIP, "public", "brand", "tes-logo.png")).convert("RGBA")
    logo = logo.resize((round(logo.width * 90 / logo.height), 90), Image.LANCZOS)
    bg.alpha_composite(logo, (120, 110))
    d.text((120, 300), (cut.get("slate", {}).get("title") or game.cfg["title"]).upper(), font=ov.font("xbi", 112), fill=(255, 255, 255))
    d.text((124, 440), (cut.get("slate", {}).get("sub") or f"{game.teams['A']['name']}  vs  {game.teams['B']['name']}").upper(),
           font=ov.font("xb", 44), fill=(255, 255, 255))
    d.text((124, 510), game.cfg.get("subtitle", "").upper(), font=ov.font("med", 24), fill=(200, 210, 220))
    d.text((124, 548), game.cfg.get("venue", "").upper(), font=ov.font("med", 24), fill=(200, 210, 220))
    y = 660
    for team, col in (("A", ov.GREEN), ("B", ov.BLUE)):
        tm = game.teams[team]
        d.rectangle([124, y + 6, 136, y + 34], fill=col)
        d.text((152, y), tm["name"].upper(), font=ov.font("xbi", 34), fill=(255, 255, 255))
        legs = "   ".join(f"{game.players[p]['display'].upper()} · {game.players[p]['legend'].upper()}" for p in tm["players"])
        d.text((152, y + 44), legs, font=ov.font("med", 22), fill=(200, 210, 220))
        y += 110
    d.text((124, 1000), cut.get("name", "").upper(), font=ov.font("med", 20), fill=(140, 152, 164))
    bg.convert("RGB").save(path)


def render_segment(seg, cut, game, overlay, work, fade_out=False):
    out = os.path.join(work, f"p{seg['i']:03d}.mp4")
    if os.path.exists(out) and os.path.getsize(out) > 1000 and not cut.get("force"):
        return out
    a, dur, mode = seg["a"], seg["dur"], seg["mode"]
    src = C.ANGLES[seg["angle"]]["local"]
    sfx = os.path.join(work, f"p{seg['i']:03d}_sfx.wav")
    sfx_track(seg, game, sfx)
    args = ["-ss", f"{a:.3f}", "-t", f"{dur:.3f}", "-i", src]
    n_in = 1
    face_in = {}
    if mode == "faces":
        for angle in ("nackyam", "priskan"):
            args += ["-ss", f"{a:.3f}", "-t", f"{dur:.3f}", "-i", C.ANGLES[angle]["local"]]
            face_in[angle] = n_in; n_in += 1
    args += ["-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1920x1080", "-framerate", str(OV_FPS), "-i", "pipe:0"]
    ov_in = n_in; n_in += 1
    stem_in = {}
    for name in C.SPEAKERS:
        args += ["-ss", f"{a:.3f}", "-t", f"{dur:.3f}", "-i", os.path.join(C.STEMS_LOCAL, name + ".wav")]
        stem_in[name] = n_in; n_in += 1
    args += ["-i", sfx]
    sfx_in = n_in; n_in += 1

    grade = C.GRADE_TOP if seg["angle"] == "overhead" else C.GRADE_CAM
    fc = []
    if mode in ("top", "faces"):
        fc.append(f"[0:v]{grade},scale={ov.WIN['w']}:{ov.WIN['h']}:flags=lanczos,pad=1920:1080:{ov.WIN['x']}:{ov.WIN['y']}:black[cam]")
    else:
        fc.append(f"[0:v]{grade}[cam]")
    last = "[cam]"
    if mode == "faces":
        for k, (pid, (angle, (x, y, w, h))) in enumerate(C.FACES.items()):
            hx, hy = C.HOLDER_POS[pid]
            fc.append(f"[{face_in[angle]}:v]crop={w}:{h}:{x}:{y},scale=187:173:flags=lanczos,{C.GRADE_CAM}[f{k}]")
            fc.append(f"{last}[f{k}]overlay={hx}:{hy}[c{k}]")
            last = f"[c{k}]"
    fc.append(f"{last}[{ov_in}:v]overlay=0:0:format=auto:eof_action=repeat[vo]")
    vtail = f",fade=t=out:st={max(0, dur - 1.0):.3f}:d=1.0" if fade_out else ""
    fc.append(f"[vo]format=yuv420p{vtail}[v]")
    g = C.gains(seg)
    mix_in = []
    for name in C.SPEAKERS:
        fc.append(f"[{stem_in[name]}:a]aformat=sample_rates=48000:channel_layouts=mono,volume={g[name]:.3f},"
                  f"afade=t=in:d=0.02,afade=t=out:st={max(0, dur - 0.02):.3f}:d=0.02[a_{name}]")
        mix_in.append(f"[a_{name}]")
    fc.append(f"[{sfx_in}:a]aformat=sample_rates=48000:channel_layouts=stereo[a_sfx]")
    atail = f",afade=t=out:st={max(0, dur - 1.0):.3f}:d=1.0" if fade_out else ""
    fc.append(f"{''.join(mix_in)}amix=inputs={len(mix_in)}:normalize=0:duration=longest,pan=stereo|c0=c0|c1=c0[a_mix]")
    fc.append(f"[a_mix][a_sfx]amix=inputs=2:normalize=0:duration=longest,atrim=0:{dur:.3f}{atail}[a]")
    args += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]"] + VENC + AENC + ["-t", f"{dur:.3f}", out]

    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-nostdin"] + args, stdin=subprocess.PIPE)
    nframes = int(math.ceil(dur * OV_FPS)) + 1
    last_key, last_bytes, drawn = None, None, 0
    flys = game.flyins(a, seg["b"], mode) if seg["flyins"] else []
    if seg.get("flySide"):
        for e, _, _ in flys:
            e["side"] = seg["flySide"]
    t0 = time.time()
    try:
        for k in range(nframes):
            t = a + k / OV_FPS
            active = [(e, s, e_) for e, s, e_ in flys if s <= t <= e_]
            key = overlay.frame_key(t, mode, active)
            if key != last_key:
                im = overlay.draw(t, mode, active)
                last_bytes = im.tobytes()
                last_key = key
                drawn += 1
            p.stdin.write(last_bytes)
    except BrokenPipeError:
        pass
    p.stdin.close()
    p.wait()
    if p.returncode:
        raise SystemExit(f"segment {seg['i']} failed")
    print(f"  seg {seg['i']:3d} {C.mmss(a)}-{C.mmss(seg['b'])} {seg['angle']:8s} {mode:5s} {dur:6.1f}s  "
          f"overlay frames drawn {drawn}/{nframes}  {time.time() - t0:5.1f}s", flush=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cut"); ap.add_argument("out")
    ap.add_argument("--only"); ap.add_argument("--work"); ap.add_argument("--no-slate", action="store_true")
    ap.add_argument("--force", action="store_true")
    A = ap.parse_args()
    cut = C.load_cut(A.cut)
    cut["force"] = A.force
    game = ov.Game(os.path.join(os.path.dirname(os.path.abspath(A.cut)), cut.get("game", "game.json")))
    overlay = ov.Overlay(game)
    work = A.work or os.path.join(C.PROJECT_DIR, "work", os.path.splitext(os.path.basename(A.cut))[0])  # pieces live with the project, not the scripts
    os.makedirs(work, exist_ok=True)
    segs = cut["segs"]
    if A.only:
        pick = {int(x) for x in A.only.split(",")}
        segs = [s for s in segs if s["i"] in pick]
    print(f"{cut.get('name')}: {len(segs)} segments, {sum(s['dur'] for s in segs) / 60:.1f} min", flush=True)
    pieces = []
    if cut.get("slate") and not A.no_slate and not A.only:
        png = os.path.join(work, "slate.png")
        slate_png(cut, game, png)
        sp = os.path.join(work, "slate.mp4")
        sec = float(cut["slate"].get("seconds", 2.5))
        run(["-loop", "1", "-t", f"{sec:.3f}", "-i", png, "-f", "lavfi", "-t", f"{sec:.3f}", "-i", "anullsrc=r=48000:cl=stereo",
             "-vf", f"fade=t=in:d=0.4,fade=t=out:st={sec - 0.3:.3f}:d=0.3,format=yuv420p", "-shortest"] + VENC + AENC + [sp])
        pieces.append(sp)
    for n, seg in enumerate(segs):
        pieces.append(render_segment(seg, cut, game, overlay, work, fade_out=(n == len(segs) - 1)))
    lst = os.path.join(work, "list.txt")
    open(lst, "w", encoding="utf-8").write("".join(f"file '{p.replace(os.sep, '/')}'\n" for p in pieces))
    raw = os.path.join(work, "concat.mp4")
    run(["-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", raw])
    # loudness: measure, then one static gain to -14 LUFS with a true-peak limiter
    r = subprocess.run(["ffmpeg", "-nostdin", "-i", raw, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    import re
    m = re.search(r"I:\s+(-?[\d.]+) LUFS", r.stderr.split("Summary:")[-1])
    lufs = float(m.group(1)) if m else -20.0
    gain = -14.0 - lufs
    gain = max(-12.0, min(18.0, gain))
    run(["-i", raw, "-c:v", "copy", "-af", f"volume={gain:.2f}dB,alimiter=limit=0.891:attack=5:release=60:level=false"] + AENC
        + ["-movflags", "+faststart", A.out])
    print(f"wrote {A.out}  ({sum(s['dur'] for s in segs) / 60:.1f} min; loudness {lufs:.1f} LUFS -> gain {gain:+.1f} dB)")


if __name__ == "__main__":
    main()
