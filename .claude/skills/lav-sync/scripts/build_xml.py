"""Write a Premiere-importable FCP7 XML (xmeml v5) with every camera and every synced lav starting at 0.

Usage: py -3.11 build_xml.py <spec.json> <out.xml>
spec: {"name": ..., "fps": 59.94, "width": 1920, "height": 1080,
       "video": [{"name": ..., "path": ..., "enabled": true}, ...],      # all start at sequence 0
       "audio": [{"name": ..., "path": ..., "enabled": true, "channels": 1}, ...]}   # all start at sequence 0
Everything is pre-aligned to the table cam's first frame, so every clip sits at 0 with in = 0.
"""
import sys, os, re, json, subprocess, xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

spec = json.load(open(sys.argv[1], encoding="utf-8"))
fps = spec.get("fps", 59.94)
TB = int(round(fps))
NTSC = "TRUE" if abs(fps - TB) > 1e-6 else "FALSE"
W, H = spec.get("width", 1920), spec.get("height", 1080)


def url(p):
    p = os.path.abspath(p).replace("\\", "/")
    return "file://localhost/" + "/".join(
        re.sub(r"[ %#]", lambda m: {" ": "%20", "%": "%25", "#": "%23"}[m.group()], s) for s in p.split("/"))  # & stays raw (XML-escaped), Premiere does not decode %26


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    return float(out)


def frames(sec):
    return int(round(sec * fps))


ids = {"n": 0}


def nid(p):
    ids["n"] += 1
    return f"{p}-{ids['n']}"


FILES = {}   # path -> file id: a file is defined once, every later use is a bare <file id/> reference


def file_xml(fid, path, dur, kind, ch=2):
    key = os.path.normcase(os.path.abspath(path))
    if key in FILES:
        return f'<file id="{escape(FILES[key])}"/>'
    FILES[key] = fid
    media = ""
    if kind == "video":
        media += (f"<video><duration>{dur}</duration><samplecharacteristics><width>{W}</width><height>{H}</height>"
                  f"</samplecharacteristics></video><audio><channelcount>2</channelcount></audio>")
    else:
        media += f"<audio><channelcount>{ch}</channelcount></audio>"
    return (f'<file id="{escape(fid)}"><name>{escape(os.path.basename(path))}</name><pathurl>{escape(url(path))}</pathurl>'
            f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate><duration>{dur}</duration><media>{media}</media></file>")


def clip(cid, name, dur, fxml, enabled, extra=""):
    return (f'<clipitem id="{escape(cid)}"><name>{escape(name)}</name><duration>{dur}</duration>'
            f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate><start>0</start><end>{dur}</end>"
            f"<enabled>{'TRUE' if enabled else 'FALSE'}</enabled><in>0</in><out>{dur}</out>{fxml}{extra}</clipitem>")


total = 0
V, A = [], []
for v in spec["video"]:
    dur = frames(probe(v.get("probe", v["path"])))
    total = max(total, dur)
    fid = nid("file")
    V.append(f"<track>{clip(nid('v'), v['name'], dur, file_xml(fid, v['path'], dur, 'video'), v.get('enabled', True))}"
             f"<enabled>TRUE</enabled><locked>FALSE</locked></track>")
for a in spec["audio"]:
    dur = frames(probe(a.get("probe", a["path"])))
    total = max(total, dur)
    ch = a.get("channels", 1)
    fid = nid("file")
    fx = file_xml(fid, a["path"], dur, "audio", ch)
    if ch == 1 and spec.get("track_style") == "stereo":
        st = "<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
        A.append(f'<track premiereTrackType="Stereo" totalExplodedTrackCount="2" currentExplodedTrackIndex="0">'
                 f"<outputchannelindex>1</outputchannelindex>"
                 f"{clip(nid('a'), a['name'], dur, fx, a.get('enabled', True), st)}<enabled>TRUE</enabled><locked>FALSE</locked></track>")
    elif ch == 1:
        st = "<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
        A.append(f'<track premiereTrackType="Mono" totalExplodedTrackCount="1" currentExplodedTrackIndex="0">'
                 f"<outputchannelindex>1</outputchannelindex>"
                 f"{clip(nid('a'), a['name'], dur, fx, a.get('enabled', True), st)}<enabled>TRUE</enabled><locked>FALSE</locked></track>")
    else:
        for k in (1, 2):
            st = f"<sourcetrack><mediatype>audio</mediatype><trackindex>{k}</trackindex></sourcetrack>"
            fx_k = fx if k == 1 else f'<file id="{escape(FILES[os.path.normcase(os.path.abspath(a["path"]))])}"/>'
            A.append(f'<track premiereTrackType="Stereo" totalExplodedTrackCount="2" currentExplodedTrackIndex="{k - 1}">'
                     f"<outputchannelindex>{k}</outputchannelindex>"
                     f"{clip(nid('a'), a['name'], dur, fx_k, a.get('enabled', True), st)}<enabled>TRUE</enabled><locked>FALSE</locked></track>")

fmt = (f"<format><samplecharacteristics><width>{W}</width><height>{H}</height><pixelaspectratio>square</pixelaspectratio>"
       f"<rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate></samplecharacteristics></format>")
markers = "".join(f"<marker><name>{escape(m['name'])}</name><comment>{escape(m.get('comment', ''))}</comment>"
                  f"<in>{frames(m['sec'])}</in><out>-1</out></marker>" for m in spec.get("markers", []))
xml = (f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="seq-1">'
       f"<name>{escape(spec['name'])}</name><duration>{total}</duration><rate><timebase>{TB}</timebase><ntsc>{NTSC}</ntsc></rate>"
       f"{markers}<media><video>{fmt}{''.join(V)}</video><audio><numOutputChannels>2</numOutputChannels>{''.join(A)}</audio>"
       f"</media></sequence></xmeml>\n")
open(sys.argv[2], "w", encoding="utf-8").write(xml)
ET.fromstring(xml.split("\n", 2)[2])
print(f"{sys.argv[2]}: {len(V)} video tracks, {len(A)} audio tracks, {total / fps / 60:.2f} min at {fps}")
