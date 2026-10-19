"""Render a 960x540 review copy of the first slice straight from the plan (no Premiere needed).

Usage: py -3.14 render_preview.py <slice dir> <cuts.json> <plan.json> <angles.json> <map.json> <out.mp4>

Same decisions as the XML: cam (141% at 865,486) under frame.png, or the Output 1 program; the
title card after the cold open; the cards sliding in; the intro music bed. It is a check copy for
watching on a phone, not a master: the Premiere timeline is the edit.
"""
import json, os, struct, subprocess, sys, tempfile, xml.etree.ElementTree as ET

SLICE, CUTS, PLAN, ANG, MAP, OUT = sys.argv[1:7]
REUSE = sys.argv[sys.argv.index("--reuse-base") + 1] if "--reuse-base" in sys.argv else None  # skip the piece pass
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..")
FF = os.path.join(ROOT, "node_modules", "ffmpeg-static", "ffmpeg.exe")
FPS, S = 60, 0.5          # timeline fps, preview scale
cuts, plan, ang, mp = (json.load(open(p, encoding="utf-8")) for p in (CUTS, PLAN, ANG, MAP))
assets = os.path.join(SLICE, "assets")
tl = ET.parse(ang["timelineXml"]).getroot()
off, fdur = {}, {}
for ci in tl.iter("clipitem"):
    if ci.findtext("name") not in off:
        off[ci.findtext("name")] = int(ci.findtext("start")) / FPS
        fdur[ci.findtext("name")] = int(ci.findtext("duration")) / FPS
# each angle is a list of parts (vMix splits recordings at 30 min): (path, offset s, plays until s)
A = {}
for r, ps in ang["angles"].items():
    ps = sorted(([ps] if isinstance(ps, str) else ps), key=lambda p: off.get(os.path.basename(p), 0.0))
    o = [off.get(os.path.basename(p), 0.0) for p in ps]
    A[r] = [(p, o[k], min(o[k] + fdur.get(os.path.basename(p), 1e9), o[k + 1]) if k + 1 < len(ps) else 1e9)
            for k, p in enumerate(ps)]
SPLITS = sorted({u for r in ("call", "out1") for _, _, u in A[r][:-1]})


def at(role, t):
    """Source time -> (file, seconds into it) for the part playing at t (a gap takes the next part's start)."""
    for p, o, u in A[role]:
        if t < u - 1e-6:
            return p, max(0.0, t - o)
    p, o, _ = A[role][-1]
    return p, max(0.0, t - o)
_work = os.path.join(os.path.dirname(os.path.abspath(SLICE)), "work")
tmp = tempfile.mkdtemp(prefix="f40prev-", dir=_work if os.path.isdir(_work) else None)


def run(args):
    subprocess.run([FF, "-v", "error", "-y"] + args, check=True)


prog = plan.get("program", [])
pieces = []
for f0, f1, t in mp["segs"]:
    pts = {f0, f1} | {round(s * FPS) for s in SPLITS if f0 < round(s * FPS) < f1}
    for a, b in prog:
        a, b = round(a * FPS), round(b * FPS)
        if a < f1 and b > f0:
            pts.update((max(a, f0), min(b, f1)))
    pts = sorted(pts)
    for a, b in zip(pts, pts[1:]):
        mid = (a + b) / 2 / FPS
        pieces.append((a / FPS, (b - a) / FPS, any(x <= mid < y for x, y in prog)))
    if mp["title_at"] is not None and t + (f1 - f0) == mp["title_at"]:
        pieces.append((None, mp["title_len"] / FPS, "title"))

frame = os.path.join(assets, "frame.png")
title = os.path.join(assets, "title.png")
venc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-r", "30", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2"]
lst = []
for i, (src, dur, mode) in enumerate([] if REUSE else pieces):
    out = os.path.join(tmp, f"p{i:04d}.mp4")
    if mode == "title":
        run(["-loop", "1", "-t", f"{dur:.3f}", "-i", title, "-f", "lavfi", "-t", f"{dur:.3f}", "-i",
             "anullsrc=r=48000:cl=stereo", "-vf", f"scale={int(1920 * S)}:{int(1080 * S)}", "-shortest"] + venc + [out])
        lst.append(out)
        continue
    call, cin = at("call", src)
    if mode:
        o1, oin = at("out1", src)
        run(["-ss", f"{oin:.3f}", "-t", f"{dur:.3f}", "-i", o1, "-ss", f"{cin:.3f}", "-t", f"{dur:.3f}",
             "-i", call, "-map", "0:v", "-map", "1:a", "-vf", f"scale={int(1920 * S)}:{int(1080 * S)}"] + venc + [out])
    else:
        cw, ch = round(1280 * 1.41 * S), round(720 * 1.41 * S)
        x, y = round(865 * S - cw / 2), round(486 * S - ch / 2)
        run(["-ss", f"{cin:.3f}", "-t", f"{dur:.3f}", "-i", call, "-i", frame, "-filter_complex",
             f"color=black:s={int(1920 * S)}x{int(1080 * S)}:r=30[bg];[0:v]scale={cw}:{ch}[cam];"
             f"[bg][cam]overlay={x}:{y}:shortest=1[a];[1:v]scale={int(1920 * S)}:{int(1080 * S)}[fr];[a][fr]overlay=0:0[v]",
             "-map", "[v]", "-map", "0:a", "-t", f"{dur:.3f}"] + venc + [out])
    lst.append(out)
    if i % 20 == 0:
        print(f"piece {i}/{len(pieces)}", flush=True)
cl = os.path.join(tmp, "list.txt")
open(cl, "w").write("".join(f"file '{p.replace(os.sep, '/')}'\n" for p in lst))
base = REUSE or os.path.join(tmp, "base.mp4")
if not REUSE:
    run(["-f", "concat", "-safe", "0", "-i", cl, "-c", "copy", base])

# cards: slide in from the side, hold, slide out (an approximation of the XML's spring keys)
segs = mp["segs"]


def tmap(s):
    f = s * FPS
    for f0, f1, t in segs:
        if f < f0:
            return t / FPS
        if f0 <= f < f1:
            return (t + f - f0) / FPS
    return mp["total"] / FPS


inputs, chain, last = [], [], "[0:v]"


def card_size(path):
    """The card PNG's own size at the XML's 62.37% scale (battlefields are landscape)."""
    with open(path, "rb") as f:
        w, h = struct.unpack(">II", f.read(24)[16:24])
    return round(w * 0.6237 * S), round(h * 0.6237 * S)


for k, c in enumerate(plan.get("cards", [])):
    a, b = tmap(c["src_in"]), tmap(c["src_out"])
    if b - a < 0.5:
        continue
    cp = os.path.join(assets, "cards", c["id"] + ".png")
    cw, chh = card_size(cp)
    inputs += ["-i", cp]
    xon = (320 if c["side"] == "L" else 1600) * S - cw / 2
    xoff = -cw - 20 if c["side"] == "L" else 1920 * S + 20
    x = (f"if(lt(t,{a + 0.45:.3f}),{xoff}+({xon}-{xoff})*(1-pow(1-(t-{a:.3f})/0.45,3)),"
         f"if(gt(t,{b - 0.35:.3f}),{xon}+({xoff}-{xon})*pow((t-{b - 0.35:.3f})/0.35,2),{xon}))")
    n = len(inputs) // 2
    chain.append(f"[{n}:v]scale={cw}:{chh}[c{k}];{last}[c{k}]overlay=x='{x}':y={538 * S - chh / 2:.0f}:"
                 f"enable='between(t,{a:.3f},{b:.3f})'[v{k}]")
    last = f"[v{k}]"
mus = plan.get("music")
fc = ";".join(chain) if chain else "[0:v]null[v0]"
args = ["-i", base] + inputs
amap = ["-map", "0:a"]
if mus:
    end = (mp["title_at"] or 0) / FPS + mp["title_len"] / FPS + mus.get("tail", 4)
    args += ["-ss", str(mus.get("in", 0)), "-t", f"{end:.3f}", "-i", os.path.join(assets, os.path.basename(mus["file"]))]
    m = args.count("-i") - 1
    fc += (f";[{m}:a]volume={mus.get('level', 0.2)},afade=t=out:st={end - 2:.3f}:d=2[mu];"
           f"[0:a][mu]amix=inputs=2:duration=first:normalize=0[aout]")
    amap = ["-map", "[aout]"]
run(args + ["-filter_complex", fc, "-map", last if chain else "[v0]"] + amap + venc + [OUT])
print("wrote", OUT, "pieces", len(pieces), "tmp", tmp)
