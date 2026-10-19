"""Write a cut as an FCP7 XML (xmeml v5) sequence Premiere Pro imports, every piece a native clip.

Usage: py -3.14 build_xml.py <cut.json> <package dir> <out.xml> --media local|drive [--name "..."]

Track layout (bottom to top). Every angle is cut on every segment so any of them can be switched on:
  V1  Overhead Cam       (enabled where the cut uses it; Basic Motion 78.54% at (754, 540) = the SS game window)
  V2  Full Table Cam     V3  Nack & Yamato Cam     V4  Prismat & Kangas Cam   (enabled where used)
  V5  SIDEBAR (412x1080 ProRes 4444, the SS 2v2 sidebar; faces version has the live face windows baked in)
      or SCORE BUG strip (1920x150) on camera segments, source-time aligned per segment
  V6  EVENT LINE: the bottom band (1508x116 ProRes 4444)     V7  TOP BAND: title/format/venue still
  V8  CARDS left   V9  CARDS right: the fly-in PNGs (glow baked) with Center + Scale keyframes
  V10 SLATE (first clip only)
  A1..A5  Nack, Yamato, Prismat, Kangas, Cas isolated stems, cut per segment with the segment's level
  A6/A7   SFX: fly-in whoosh and score pip (stereo)     A8/A9  music beds (stereo, keyframed levels) when the cut has them
  Markers: one per segment with its note; CHECK markers on the score calls that were inferred from the talk.

Timebase 60 drop-frame (59.94), like the LAV SYNC sequence. The package dir holds assets/ (cards, sfx, slate,
overlay strips); --media picks the F: originals + local stems or the Drive paths.
"""
import argparse, json, math, os, re, struct, subprocess, sys, xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C
import overlay as ov

TB = 60
FPS = C.FPS
W, H = 1920, 1080


def fr(sec):
    return int(round(sec * FPS))


def center(x, y, sw, sh):
    """Premiere FCP-XML Center: offset of the clip centre from the frame centre as a fraction of the CLIP'S size."""
    return (x - W / 2) / sw, (y - H / 2) / sh


def url(p):
    p = os.path.abspath(p).replace("\\", "/")
    return "file://localhost/" + "/".join(re.sub(r"[ %#]", lambda m: {" ": "%20", "%": "%25", "#": "%23"}[m.group()], s)
                                         for s in p.split("/"))


def probe_frames(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    if not out:
        raise SystemExit(f"ffprobe could not read {path}")
    return int(round(float(out) * FPS))


def png_size(path):
    with open(path, "rb") as f:
        return struct.unpack(">II", f.read(24)[16:24])


ids = {"n": 0}
files_done = set()


def nid(p):
    ids["n"] += 1
    return f"{p}-{ids['n']}"


def file_xml(fid, path, dur, kind, w=None, h=None, channels=2):
    if fid in files_done:
        return f'<file id="{escape(fid)}"/>'
    files_done.add(fid)
    media = ""
    if kind in ("av", "video", "still"):
        media += f"<video><duration>{dur}</duration><samplecharacteristics><width>{w}</width><height>{h}</height></samplecharacteristics></video>"
    if kind in ("av", "audio"):
        media += f"<audio><channelcount>{channels}</channelcount></audio>"
    return (f'<file id="{escape(fid)}"><name>{escape(os.path.basename(path))}</name><pathurl>{escape(url(path))}</pathurl>'
            f"<rate><timebase>{TB}</timebase><ntsc>TRUE</ntsc></rate><duration>{dur}</duration><media>{media}</media></file>")


def motion_xml(scale, cx, cy, src, keys=None):
    """keys: list of (frame, x, y, scale) keyframes; else a static Center/Scale."""
    sw, sh = src
    if keys:
        ck = "".join(f"<keyframe><when>{w}</when><value><horiz>{center(x, y, sw, sh)[0]:.6f}</horiz><vert>{center(x, y, sw, sh)[1]:.6f}</vert></value></keyframe>"
                     for w, x, y, s in keys)
        sk = "".join(f"<keyframe><when>{w}</when><value>{s:.4f}</value></keyframe>" for w, x, y, s in keys)
        c = f'<parameter authoringApp="PremierePro"><parameterid>center</parameterid><name>Center</name>{ck}</parameter>'
        s_ = (f'<parameter authoringApp="PremierePro"><parameterid>scale</parameterid><name>Scale</name>'
              f"<valuemin>0</valuemin><valuemax>1000</valuemax>{sk}</parameter>")
    else:
        h0, v0 = center(cx, cy, sw, sh)
        c = (f'<parameter authoringApp="PremierePro"><parameterid>center</parameterid><name>Center</name>'
             f"<value><horiz>{h0:.6f}</horiz><vert>{v0:.6f}</vert></value></parameter>")
        s_ = (f'<parameter authoringApp="PremierePro"><parameterid>scale</parameterid><name>Scale</name>'
              f"<valuemin>0</valuemin><valuemax>1000</valuemax><value>{scale:.4f}</value></parameter>")
    return ("<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory>"
            f"<effecttype>motion</effecttype><mediatype>video</mediatype>{s_}{c}</effect></filter>")


def level_xml(level):
    return ("<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory>"
            "<effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid>"
            f"<name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>{level:.4f}</value></parameter></effect></filter>")


def clip(cid, name, start, end, cin, fxml, enabled=True, extra="", src_track=None, dur=None):
    st = f"<sourcetrack><mediatype>audio</mediatype><trackindex>{src_track}</trackindex></sourcetrack>" if src_track else ""
    return (f'<clipitem id="{escape(cid)}"><name>{escape(name)}</name><duration>{dur or (end - start)}</duration>'
            f"<rate><timebase>{TB}</timebase><ntsc>TRUE</ntsc></rate><start>{start}</start><end>{end}</end>"
            f"<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><in>{cin}</in><out>{cin + end - start}</out>{fxml}{st}{extra}</clipitem>")


def track(items, enabled=True, audio=False, mono=False, idx=0):
    if audio:
        head = (f'<track premiereTrackType="Mono" totalExplodedTrackCount="1" currentExplodedTrackIndex="0"><outputchannelindex>1</outputchannelindex>'
                if mono else
                f'<track premiereTrackType="Stereo" totalExplodedTrackCount="2" currentExplodedTrackIndex="{idx}"><outputchannelindex>{idx + 1}</outputchannelindex>')
    else:
        head = "<track>"
    return f"{head}{''.join(items)}<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><locked>FALSE</locked></track>"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cut"); ap.add_argument("pkg"); ap.add_argument("out")
    ap.add_argument("--media", choices=["local", "drive"], default="local")
    ap.add_argument("--name")
    A = ap.parse_args()
    cut = C.load_cut(A.cut)
    game = ov.Game(os.path.join(os.path.dirname(os.path.abspath(A.cut)), cut.get("game", "game.json")))
    assets = os.path.join(A.pkg, "a")
    local_assets = os.path.join(os.path.dirname(os.path.abspath(A.out)), "a")  # probe sizes here, never on G:
    if not os.path.isdir(local_assets):
        local_assets = assets
    cam_dur = probe_frames(C.ANGLES["overhead"]["local"])
    key = A.media
    if key == "drive":
        stem_path = lambda n: os.path.join(C.STEMS_DRIVE, C.STEM_FILES[n])
    else:
        # local stems: $STEMS_LOCAL_DIR, <pkg>/stems, <pkg>/../stems (the EDIT folder's shared copy), then the scratch copy
        cands = [os.environ.get("STEMS_LOCAL_DIR"), os.path.join(A.pkg, "stems"),
                 os.path.join(os.path.dirname(os.path.abspath(A.pkg)), "stems"), C.STEMS_LOCAL]
        stems_dir = next((d for d in cands if d and all(os.path.exists(os.path.join(d, n + ".wav")) for n in C.SPEAKERS)), None)
        if not stems_dir:
            raise SystemExit("no folder with all five stems: " + ", ".join(str(c) for c in cands))
        stem_path = lambda n: os.path.join(stems_dir, n + ".wav")

    # timeline: slate then segments
    pos = 0
    slate_len = fr(cut["slate"]["seconds"]) if cut.get("slate") else 0
    pos += slate_len
    segs = []
    for s in cut["segs"]:
        s = dict(s)
        s["t0"] = pos
        s["len"] = fr(s["b"]) - fr(s["a"])
        pos += s["len"]
        segs.append(s)
    TOTAL = pos
    STILL = TOTAL + 3600 * TB

    def tmap(src):
        """Source seconds -> timeline frame (inside a kept segment), else None."""
        f = fr(src)
        for s in segs:
            if fr(s["a"]) <= f < fr(s["b"]):
                return s["t0"] + f - fr(s["a"])
        return None

    V = []
    # V1..V4 angles
    for angle in ("overhead", "table", "nackyam", "priskan"):
        items = []
        path = C.ANGLES[angle][key]
        for s in segs:
            fx = ""
            if angle == "overhead" and s["mode"] in ("top", "faces"):
                fx = motion_xml(100 * ov.WIN["w"] / W, ov.WIN["x"] + ov.WIN["w"] / 2, ov.WIN["y"] + ov.WIN["h"] / 2, (W, H))
            items.append(clip(nid(angle), C.ANGLES[angle]["label"], s["t0"], s["t0"] + s["len"], fr(s["a"]),
                              file_xml("file-" + angle, path, cam_dur, "av", W, H), enabled=(s["angle"] == angle),
                              extra=fx, dur=cam_dur))
        V.append(track(items))
    # V5 sidebar / score-bug strips, V6 bottom band (event line), V7 top band still
    side_items, band_items, top_items = [], [], []
    ixp = os.path.join(local_assets, "ov", "index.json")
    ov_index = json.load(open(ixp)) if os.path.exists(ixp) else {}

    def ov_in(name, s):
        return fr(s["a"] - ov_index.get(name, {}).get("start", s["a"]))
    SW, SH = W - ov.WIN["w"], H                            # 412 x 1080 at x 1508
    BW, BH = ov.WIN["w"], H - ov.WIN["y"] - ov.WIN["h"]    # 1508 x 116 at y 964
    for s in segs:
        if s["mode"] == "cam":
            name = f"t{s['i']:03d}.mov"
            lp = os.path.join(local_assets, "ov", name)
            if os.path.exists(lp):
                dur = probe_frames(lp)
                side_items.append(clip(nid("ov"), f"SCORE BUG {C.mmss(s['a'])}", s["t0"], s["t0"] + s["len"], ov_in(name, s),
                                       file_xml("file-" + name, os.path.join(assets, "ov", name), dur, "video", 1920, 150),
                                       extra=motion_xml(100, W / 2, 75, (1920, 150)), dur=dur))
            continue
        name = f"s{s['i']:03d}.mov"
        lp = os.path.join(local_assets, "ov", name)
        if os.path.exists(lp):
            dur = probe_frames(lp)
            side_items.append(clip(nid("ov"), f"SIDEBAR {s['mode']} {C.mmss(s['a'])}", s["t0"], s["t0"] + s["len"], ov_in(name, s),
                                   file_xml("file-" + name, os.path.join(assets, "ov", name), dur, "video", SW, SH),
                                   extra=motion_xml(100, ov.WIN["w"] + SW / 2, H / 2, (SW, SH)), dur=dur))
        name = f"b{s['i']:03d}.mov"
        lp = os.path.join(local_assets, "ov", name)
        if os.path.exists(lp):
            dur = probe_frames(lp)
            band_items.append(clip(nid("ov"), f"EVENT LINE {C.mmss(s['a'])}", s["t0"], s["t0"] + s["len"], ov_in(name, s),
                                   file_xml("file-" + name, os.path.join(assets, "ov", name), dur, "video", BW, BH),
                                   extra=motion_xml(100, BW / 2, ov.WIN["y"] + ov.WIN["h"] + BH / 2, (BW, BH)), dur=dur))
        tp = os.path.join(assets, "ov", "top.png")
        if os.path.exists(os.path.join(local_assets, "ov", "top.png")):
            top_items.append(clip(nid("ov"), "TOP BAND", s["t0"], s["t0"] + s["len"], 0,
                                  file_xml("file-top", tp, STILL, "still", BW, ov.WIN["y"]),
                                  extra=motion_xml(100, BW / 2, ov.WIN["y"] / 2, (BW, ov.WIN["y"])), dur=STILL))
    V.append(track(side_items)); V.append(track(band_items)); V.append(track(top_items))
    # V6/V7 cards
    lanes = {"L": [], "R": []}
    n_cards = 0
    for s in segs:
        if not s["flyins"]:
            continue
        for e, a, b in game.flyins(s["a"], s["b"], s["mode"]):
            a2, b2 = max(a, s["a"]), min(b, s["b"])
            if b2 - a2 < 0.4:
                continue
            side = s.get("flySide") or e.get("side") or ("L" if e["team"] == "A" else "R")
            pid = e["card"]
            cp = os.path.join(assets, "cards", pid + ".png")
            pw, ph = png_size(os.path.join(local_assets, "cards", pid + ".png"))
            body_h = ph - 2 * 40
            landscape = pw > ph
            keys = card_keys(s["mode"], side, a, b, a2, b2, pw, ph, body_h, landscape)
            t0 = s["t0"] + fr(a2) - fr(s["a"])
            t1 = s["t0"] + fr(b2) - fr(s["a"])
            lanes[side].append(clip(nid("card"), f"Fly-In {e.get('name', pid)}", t0, t1, 0,
                                    file_xml("file-card-" + pid, cp, STILL, "still", pw, ph)
                                    + motion_xml(100, 0, 0, (pw, ph), keys), dur=STILL))
            n_cards += 1
    V.append(track(lanes["L"]))
    V.append(track(lanes["R"]))
    # V8 slate
    if slate_len:
        sp = os.path.join(assets, "slate.png")
        V.append(track([clip(nid("slate"), "slate.png", 0, slate_len, 0, file_xml("file-slate", sp, STILL, "still", W, H), dur=STILL)]))

    Aud = []
    for name in C.SPEAKERS:
        items = []
        for s in segs:
            g = C.gains(s)[name]
            items.append(clip(nid("a" + name), f"{name} ISOLATED", s["t0"], s["t0"] + s["len"], fr(s["a"]),
                              file_xml("file-stem-" + name, stem_path(name), cam_dur, "audio", channels=1) + level_xml(g),
                              src_track=1, dur=cam_dur))
        Aud.append(track(items, audio=True, mono=True))
    # SFX stereo pair
    sfx_items = {1: [], 2: []}
    sfx_local = os.path.join(local_assets, "sfx")
    wh_dur = probe_frames(os.path.join(sfx_local, "whoosh.wav")); pip_dur = probe_frames(os.path.join(sfx_local, "pip.wav"))
    n_sfx = 0
    for s in segs:
        evs = []
        if s["flyins"]:
            evs += [(a, "whoosh") for e, a, b in game.flyins(s["a"], s["b"], s["mode"]) if a >= s["a"] - 0.05 and a < s["b"]]
        evs += [(e["t"], "pip") for e in game.events if e["type"] == "score" and s["a"] <= e["t"] < s["b"]]
        for t, kind in evs:
            t0 = s["t0"] + fr(t) - fr(s["a"])
            src = os.path.join(assets, "sfx", "whoosh.wav" if kind == "whoosh" else "pip.wav")
            d = wh_dur if kind == "whoosh" else pip_dur
            d = min(d, s["t0"] + s["len"] - t0)
            if d <= 0:
                continue
            for ch in (1, 2):
                sfx_items[ch].append(clip(nid("sfx"), kind, t0, t0 + d, 0,
                                          file_xml("file-sfx-" + kind, src, wh_dur if kind == "whoosh" else pip_dur, "audio")
                                          + level_xml(C.SFX_GAIN[kind]), src_track=ch, dur=wh_dur if kind == "whoosh" else pip_dur))
            n_sfx += 1
    for ch in (1, 2):
        Aud.append(track(sfx_items[ch], audio=True, idx=ch - 1))

    # music beds (stereo pair) with keyframed levels on the clip's own clock
    mus_items = {1: [], 2: []}
    for k, cue in enumerate(cut.get("music", [])):
        mp = os.path.join(assets, "music", "bed.mp3")
        lp = os.path.join(local_assets, "music", "bed.mp3")
        mdur = probe_frames(lp if os.path.exists(lp) else C.music_path(cue["file"]))
        t0, t1 = fr(cue["start"]), fr(cue["end"])
        cin = fr(cue["in"])
        keys = [(fr(t - cue["start"]), 10 ** (db / 20)) for t, db in cue["levels"]]
        kf = "".join(f"<keyframe><when>{w}</when><value>{v:.4f}</value></keyframe>" for w, v in keys)
        lv = ("<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory>"
              "<effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid>"
              f"<name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax>{kf}</parameter></effect></filter>")
        for ch in (1, 2):
            mus_items[ch].append(clip(nid("music"), f"BED {cue.get('label', os.path.basename(cue['file']))}", t0, t1, cin,
                                      file_xml("file-music-bed", mp, mdur, "audio") + lv,
                                      src_track=ch, dur=mdur))
    if cut.get("music"):
        for ch in (1, 2):
            Aud.append(track(mus_items[ch], audio=True, idx=ch - 1))

    markers = []
    for s in segs:
        markers.append(f"<marker><name>{escape(s['note'])}</name><comment>{escape(f'{s['angle']} {C.mmss_f(s['a'])}-{C.mmss_f(s['b'])} source')}</comment>"
                       f"<in>{s['t0']}</in><out>-1</out></marker>")
    for e in game.events:
        if e["type"] == "score" and ("hold" in (e.get("note") or "").lower() or e.get("check")):
            tf = tmap(e["t"])
            if tf is not None:
                markers.append(f"<marker><name>CHECK score: {escape(e.get('note', ''))}</name><comment>inferred from the talk, confirm on the table</comment><in>{tf}</in><out>-1</out></marker>")
    fmt = (f"<format><samplecharacteristics><width>{W}</width><height>{H}</height><pixelaspectratio>square</pixelaspectratio>"
           f"<rate><timebase>{TB}</timebase><ntsc>TRUE</ntsc></rate></samplecharacteristics></format>")
    name = A.name or cut.get("name", "C9 ARAM Game 2")
    xml = (f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="seq-1"><name>{escape(name)}</name>'
           f"<duration>{TOTAL}</duration><rate><timebase>{TB}</timebase><ntsc>TRUE</ntsc></rate>{''.join(markers)}"
           f"<media><video>{fmt}{''.join(V)}</video><audio><numOutputChannels>2</numOutputChannels>{''.join(Aud)}</audio></media></sequence></xmeml>\n")
    os.makedirs(os.path.dirname(os.path.abspath(A.out)), exist_ok=True)
    open(A.out, "w", encoding="utf-8").write(xml)
    ET.fromstring(xml.split("\n", 2)[2])
    json.dump({"segs": [{"i": s["i"], "t0": s["t0"], "len": s["len"], "a": s["a"], "b": s["b"], "angle": s["angle"], "mode": s["mode"]} for s in segs],
               "slate": slate_len, "total": TOTAL}, open(os.path.splitext(A.out)[0] + ".map.json", "w"), indent=0)
    print(f"{A.out}: {TOTAL / FPS / 60:.2f} min, {len(segs)} segments, {n_cards} fly-ins, {n_sfx} sfx, media={A.media}")


def card_keys(mode, side, a, b, a2, b2, pw, ph, body_h, landscape):
    """Center + Scale keyframes (per 2 frames while moving) matching overlay.py's fly-in, on the clip's own clock."""
    if mode == "cam":
        h = 648; rest = (320 if side == "L" else 1600, 538)
    else:
        h = 420; rest = (1338, 540)
    if landscape:
        h = int(h * 0.78)
    s_rest = 100.0 * h / body_h
    cw = pw * s_rest / 100
    x_off = -cw if side == "L" else W + cw
    keys = []
    n = fr(b2) - fr(a2)
    offset = a2 - a  # the clip may start mid-flight when a segment starts inside the fly-in

    def at(f):
        t = offset + f / FPS
        age, left = t, (b - a) - t
        x, y, sc = rest[0], rest[1], s_rest
        if age < 0.9:
            x = x_off + (rest[0] - x_off) * ov.spring(age)
        if mode == "cam":
            if left < 0.35:
                u = 1 - left / 0.35
                x = rest[0] + (x_off - rest[0]) * u * u
        else:
            if left < 0.45:
                u = ov.ease_in_out(1 - left / 0.45)
                slot = (1550 + 84, 552 + 84)
                x = rest[0] + (slot[0] - rest[0]) * u
                y = rest[1] + (slot[1] - rest[1]) * u
                sc = s_rest * (1 + (168 / h - 1) * u)
        return (f, x, y, sc)

    f = 0
    while f <= n:
        t = offset + f / FPS
        moving = t < 0.95 or ((b - a) - t) < 0.5
        keys.append(at(f))
        f += 2 if moving else max(2, min(60, n - f) if n - f > 0 else 2)
        if not moving and f < n:
            # jump straight to the start of the exit
            exit_start = int(((b - a) - 0.5 - offset) * FPS)
            if exit_start > f:
                f = exit_start
    if keys[-1][0] != n:
        keys.append(at(n))
    return keys


if __name__ == "__main__":
    main()
