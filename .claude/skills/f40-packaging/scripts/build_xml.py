"""Write the F40 first slice as an FCP7 XML (xmeml v5) sequence that Premiere imports.

Usage: py -3.14 build_xml.py <slice dir> <cuts.json> <plan.json> <angles.json> <out.xml> [--media-root <dir>]

Track layout (bottom to top), all angles cut on the same keeps so any of them can be switched on:
  V1  Call cam (Cas), Basic Motion 141% at (865, 486): the rounded window's framing
  V2  frame.png: arrow background with the window cut out and its shadow (one clip, whole sequence)
  V3  Output 1 program (vMix graphics), enabled only where plan.program says to show it
  V4  cards, left    V5  cards, right   (glowing PNGs, spring fly-in / ease-out keyframes)
  V6  intro title card
  V7  Output 2  V8 Output 3  V9 Output 4  (disabled: the other MultiCorder angles, same cuts)
  A1/A2 Call audio (L/R)   A3/A4 Output 1 audio (disabled)   A5/A6 intro music bed

angles.json: {"timelineXml": "<vMix MultiCorder Timeline xml>", "angles": {"call": "<file>", "out1": ..., "out2": ..., "out3": ..., "out4": ...}}
A recording over 30 min is split by vMix into 00000/00001 files: give that angle a list of its
parts in order ("call": ["<... - 00000.mp4>", "<... - 00001.mp4>"]). Every part keeps its own offset
from the vMix timeline XML, and a keep that crosses the split becomes two clips.
File offsets come from the vMix timeline XML's clip <start> (frames at 60), so the source clock of
cuts.json / plan.json is the vMix timeline clock (build call16k.wav on it: see SKILL.md step 2).
--media-root rewrites the directory of every MultiCorder file (e.g. point the Drive copy at VODS/).
"""
import argparse, json, os, re, struct, subprocess, xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

FPS = 60
W, H = 1920, 1080
CAM = dict(scale=141.0, x=865.0, y=486.0)          # measured off the Mordekaiser nest
CARD = dict(scale=62.37, y=538.0, xL=320.0, xR=1600.0, off=330.0)
FP = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "node_modules", "@remotion",
                  "compositor-win32-x64-msvc", "ffprobe.exe")


def center(x, y, sw=W, sh=H):
    """Premiere's FCP XML Center: the offset of the clip's centre from the frame centre, as a fraction of
    the CLIP'S OWN source size (sw x sh), not the sequence's. Verified in Premiere 26 on 2026-10-17: a
    1280x720 cam sent as (-0.0495, -0.05) came in at 897 x 504, i.e. -63 px / -36 px."""
    return (x - W / 2) / sw, (y - H / 2) / sh


def url(p):
    p = os.path.abspath(p).replace("\\", "/")
    return "file://localhost/" + "/".join(re.sub(r"[ %#]", lambda m: {" ": "%20", "%": "%25", "#": "%23"}[m.group()], s)
                                         for s in p.split("/"))


def probe_frames(path):
    out = subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    return int(round(float(out) * FPS)) if out else 3600 * FPS


ap = argparse.ArgumentParser()
for a in ("slice_dir", "cuts", "plan", "angles", "out"):
    ap.add_argument(a)
ap.add_argument("--media-root")
ap.add_argument("--name", default="F40 First Slice")
A = ap.parse_args()
cuts, plan, ang = (json.load(open(p, encoding="utf-8")) for p in (A.cuts, A.plan, A.angles))
assets = os.path.join(A.slice_dir, "assets")

# ---- offsets and durations from the vMix timeline XML
tl = ET.parse(ang["timelineXml"]).getroot()
offset, fdur = {}, {}
for ci in tl.iter("clipitem"):
    nm = ci.findtext("name")
    if ci.find("file") is not None and ci.find("file").find("pathurl") is not None and nm not in offset:
        offset[nm] = int(ci.findtext("start"))
        fdur[nm] = int(ci.findtext("duration"))
angles = {}
for role, paths in ang["angles"].items():
    parts = []
    for path in ([paths] if isinstance(paths, str) else paths):
        base = os.path.basename(path)
        if A.media_root:
            path = os.path.join(A.media_root, base)
        parts.append(dict(path=path, name=base, off=offset.get(base, 0), dur=fdur.get(base) or probe_frames(path)))
    parts.sort(key=lambda p: p["off"])
    # part k plays until its media ends or part k+1 starts; vMix leaves 0-4 frames between them,
    # and a clip starting in that gap takes part k+1 from its first frame
    for k, p in enumerate(parts):
        p["until"] = min(p["off"] + p["dur"], parts[k + 1]["off"]) if k + 1 < len(parts) else 10 ** 9
    angles[role] = parts


def split_parts(role, a, b):
    """Timeline span [a,b) -> [(part index, a', b')] cut at the angle's file splits."""
    out = []
    for k, p in enumerate(angles[role]):
        lo = a if k == 0 else max(a, angles[role][k - 1]["until"])
        hi = min(b, p["until"])
        if hi > lo:
            out.append((k, lo, hi))
    return out

# ---- timeline segments: keeps in Call frames, with the title card inserted after the cold open
title_after = int(round(plan["title"]["after_src"] * FPS)) if plan.get("title") else None
title_len = int(round(plan["title"]["sec"] * FPS)) if plan.get("title") else 0
segs, pos, title_at = [], 0, None
for f0, f1 in cuts["keeps"]:
    if f1 <= f0:
        continue
    segs.append((f0, f1, pos))
    pos += f1 - f0
    if title_after is not None and title_at is None and f1 >= title_after - 30 and f0 < title_after:
        title_at = pos
        pos += title_len
TOTAL = pos
STILL_DUR = TOTAL + 3600 * FPS  # stills get one long file duration so every use fits inside it


def tmap(src_s, edge="start"):
    """Source seconds (Call clock) -> timeline frame. Inside a cut it snaps to the next kept frame."""
    f = src_s * FPS
    for f0, f1, t in segs:
        if f < f0:
            return t
        if f0 <= f < f1 or (edge == "end" and f == f1):
            return t + int(round(f - f0))
    return TOTAL


def ranges_on(src_ranges, f0, f1):
    """Split one keep [f0,f1) by the program ranges -> [(a, b, on)] in source frames."""
    pts = {f0, f1}
    for a, b in src_ranges:
        a, b = int(round(a * FPS)), int(round(b * FPS))
        if a < f1 and b > f0:
            pts.update((max(a, f0), min(b, f1)))
    pts = sorted(pts)
    out = []
    for a, b in zip(pts, pts[1:]):
        mid = (a + b) / 2 / FPS
        on = any(x <= mid < y for x, y in src_ranges)
        if out and out[-1][2] == on:
            out[-1] = (out[-1][0], b, on)
        else:
            out.append((a, b, on))
    return out


# ---- xml emitters
ids = {"n": 0}
files_done = set()


def nid(prefix):
    ids["n"] += 1
    return f"{prefix}-{ids['n']}"


def file_xml(fid, path, dur, kind, w=None, h=None):
    if fid in files_done:
        return f'<file id="{escape(fid)}"/>'
    files_done.add(fid)
    media = ""
    if kind in ("av", "video", "still"):
        media += (f"<video><duration>{dur}</duration><samplecharacteristics><width>{w}</width>"
                  f"<height>{h}</height></samplecharacteristics></video>")
    if kind in ("av", "audio"):
        media += "<audio><channelcount>2</channelcount></audio>"
    return (f'<file id="{escape(fid)}"><name>{escape(os.path.basename(path))}</name>'
            f"<pathurl>{escape(url(path))}</pathurl><rate><timebase>{FPS}</timebase><ntsc>FALSE</ntsc></rate>"
            f"<duration>{dur}</duration><media>{media}</media></file>")


def motion_xml(scale, cx, cy, keys=None, src=(W, H)):
    """keys: list of (when_frame, x_px, y_px) for Center keyframes; src: the clip's source pixel size."""
    h0, v0 = center(cx, cy, *src)
    if keys:
        kf = "".join(f"<keyframe><when>{w}</when><value><horiz>{center(x, y, *src)[0]:.6f}</horiz>"
                     f"<vert>{center(x, y, *src)[1]:.6f}</vert></value></keyframe>" for w, x, y in keys)
        c = f"<parameter authoringApp=\"PremierePro\"><parameterid>center</parameterid><name>Center</name>{kf}</parameter>"
    else:
        c = (f"<parameter authoringApp=\"PremierePro\"><parameterid>center</parameterid><name>Center</name>"
             f"<value><horiz>{h0:.6f}</horiz><vert>{v0:.6f}</vert></value></parameter>")
    return ("<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory>"
            "<effecttype>motion</effecttype><mediatype>video</mediatype>"
            f"<parameter authoringApp=\"PremierePro\"><parameterid>scale</parameterid><name>Scale</name>"
            f"<valuemin>0</valuemin><valuemax>1000</valuemax><value>{scale}</value></parameter>{c}"
            "</effect></filter>")


def level_xml(keys):
    kf = "".join(f"<keyframe><when>{w}</when><value>{v:.4f}</value></keyframe>" for w, v in keys)
    return ("<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid>"
            "<effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype>"
            f"<parameter><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin>"
            f"<valuemax>3.98109</valuemax>{kf}</parameter></effect></filter>")


def clip(cid, name, start, end, cin, fxml, enabled=True, extra="", src_track=None, dur=None, links=""):
    st = (f"<sourcetrack><mediatype>audio</mediatype><trackindex>{src_track}</trackindex></sourcetrack>"
          if src_track else "")
    return (f'<clipitem id="{escape(cid)}"><name>{escape(name)}</name><duration>{dur or (end - start)}</duration>'
            f"<rate><timebase>{FPS}</timebase><ntsc>FALSE</ntsc></rate><start>{start}</start><end>{end}</end>"
            f"<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><in>{cin}</in><out>{cin + end - start}</out>"
            f"{fxml}{st}{extra}{links}</clipitem>")


def track(items, enabled=True, audio=False, idx=0):
    head = (f'<track premiereTrackType="Stereo" totalExplodedTrackCount="2" currentExplodedTrackIndex="{idx}">'
            f"<outputchannelindex>{idx + 1}</outputchannelindex>" if audio else "<track>")
    return f"{head}{''.join(items)}<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><locked>FALSE</locked></track>"


def angle_clips(role, video=True, chan=None, enabled_fn=lambda a, b: True, fx=""):
    out = []
    for f0, f1, t in segs:
        for a, b, on in ([(f0, f1, True)] if role != "out1" or chan else ranges_on(plan.get("program", []), f0, f1)):
            en = on if (role == "out1" and video) else enabled_fn(a, b)
            for k, a2, b2 in split_parts(role, a, b):
                g = angles[role][k]
                fid = f"file-{role}" + (f"-{k}" if k else "")
                cin = max(0, a2 - g["off"])
                fx_ = file_xml(fid, g["path"], g["dur"], "av", 1280 if role == "call" else 1920, 720 if role == "call" else 1080)
                out.append(clip(nid(role + ("v" if video else f"a{chan}")), g["name"], t + (a2 - f0), t + (b2 - f0), cin,
                                fx_, enabled=en, extra=fx if video else "", src_track=None if video else chan, dur=g["dur"]))
    return out


V = []
# V1 call cam
V.append(track(angle_clips("call", fx=motion_xml(CAM["scale"], CAM["x"], CAM["y"], src=(1280, 720)))))
# V2 frame overlay, one still over the whole sequence
fr = os.path.join(assets, "frame.png")
V.append(track([clip(nid("frame"), "frame.png", 0, TOTAL, 0, file_xml("file-frame", fr, STILL_DUR, "still", W, H), dur=STILL_DUR)]))
# V3 program
V.append(track(angle_clips("out1")))
# V4/V5 cards


def spring(t, damping=14.0, stiffness=100.0, mass=1.0):
    import math
    w0 = math.sqrt(stiffness / mass)
    z = damping / (2 * math.sqrt(stiffness * mass))
    if z < 1:
        wd = w0 * math.sqrt(1 - z * z)
        return 1 - math.exp(-z * w0 * t) * (math.cos(wd * t) + z * w0 / wd * math.sin(wd * t))
    return 1 - math.exp(-w0 * t) * (1 + w0 * t)


def card_keys(side, n):
    """Spring in from off-screen over ~0.8 s, hold, ease out over 0.35 s. Keys every 2 frames while moving."""
    x_on = CARD["xL"] if side == "L" else CARD["xR"]
    x_off = (-CARD["off"]) if side == "L" else (W + CARD["off"])
    keys = []
    ins = min(48, n // 2)
    for f in range(0, ins + 1, 2):
        p = spring(f / FPS)
        keys.append((f, x_off + (x_on - x_off) * p, CARD["y"]))
    outs = min(21, n // 3)
    keys.append((n - outs, x_on, CARD["y"]))
    for f in range(n - outs + 2, n + 1, 2):
        u = (f - (n - outs)) / outs
        keys.append((f, x_on + (x_off - x_on) * u * u, CARD["y"]))
    return keys


def png_size(name):
    """Battlefields are landscape (1119x824), every other card portrait (824x1119). Read from the local copy
    beside the output XML so the Drive twin never reads back from G:."""
    for p in (os.path.join(os.path.dirname(os.path.abspath(A.out)), "assets", "cards", name),
              os.path.join(assets, "cards", name)):
        if os.path.exists(p):
            with open(p, "rb") as f:
                return struct.unpack(">II", f.read(24)[16:24])
    return 824, 1119


lanes = {"L": [], "R": []}
for c in plan.get("cards", []):
    a, b = tmap(c["src_in"]), tmap(c["src_out"], "end")
    if b - a < 30:
        continue
    p = os.path.join(assets, "cards", c["id"] + ".png")
    pw, ph = png_size(c["id"] + ".png")
    lanes[c["side"]].append(clip(nid("card"), f"Fly-In {c['name']}", a, b, 0,
                                 file_xml("file-card-" + c["id"], p, STILL_DUR, "still", pw, ph)
                                 + motion_xml(CARD["scale"], 0, 0, card_keys(c["side"], b - a), src=(pw, ph)),
                                 dur=STILL_DUR))
V.append(track(lanes["L"]))
V.append(track(lanes["R"]))
# V6 title card
if title_at is not None:
    tp = os.path.join(assets, "title.png")
    V.append(track([clip(nid("title"), "title.png", title_at, title_at + title_len, 0,
                         file_xml("file-title", tp, STILL_DUR, "still", W, H), dur=STILL_DUR)]))
else:
    V.append(track([]))
# V7-V9 the other angles, disabled
for role in ("out2", "out3", "out4"):
    if role in angles:
        V.append(track(angle_clips(role, enabled_fn=lambda a, b: False), enabled=True))

Aud = []
for ch in (1, 2):
    Aud.append(track(angle_clips("call", video=False, chan=ch), audio=True, idx=ch - 1))
for ch in (1, 2):
    Aud.append(track(angle_clips("out1", video=False, chan=ch, enabled_fn=lambda a, b: False), audio=True, idx=ch - 1))
mus = plan.get("music")
if mus:
    mp = os.path.join(assets, os.path.basename(mus["file"]))
    local = os.path.join(os.path.dirname(os.path.abspath(A.out)), "assets", os.path.basename(mus["file"]))
    mdur = probe_frames(local if os.path.exists(local) else mp)  # never probe the Drive copy on G:
    end = (title_at or 0) + title_len + int(mus.get("tail", 4) * FPS)
    cin = int(mus.get("in", 0) * FPS)
    lv = mus.get("level", 0.2)
    keys = [(cin, lv), (cin + end - 2 * FPS, lv), (cin + end, 0.0)]
    for ch in (1, 2):
        Aud.append(track([clip(nid("music"), os.path.basename(mp), 0, end, cin,
                               file_xml("file-music", mp, mdur, "audio") + level_xml(keys), src_track=ch, dur=mdur)],
                         audio=True, idx=ch - 1))

markers = "".join(f"<marker><name>{escape(m['name'])}</name><comment>{escape(m.get('comment', ''))}</comment>"
                  f"<in>{tmap(m['src'])}</in><out>-1</out></marker>" for m in plan.get("markers", []))
fmt = (f"<format><samplecharacteristics><width>{W}</width><height>{H}</height><pixelaspectratio>square</pixelaspectratio>"
       f"<rate><timebase>{FPS}</timebase><ntsc>FALSE</ntsc></rate></samplecharacteristics></format>")
xml = (f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="seq-1">'
       f"<name>{escape(A.name)}</name><duration>{TOTAL}</duration><rate><timebase>{FPS}</timebase><ntsc>FALSE</ntsc></rate>"
       f"{markers}<media><video>{fmt}{''.join(V)}</video><audio><numOutputChannels>2</numOutputChannels>"
       f"{''.join(Aud)}</audio></media></sequence></xmeml>\n")
open(A.out, "w", encoding="utf-8").write(xml)
ET.fromstring(xml.split("\n", 2)[2])  # well-formed check
print(f"{A.out}: {TOTAL / FPS / 60:.2f} min, {len(segs)} keeps, title at {title_at}, "
      f"{sum(len(v) for v in lanes.values())} cards, {len(plan.get('program', []))} program ranges")
if not A.media_root:  # the Drive twin has the same clock: one map, beside the local XML
    json.dump({"segs": segs, "title_at": title_at, "title_len": title_len, "total": TOTAL},
              open(os.path.splitext(A.out)[0] + ".map.json", "w"))
