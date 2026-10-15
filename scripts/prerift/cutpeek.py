import json, sys, numpy as np
cj = json.load(open("cuts.json", encoding="utf-8")); aw = json.load(open("aligned.json", encoding="utf-8"))
W = [w for s in aw["segments"] for w in s["words"]]; db = np.load("env_db.npy")
def prof(a, b): return "".join("#" if v > -45 else ("+" if v > -52 else ".") for v in db[int(a*100):int(b*100)])
for t in map(float, sys.argv[1:]):
    c = min(cj["cuts"], key=lambda c: abs(c["start"] - t))
    i, j = c["words"]; lo, hi = c["start"] - 0.6, c["end"] + 0.6
    print(f"== {c['kind']} {c['start']:.2f}-{c['end']:.2f} text={c['text']!r} flag={c.get('flag')}")
    for k in range(max(0, i - 3), min(len(W), j + 4)):
        w = W[k]; print(f"   {k:5d} {w['w']!r:22} wh {w['s']:.2f}-{w['e']:.2f}  al {w['as']:.2f}-{w['ae']:.2f}")
    p = prof(lo, hi); m = int((c["start"] - lo) * 100); n = int((c["end"] - lo) * 100)
    print(f"   {lo:.2f} " + p[:m] + "[" + p[m:n] + "]" + p[n:])
