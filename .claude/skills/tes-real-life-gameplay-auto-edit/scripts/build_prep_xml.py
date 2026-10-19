"""The PREP timeline for an editor: one FCP7 XML with the whole recording, every angle stacked at 0, a CLOSEUP
track per person (the angle punched in on that seat with Basic Motion, so the editor razors and enables instead of
keyframing), every isolated stem ON, the raw lavs OFF, and a marker for every game event known so far.

Usage: py -3.14 build_prep_xml.py <project.json> <out.xml> [--media local|drive|proxy] [--game game.json] [--name "..."]
  --media proxy points the angles at <Proxies>/<short>_Proxy.mp4 (from make_proxies.py) for an offline edit;
  relink to the originals in Premiere when the cut is locked (or import the local twin and copy the sequence).
"""
import argparse, json, os, re, subprocess, xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C

W, H = 1920, 1080
FPS = C.FPS
TB = 60 if FPS > 50 else 30
NTSC = "TRUE" if abs(FPS - round(FPS)) > 0.01 else "FALSE"


def fr(sec):
    return int(round(sec * FPS))


def url(p):
    p = os.path.abspath(p).replace("\\", "/")
    return "file://localhost/" + "/".join(re.sub(r"[ %#]", lambda m: {" ": "%20", "%": "%25", "#": "%23"}[m.group()], s) for s in p.split("/"))


def probe_frames(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    if not out:
        raise SystemExit(f"ffprobe could not read {path}")
    return int(round(float(out) * FPS))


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
    if kind in ("av", "video"):
        media += f"<video><duration>{dur}</duration><samplecharacteristics><width>{w}</width><height>{h}</height></samplecharacteristics></video>"
    if kind in ("av", "audio"):
        media += f"<audio><channelcount>{channels}</channelcount></audio>"
    return (f'<file id="{escape(fid)}"><name>{escape(os.path.basename(path))}</name><pathurl>{escape(url(path))}</pathurl>'
            f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate><duration>{dur}</duration><media>{media}</media></file>")


def motion_xml(scale, cx, cy):
    h0, v0 = (cx - W / 2) / W, (cy - H / 2) / H   # FCP Center: fraction of the clip's own size (1920x1080 here)
    return ("<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory>"
            "<effecttype>motion</effecttype><mediatype>video</mediatype>"
            f'<parameter authoringApp="PremierePro"><parameterid>scale</parameterid><name>Scale</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>{scale:.4f}</value></parameter>'
            f'<parameter authoringApp="PremierePro"><parameterid>center</parameterid><name>Center</name><value><horiz>{h0:.6f}</horiz><vert>{v0:.6f}</vert></value></parameter>'
            "</effect></filter>")


def clip(cid, name, start, end, cin, fxml, enabled=True, extra="", src_track=None, dur=None):
    st = f"<sourcetrack><mediatype>audio</mediatype><trackindex>{src_track}</trackindex></sourcetrack>" if src_track else ""
    return (f'<clipitem id="{escape(cid)}"><name>{escape(name)}</name><duration>{dur or (end - start)}</duration>'
            f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate><start>{start}</start><end>{end}</end>"
            f"<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><in>{cin}</in><out>{cin + end - start}</out>{fxml}{st}{extra}</clipitem>")


def track(items, enabled=True, audio=False, mono=False, idx=0):
    if audio:
        head = ('<track premiereTrackType="Mono" totalExplodedTrackCount="1" currentExplodedTrackIndex="0"><outputchannelindex>1</outputchannelindex>'
                if mono else f'<track premiereTrackType="Stereo" totalExplodedTrackCount="2" currentExplodedTrackIndex="{idx}"><outputchannelindex>{idx + 1}</outputchannelindex>')
    else:
        head = "<track>"
    return f"{head}{''.join(items)}<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><locked>FALSE</locked></track>"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("out")
    ap.add_argument("--media", choices=["local", "drive", "proxy"], default="local")
    ap.add_argument("--proxies", help="proxy folder (default: Proxies beside the first angle)")
    ap.add_argument("--game", help="game.json whose events become markers")
    ap.add_argument("--name")
    A = ap.parse_args()
    P = C.P
    first_local = next(iter(C.ANGLES.values()))["local"]
    proxies = A.proxies or os.path.join(os.path.dirname(first_local), "Proxies")

    def angle_path(key):
        a = C.ANGLES[key]
        if A.media == "proxy":
            return os.path.join(proxies, f"{a['short']}_Proxy.mp4")
        return a[A.media] if A.media in a else a["local"]

    total = fr(C.DURATION) if C.DURATION else probe_frames(angle_path(C.TOP_ANGLE or next(iter(C.ANGLES))))
    # angle order: top first, then wide, then team cams, then anything else
    order = sorted(C.ANGLES, key=lambda k: {"top": 0, "wide": 1, "team": 2}.get(C.ANGLES[k]["kind"], 3))
    V = []
    durs = {}
    for k in order:
        p = angle_path(k)
        durs[k] = probe_frames(p) if os.path.exists(p) else total
        V.append(track([clip(nid(k), C.ANGLES[k]["label"], 0, total, 0,
                             file_xml("file-" + k, p, durs[k], "av", W, H), enabled=(k == order[0]), dur=durs[k])]))
    # closeups: the host first, then each team's players
    names = ([C.HOST] if C.HOST and C.HOST in C.CLOSEUPS else []) + [pid for t, tm in sorted(C.TEAMS.items()) for pid in tm["players"] if pid in C.CLOSEUPS]
    for pid in names:
        ang, (x, y, w, h) = C.CLOSEUPS[pid]
        s = W / w
        cx = W / 2 - (x + w / 2 - W / 2) * s
        cy = H / 2 - (y + h / 2 - H / 2) * s
        p = angle_path(ang)
        V.append(track([clip(nid("cu"), f"CLOSEUP {pid}", 0, total, 0, file_xml("file-" + ang, p, durs[ang], "av", W, H),
                             enabled=False, extra=motion_xml(100 * s, cx, cy), dur=durs[ang])]))
    Aud = []
    # stems: Drive mode reads the SYNCED LAVS originals; otherwise $STEMS_LOCAL_DIR, <out>/stems, <out>/../stems, the manifest
    out_dir = os.path.dirname(os.path.abspath(A.out))
    if A.media == "drive":
        stems_dir = C.STEMS_DRIVE
    else:
        cands = [os.path.join(out_dir, "stems"), os.path.join(os.path.dirname(out_dir), "stems"), C.STEMS_LOCAL]
        # an explicit $STEMS_LOCAL_DIR wins even when the folder does not exist yet (a delivery that is still being renamed)
        stems_dir = os.environ.get("STEMS_LOCAL_DIR") or next((c for c in cands if os.path.isdir(c)), None) or cands[-1]
    print(f"stems from {stems_dir}" + ("" if os.path.isdir(stems_dir) else "  (not present yet: durations assumed = recording)"))
    for n in C.SPEAKERS:
        # local stems are <Speaker>.wav (this skill's copy); fall back to the lav-sync name only when that file is really there
        p = os.path.join(stems_dir, n + ".wav") if A.media != "drive" else os.path.join(stems_dir, C.STEM_FILES[n])
        if A.media != "drive" and not os.path.exists(p) and os.path.exists(os.path.join(stems_dir, C.STEM_FILES[n])):
            p = os.path.join(stems_dir, C.STEM_FILES[n])
        d = probe_frames(p) if os.path.exists(p) else total
        Aud.append(track([clip(nid("a"), f"{n} ISOLATED", 0, total, 0, file_xml("file-stem-" + n, p, d, "audio", channels=1), src_track=1, dur=d)],
                         audio=True, mono=True))
    # raw synced lavs, OFF, when the delivery folder has them (names from the lav-sync README)
    raw_dir = C.STEMS_DRIVE
    for n in C.SPEAKERS:
        cand = [f for f in (os.listdir(raw_dir) if os.path.isdir(raw_dir) else [])
                if f.startswith(n) and "SYNCED to cam" in f and f.endswith(".wav") and "ISOLATED" not in f]
        if cand:
            p = os.path.join(raw_dir, cand[0]); d = probe_frames(p)
            Aud.append(track([clip(nid("r"), f"{n} RAW (synced)", 0, total, 0, file_xml("file-raw-" + n, p, d, "audio", channels=1),
                                   enabled=False, src_track=1, dur=d)], audio=True, mono=True))
    markers = ""
    if A.game and os.path.exists(A.game):
        g = json.load(open(A.game, encoding="utf-8"))
        for e in sorted(g.get("events", []), key=lambda e: e["t"]):
            label = e.get("note") or e.get("text") or (f"{e.get('player', '')} plays {e.get('name', e.get('card', ''))}" if e["type"] == "play" else e["type"])
            markers += f"<marker><name>{escape(str(label))}</name><comment>{escape(e['type'])}</comment><in>{fr(e['t'])}</in><out>-1</out></marker>"
    fmt = (f"<format><samplecharacteristics><width>{W}</width><height>{H}</height><pixelaspectratio>square</pixelaspectratio>"
           f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate></samplecharacteristics></format>")
    name = A.name or f"{C.TITLE} - PREP ({A.media})"
    xml = (f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="seq-1"><name>{escape(name)}</name>'
           f"<duration>{total}</duration><rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate>{markers}"
           f"<media><video>{fmt}{''.join(V)}</video><audio><numOutputChannels>2</numOutputChannels>{''.join(Aud)}</audio></media></sequence></xmeml>\n")
    os.makedirs(os.path.dirname(os.path.abspath(A.out)), exist_ok=True)
    open(A.out, "w", encoding="utf-8").write(xml)
    ET.fromstring(xml.split("\n", 2)[2])
    print(f"{A.out}: {total / FPS / 60:.1f} min, {len(order)} angles, {len(names)} closeups ({', '.join(names)}), "
          f"{len(Aud)} audio tracks, {markers.count('<marker>')} markers, media={A.media}")


if __name__ == "__main__":
    main()
