"""Merge the five per-stem transcripts into one speaker-attributed transcript.

The ISOLATED stems still carry the other mics' bleed at about -25..-35 dB, and whisper transcribes
some of it, so the same line shows up on two stems. For every pair of overlapping segments whose
words are alike, the stem that is LOUDER in that window keeps the line (RMS from the 16 kHz wavs).

Usage: py -3.14 merge_transcripts.py <transcripts dir>
Writes GAME.txt ([mm:ss] Speaker  text), GAME.json, and DROPPED.txt (the bleed copies, for checking).
"""
import json, os, sys, wave, difflib
import numpy as np

D = sys.argv[1]
SPK = sorted(os.path.splitext(f)[0] for f in os.listdir(D) if f.endswith(".json") and f not in ("GAME.json", "MERGED.json") and os.path.exists(os.path.join(D, os.path.splitext(f)[0] + "16k.wav")))
SR = 16000
audio = {}
for n in SPK:
    with wave.open(os.path.join(D, n + "16k.wav")) as w:
        audio[n] = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0


def rms_db(n, a, b):
    x = audio[n][int(a * SR):max(int(a * SR) + 1, int(b * SR))]
    return 20 * np.log10(np.sqrt(np.mean(x * x)) + 1e-9)


def norm(s):
    return "".join(ch for ch in s.lower() if ch.isalnum() or ch == " ").split()


rows = []
for n in SPK:
    for s in json.load(open(os.path.join(D, n + ".json"), encoding="utf-8"))["segments"]:
        if not s["text"].strip():
            continue
        rows.append(dict(t=s["start"], e=s["end"], spk=n, text=s["text"].strip(), words=s.get("words", []),
                         db=float(rms_db(n, s["start"], s["end"]))))
rows.sort(key=lambda r: r["t"])

dropped = []
keep = [True] * len(rows)
# Rule 1 (loudness): the real speaker's stem is the loudest one in that window. Owner-wins automix
# ducks everybody else by 25-35 dB, so a stem that is 8 dB under another stem over the segment is bleed.
for i, a in enumerate(rows):
    own = rms_db(a["spk"], a["t"], a["e"])
    others = max(rms_db(n, a["t"], a["e"]) for n in SPK if n != a["spk"])
    if others - own > 8:
        keep[i] = False
        dropped.append((a, dict(spk="(louder stem)", t=a["t"]), round(others - own, 1)))
for i, a in enumerate(rows):
    if not keep[i]:
        continue
    for j in range(i + 1, len(rows)):
        b = rows[j]
        if b["t"] > a["e"] + 0.3:
            break
        if not keep[j] or b["spk"] == a["spk"]:
            continue
        ov = min(a["e"], b["e"]) - max(a["t"], b["t"])
        if ov <= 0:
            continue
        wa, wb = norm(a["text"]), norm(b["text"])
        if not wa or not wb:
            continue
        sim = difflib.SequenceMatcher(None, wa, wb).ratio()
        short = min(len(wa), len(wb))
        # alike lines: high ratio, or one is a sub-phrase of the other (the bleed copy is usually shorter)
        sub = short >= 3 and (" ".join(wa) in " ".join(wb) or " ".join(wb) in " ".join(wa))
        if sim >= 0.6 or sub:
            lo, hi = max(a["t"], b["t"]), min(a["e"], b["e"])
            da, db_ = rms_db(a["spk"], lo, hi), rms_db(b["spk"], lo, hi)
            loser = j if da >= db_ else i
            keep[loser] = False
            dropped.append((rows[loser], rows[i if loser == j else j], round(abs(da - db_), 1)))
            if loser == i:
                break

out = [r for r, k in zip(rows, keep) if k]
with open(os.path.join(D, "GAME.txt"), "w", encoding="utf-8") as f:
    for r in out:
        m, s = divmod(int(r["t"]), 60)
        f.write(f"[{m:02d}:{s:02d}] {r['spk']:8s} {r['text']}\n")
with open(os.path.join(D, "DROPPED.txt"), "w", encoding="utf-8") as f:
    for lose, win, d in dropped:
        m, s = divmod(int(lose["t"]), 60)
        f.write(f"[{m:02d}:{s:02d}] {lose['spk']:8s} -> {win['spk']:8s} ({d} dB)  {lose['text']}\n")
json.dump(out, open(os.path.join(D, "GAME.json"), "w", encoding="utf-8"))
print(f"{len(rows)} lines, kept {len(out)}, dropped {len(dropped)} bleed copies")
