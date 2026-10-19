"""Print every raw stem segment in a time window, all speakers, with a bleed flag (* = a louder stem).
Usage: py -3.14 raw.py <mm:ss> <mm:ss> [<transcripts dir>] [--words]   (default: ./transcripts)"""
import json, os, sys, wave
import numpy as np
D = sys.argv[3] if len(sys.argv) > 3 and not sys.argv[3].startswith("--") else os.path.join(os.getcwd(), "transcripts")
SPK = sorted(os.path.splitext(f)[0] for f in os.listdir(D) if f.endswith(".json") and f not in ("GAME.json", "MERGED.json") and os.path.exists(os.path.join(D, os.path.splitext(f)[0] + "16k.wav")))


def ts(s):
    m, x = s.split(":"); return int(m) * 60 + float(x)


a, b = ts(sys.argv[1]), ts(sys.argv[2])
words = "--words" in sys.argv
audio = {}
for n in SPK:
    with wave.open(os.path.join(D, n + "16k.wav")) as w:
        w.setpos(int(max(0, a - 1) * 16000))
        audio[n] = np.frombuffer(w.readframes(int((b - a + 2) * 16000)), np.int16).astype(np.float32) / 32768.0
base = max(0, a - 1)


def db(n, s, e):
    x = audio[n][int((s - base) * 16000):max(int((s - base) * 16000) + 1, int((e - base) * 16000))]
    return 20 * np.log10(np.sqrt(np.mean(x * x)) + 1e-9) if len(x) else -99


rows = []
for n in SPK:
    for s in json.load(open(os.path.join(D, n + ".json"), encoding="utf-8"))["segments"]:
        if s["end"] < a or s["start"] > b:
            continue
        own = db(n, s["start"], min(s["end"], b + 1))
        oth = max(db(m, s["start"], min(s["end"], b + 1)) for m in SPK if m != n)
        rows.append((s["start"], n, s, oth - own))
rows.sort(key=lambda r: r[0])
for t, n, s, mg in rows:
    flag = "*" if mg > 8 else " "
    txt = s["text"]
    if words and s.get("words"):
        txt = " ".join(f"{w['w'].strip()}@{w['s']:.1f}" for w in s["words"])
    print(f"{flag}[{int(t)//60:02d}:{int(t)%60:02d}.{int((t%1)*10)}] {n:8s} {txt}")
