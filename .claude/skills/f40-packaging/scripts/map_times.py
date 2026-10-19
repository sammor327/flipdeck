"""Map source-recording times (the Call clock) onto the first slice's clock.

Usage: py -3.14 map_times.py <slice .map.json> <chapters.source.json> [--out chapters.slice.json]

chapters.source.json: [{"source": 451.6, "label": "Legend and Champions"}, ...]
Prints a bare "M:SS Label" chapter list (YouTube format) on the slice's clock. Times inside a cut
snap to the next kept frame. Re-run after Sam's touch-ups only if the timeline is re-exported from
these scripts; once he edits in Premiere, the chapters come from his final export.
"""
import json, sys

FPS = 60
mp = json.load(open(sys.argv[1], encoding="utf-8"))
ch = json.load(open(sys.argv[2], encoding="utf-8"))


def tmap(s):
    f = s * FPS
    for f0, f1, t in mp["segs"]:
        if f < f0:
            return t / FPS
        if f0 <= f < f1:
            return (t + f - f0) / FPS
    return mp["total"] / FPS


out = []
for c in ch:
    t = 0.0 if not out else tmap(c["source"])
    out.append({"t": round(t, 2), "label": c["label"], "source": c["source"]})
    print(f"{int(t // 60)}:{int(t % 60):02d} {c['label']}")
if "--out" in sys.argv:
    json.dump(out, open(sys.argv[sys.argv.index("--out") + 1], "w", encoding="utf-8"), indent=1)
