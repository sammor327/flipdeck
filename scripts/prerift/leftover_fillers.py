"""Map um/uh heard in the re-transcribed cut back to source seconds and append them to extra_fillers.json.

Usage: python leftover_fillers.py <workdir>
"""
import json, os, re, sys
WD = sys.argv[1]
cj = json.load(open(os.path.join(WD, "cuts.json"), encoding="utf-8"))
rc = json.load(open(os.path.join(WD, "recheck.json"), encoding="utf-8"))
path = os.path.join(WD, "extra_fillers.json")
extra = json.load(open(path)) if os.path.exists(path) else []
out_pos, table = 0, []
for f0, f1 in cj["keeps"]:
    table.append((out_pos, out_pos + f1 - f0, f0)); out_pos += f1 - f0
def to_src(t):
    f = t * 60
    for o0, o1, s0 in table:
        if o0 <= f < o1:
            return (s0 + f - o0) / 60
added = 0
for w in rc:
    if re.sub(r"[^a-z]", "", w["w"].lower()) in ("um", "uh"):
        src = to_src((w["s"] + w["e"]) / 2)
        if src is not None and all(abs(src - x) > 0.3 for x in extra):
            extra.append(round(src, 3)); added += 1
json.dump(sorted(extra), open(path, "w"), indent=0)
print("added", added, "total", len(extra))
