"""List strong language inside a cut, with the cut's clock and the source clock, from the per-stem whisper JSON.
Usage: py -3.14 language.py <cut.json> <transcripts dir> [--words "fuck*,shit*,..."]   -> markdown table on stdout
"""
import argparse, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C

ap = argparse.ArgumentParser()
ap.add_argument("cut"); ap.add_argument("tx")
ap.add_argument("--words", default="fuck*,shit*,ass,asshole,bitch*,damn,goddamn,dick,cock,pussy,bastard,hell")
A = ap.parse_args()
cut = C.load_cut(A.cut)
pos = cut["slate"]["seconds"] if cut.get("slate") else 0.0
rows = []
for s in cut["segs"]:
    rows.append((pos, s)); pos += s["dur"]
pat = re.compile(r"\b(" + "|".join(w.replace("*", r"\w*") for w in A.words.split(",")) + r")\b", re.I)
hits = []
for spk in C.SPEAKERS:
    p = os.path.join(A.tx, spk + ".json")
    if not os.path.exists(p):
        continue
    for seg in json.load(open(p, encoding="utf-8"))["segments"]:
        for w in seg.get("words", []):
            if pat.search(w["w"]):
                hits.append((w["s"], spk, w["w"].strip(" ,.!?"), seg["text"][:60]))
hits.sort()
print("| cut | source | who | word | in |")
print("|---|---|---|---|---|")
seen = set(); n = 0
for t, spk, w, ctx in hits:
    for pos0, s in rows:
        if s["a"] <= t < s["b"]:
            k = (round(t), w.lower())
            if k in seen:
                break
            seen.add(k); n += 1
            duck = " (ducked)" if C.gains(s).get(spk, 1.0) < 0.6 else ""
            print(f"| {C.mmss(pos0 + t - s['a'])} | {C.mmss_f(t)} | {spk} | {w}{duck} | {ctx.replace('|', '/')} |")
            break
print(f"\n{n} distinct hits inside the cut", file=sys.stderr)
