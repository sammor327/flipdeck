"""Compare a saved Premiere .prproj (gzip XML) against the FCP7 XML it was imported from.

Usage: py -3.14 verify_prproj.py <project.prproj> <cut.xml> [--verbose]

Checks, per track item: timeline start/end, source in point, enabled (IsMuted), Motion Position and Scale (static
or keyframed; Premiere stores Position as a fraction of the SEQUENCE frame, the FCP XML's Center is a fraction of
the CLIP's own size), audio clip Level; plus the sequence frame size / rate, media paths and markers.
"""
import argparse, gzip, json, re, sys, xml.etree.ElementTree as ET
from collections import Counter

TPS = 254016000000
FPS = 60000 / 1001
W, H = 1920, 1080
LEVEL_UNIT = 10 ** (-15 / 20)   # Premiere's Level param: 1.0 = +15 dB


def load(path):
    raw = open(path, "rb").read()
    if raw[:2] == b"\x1f\x8b":
        raw = gzip.decompress(raw)
    return raw.decode("utf-8", errors="replace")


def index_objects(x):
    by_id, by_uid = {}, {}
    for m in re.finditer(r'<(\w+) (ObjectID|ObjectUID)="([^"]+)"[^>]*?(/?)>', x):
        if m.group(4) == "/":
            continue
        tag, start = m.group(1), m.start()
        depth, i, end = 1, m.end(), -1
        for t in re.finditer(rf'<{tag}[ >]|</{tag}>', x[i:]):
            if t.group(0) == f"</{tag}>":
                depth -= 1
                if depth == 0:
                    end = i + t.end()
                    break
            else:
                depth += 1
        if end < 0:
            continue
        (by_id if m.group(2) == "ObjectID" else by_uid)[m.group(3)] = (tag, x[start:end])
    return by_id, by_uid


def val(body, name):
    r = re.search(rf"<{name}>([^<]*)</{name}>", body)
    return r.group(1) if r else None


def parse_point(s):
    t, rest = s.split(",", 1)
    a, b = rest.split(",")[0].split(":")
    return int(t), float(a), float(b)


def parse_scalar(s):
    t, rest = s.split(",", 1)
    v = rest.split(",")[0]
    return int(t), (float(v) if v not in ("true", "false") else v)


def read_params(by_id, chain_body):
    """Motion / Volume params reachable from a component chain: {name: {'static': v} | {'keys': [...]}}"""
    out = {}
    for cref in re.findall(r'<Component Index="\d+" ObjectRef="(\d+)"', chain_body):
        comp = by_id.get(cref)
        if not comp:
            continue
        for pref in re.findall(r'<Param Index="\d+" ObjectRef="(\d+)"', comp[1]):
            p = by_id.get(pref)
            if not p:
                continue
            name = val(p[1], "Name")
            if name not in ("Position", "Scale", "Level"):
                continue
            is_point = p[0] == "PointComponentParam"
            kf = val(p[1], "Keyframes")
            # video params carry IsTimeVarying=true alongside their keyframes; audio Level keyframes come without it
            if kf and val(p[1], "IsTimeVarying") != "false":
                out[name] = {"keys": [parse_point(k) if is_point else parse_scalar(k) for k in kf.split(";") if k]}
            else:
                sk = val(p[1], "StartKeyframe")
                out[name] = {"static": (parse_point(sk)[1:] if is_point else parse_scalar(sk)[1])}
    return out


def xml_items(track, file_sizes):
    items = []
    for c in track.findall("clipitem"):
        fid = c.find("file").get("id")
        sw, sh = file_sizes.get(fid, (W, H))
        it = dict(start=int(c.findtext("start")), end=int(c.findtext("end")), cin=int(c.findtext("in")),
                  name=c.findtext("name"), enabled=c.findtext("enabled") == "TRUE", file=fid, sw=sw, sh=sh,
                  motion=None, level=None)
        for eff in c.findall("filter/effect"):
            if eff.findtext("effectid") == "basic":
                mo = {}
                for p in eff.findall("parameter"):
                    pid = p.findtext("parameterid")
                    ks = p.findall("keyframe")
                    if pid == "center":
                        mo["center"] = ([(int(k.findtext("when")), float(k.findtext("value/horiz")), float(k.findtext("value/vert"))) for k in ks]
                                        if ks else (float(p.findtext("value/horiz")), float(p.findtext("value/vert"))))
                    elif pid == "scale":
                        mo["scale"] = [(int(k.findtext("when")), float(k.findtext("value"))) for k in ks] if ks else float(p.findtext("value"))
                it["motion"] = mo
            elif eff.findtext("effectid") == "audiolevels":
                ks = eff.findall("parameter/keyframe")
                it["level"] = ([(int(k.findtext("when")), float(k.findtext("value"))) for k in ks] if ks
                               else float(eff.findtext("parameter/value")))
        items.append(it)
    return items


def exp_frac(h, v, sw, sh):
    """FCP Center (fraction of the clip's own size) -> Premiere Position (fraction of the sequence frame)."""
    return (W / 2 + h * sw) / W, (H / 2 + v * sh) / H


def frames(t):
    return t / TPS * FPS


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prproj"); ap.add_argument("xml"); ap.add_argument("--verbose", action="store_true")
    A = ap.parse_args()
    x = load(A.prproj)
    by_id, by_uid = index_objects(x)

    def ref(body, name):
        r = re.search(rf'<{name}[^>]*Object(U?)Ref="([^"]+)"', body)
        return None if not r else (by_uid if r.group(1) else by_id).get(r.group(2))

    fx = open(A.xml, encoding="utf-8").read()
    root = ET.fromstring(fx.split("\n", 2)[2])
    seq = root.find("sequence")
    xv = seq.findall("media/video/track"); xa = seq.findall("media/audio/track")
    # an exploded stereo pair (two tracks with totalExplodedTrackCount=2) comes back as ONE stereo track in Premiere
    merged = []
    for t in xa:
        if t.get("totalExplodedTrackCount") == "2" and t.get("currentExplodedTrackIndex") == "1" and merged:
            continue
        merged.append(t)
    xa = merged
    xmarkers = [(int(m.findtext("in")), m.findtext("name")) for m in seq.findall("marker")]
    file_sizes = {}
    for f in root.iter("file"):
        w, h = f.findtext("media/video/samplecharacteristics/width"), f.findtext("media/video/samplecharacteristics/height")
        if w:
            file_sizes[f.get("id")] = (int(w), int(h))

    seqs = [(uid, b) for uid, (t, b) in by_uid.items() if t == "Sequence"]
    if len(seqs) != 1:
        print("sequences found:", [val(b, "Name") for _, b in seqs])
    uid, sb = seqs[0]
    print(f"Sequence {val(sb, 'Name')!r}")
    issues, ok = [], Counter()
    pv, pa = [], []
    for grp in re.finditer(r'<Second ObjectRef="(\d+)"', sb):
        g = by_id.get(grp.group(1))
        if not g:
            continue
        gt, gbody = g
        if gt == "VideoTrackGroup":
            fr = int(val(gbody, "FrameRate"))
            print(f"  frame {val(gbody, 'FrameRect')}  rate {fr} ticks = {TPS / fr:.3f} fps")
        for ti, turef in re.findall(r'<Track Index="(\d+)" ObjectURef="([^"]+)"', gbody):
            tr = by_uid.get(turef)
            if not tr:
                continue
            tt, tb = tr
            items = []
            for r in re.findall(r'<TrackItem Index="\d+" ObjectRef="(\d+)"', tb):
                it = by_id.get(r)
                if not it:
                    continue
                ib = it[1]
                # Premiere omits fields at their default, so a clip at the head of the timeline has no <Start>
                d = dict(start=int(val(ib, "Start") or 0), end=int(val(ib, "End")), muted=val(ib, "IsMuted") == "true",
                         name=None, inpt=None, media=None, params={})
                sub = ref(ib, "SubClip")
                if sub:
                    d["name"] = val(sub[1], "Name")
                    clip = ref(sub[1], "Clip")
                    if clip:
                        d["inpt"] = int(val(clip[1], "InPoint"))
                        src = ref(clip[1], "Source"); med = src and ref(src[1], "Media")
                        if med:
                            d["media"] = val(med[1], "ActualMediaFilePath") or val(med[1], "FilePath")
                comps = ref(ib, "Components")
                if comps:
                    d["params"] = read_params(by_id, comps[1])
                items.append(d)
            items.sort(key=lambda d: d["start"])
            (pv if tt == "VideoClipTrack" else pa).append((tt, items))
    print(f"  video tracks {len(pv)} (xml {len(xv)}), audio tracks {len(pa)} (xml {len(xa)})")
    media = Counter()
    for _, items in pv + pa:
        for d in items:
            if d["media"]:
                media[d["media"].rsplit("\\", 1)[0]] += 1
    print("  media folders:")
    for k, n in media.most_common():
        print(f"    {n:4d}  {k}")

    def check_track(label, xitems, pitems, audio=False):
        if len(xitems) != len(pitems):
            issues.append(f"{label}: {len(xitems)} xml clips vs {len(pitems)} in Premiere")
        for xi, pi in zip(sorted(xitems, key=lambda d: d["start"]), pitems):
            tag = f"{label} {xi['name']} @{xi['start']}"
            s, e = frames(pi["start"]), frames(pi["end"])
            if abs(s - xi["start"]) > 0.51 or abs(e - xi["end"]) > 0.51:
                issues.append(f"{tag}: timeline {s:.2f}-{e:.2f} vs xml {xi['start']}-{xi['end']}")
            else:
                ok["timing"] += 1
            if pi["inpt"] is not None:
                if abs(frames(pi["inpt"]) - xi["cin"]) > 0.51:
                    issues.append(f"{tag}: in point {frames(pi['inpt']):.2f} vs xml {xi['cin']}")
                else:
                    ok["in"] += 1
            if (not pi["muted"]) != xi["enabled"]:
                issues.append(f"{tag}: enabled {not pi['muted']} vs xml {xi['enabled']}")
            else:
                ok["enabled"] += 1
            if audio:
                if xi["level"] is not None:
                    lv = pi["params"].get("Level")
                    # Premiere stores Level as linear gain / 10^(15/20): 1.0 (0 dB) -> 0.177828, 0.35 (-9 dB) -> 0.0622
                    if isinstance(xi["level"], list):
                        keys = lv.get("keys") if lv else None
                        if not keys:
                            issues.append(f"{tag}: level keyframes missing ({lv})")
                        elif len(keys) != len(xi["level"]):
                            issues.append(f"{tag}: level keyframe count {len(keys)} vs xml {len(xi['level'])}")
                        else:
                            worst = max(max(abs(frames(t) - w), abs(v / LEVEL_UNIT - x_) / max(x_, 0.01))
                                        for (w, x_), (t, v) in zip(xi["level"], keys))
                            if worst > 0.51:
                                issues.append(f"{tag}: level keyframes off by {worst:.2f} (frames or relative)")
                            else:
                                ok["level_keys"] += 1
                                if A.verbose:
                                    print(f"    {tag}: {len(keys)} level keys " + ", ".join(f"{frames(t):.0f}f={20 * __import__('math').log10(max(v / LEVEL_UNIT, 1e-6)):.1f}dB" for t, v in keys))
                    else:
                        got = lv.get("static") / LEVEL_UNIT if lv and lv.get("static") is not None else None
                        if got is None or abs(got - xi["level"]) > 0.01:
                            issues.append(f"{tag}: level {got} vs xml {xi['level']}")
                        else:
                            ok["level"] += 1
                continue
            mo = xi["motion"]
            P, S = pi["params"].get("Position"), pi["params"].get("Scale")
            if not mo:
                pos = P.get("static") if P else None; sc = S.get("static") if S else None
                if (pos and (abs(pos[0] - 0.5) > 1e-3 or abs(pos[1] - 0.5) > 1e-3)) or (sc is not None and abs(sc - 100) > 1e-2):
                    issues.append(f"{tag}: unexpected motion {pos} {sc}")
                else:
                    ok["nomotion"] += 1
                continue
            if P is None or S is None:
                issues.append(f"{tag}: motion missing in Premiere ({list(pi['params'])})")
                continue
            c, sc = mo.get("center"), mo.get("scale")
            if isinstance(c, tuple):
                ex, ey = exp_frac(c[0], c[1], xi["sw"], xi["sh"])
                got = P.get("static")
                if not got or abs(got[0] - ex) * W > 0.6 or abs(got[1] - ey) * H > 0.6:
                    issues.append(f"{tag}: position {got and (round(got[0] * W, 1), round(got[1] * H, 1))} vs expected ({ex * W:.1f}, {ey * H:.1f})")
                else:
                    ok["position"] += 1
                gs = S.get("static")
                if gs is None or abs(gs - sc) > 0.02:
                    issues.append(f"{tag}: scale {gs} vs expected {sc}")
                else:
                    ok["scale"] += 1
            else:
                pk, sk = P.get("keys"), S.get("keys")
                if not pk or not sk:
                    issues.append(f"{tag}: keyframes missing (pos {bool(pk)} scale {bool(sk)})")
                    continue
                if len(pk) != len(c) or len(sk) != len(sc):
                    issues.append(f"{tag}: keyframe counts pos {len(pk)}/{len(c)} scale {len(sk)}/{len(sc)}")
                worst = 0
                for (w, h_, v), (t, gx, gy) in zip(c, pk):
                    ex, ey = exp_frac(h_, v, xi["sw"], xi["sh"])
                    worst = max(worst, abs(gx - ex) * W, abs(gy - ey) * H, abs(frames(t) - w) * 10)
                for (w, s_), (t, gs) in zip(sc, sk):
                    worst = max(worst, abs(gs - s_))
                if worst > 0.6:
                    issues.append(f"{tag}: keyframes off by up to {worst:.2f} px/%")
                else:
                    ok["keyframes"] += 1
                    if A.verbose:
                        xs = [round(gx * W) for _, gx, _ in pk]
                        print(f"    {tag}: {len(pk)} keys x {xs[0]} -> hold {Counter(xs).most_common(1)[0][0]} -> {xs[-1]}, "
                              f"y {round(pk[-1][2] * H)}, scale {sk[0][1]:.1f}->{sk[-1][1]:.1f}")

    for i, (xt, (tt, pit)) in enumerate(zip(xv, pv), 1):
        check_track(f"V{i}", xml_items(xt, file_sizes), pit)
    for i, (xt, (tt, pit)) in enumerate(zip(xa, pa), 1):
        check_track(f"A{i}", xml_items(xt, file_sizes), pit, audio=True)

    pm = []
    for t, b in by_id.values():
        if t == "Marker":
            j = val(b, "DVAMarker")
            if j:
                try:
                    d = json.loads(j.replace("&amp;", "&").replace("&quot;", '"'))["DVAMarker"]
                    pm.append((round(d["mStartTime"]["ticks"] / TPS * FPS), d["mName"]))
                except Exception as e:
                    issues.append(f"marker json: {e}")
    pm_set = Counter(pm); xm_set = Counter((f, n) for f, n in xmarkers)
    print(f"  markers: xml {len(xmarkers)}, Premiere {len(pm)} ({len(pm_set)} distinct)")
    missing = [m for m in xm_set if m not in pm_set]
    if missing:
        issues.append(f"markers missing in Premiere: {missing[:5]}")
    dup = [m for m, n in pm_set.items() if n > 1]
    if dup:
        print(f"  NOTE: {len(dup)} markers stored {pm_set[dup[0]]}x each (e.g. {dup[0]})")
    print("  ok:", dict(ok))
    print(f"  issues: {len(issues)}")
    for s in issues[:40]:
        print("   -", s)


if __name__ == "__main__":
    main()
