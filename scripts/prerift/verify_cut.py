"""Verify the cut two ways with large-v3-turbo.

Usage: python verify_cut.py <workdir> <cut.mp4>
1. removed.json: every removed range, stitched with 0.8 s gaps and transcribed. Filler/pause cuts should
   hear only um/uh/breath; restart/trim cuts should hear their own text.
2. recheck.json: the cut re-transcribed (fillers kept) and diffed against the words we meant to keep.
"""
import os, sys, glob, json, re, site, subprocess, wave, difflib
for sp in site.getsitepackages():
    for d in glob.glob(os.path.join(sp, "nvidia", "*", "bin")):
        os.add_dll_directory(d); os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

WD, CUT = sys.argv[1], sys.argv[2]
FF = r"C:\Users\sammo\source\repos\sammor327\tes-media-library\tools\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
PROMPT = "Um, so, uh, today we're gonna, like, talk about, um, the Pre-Rift. Uh, I mean, you know, it's, uh, it's Riftbound, um, Radiance."
HOT = "Um, uh, Riftbound, Radiance, Pre-Rift"
norm = lambda t: re.sub(r"[^a-z0-9']", "", t.lower())

model = WhisperModel("large-v3-turbo", device="cuda", compute_type="float16",
                     download_root=r"C:\Users\sammo\source\repos\sammor327\tes-media-library\models")
def tx(audio):
    segs, _ = model.transcribe(audio, language="en", word_timestamps=True, vad_filter=False, initial_prompt=PROMPT,
                               hotwords=HOT, beam_size=5, condition_on_previous_text=False)
    return [{"w": w.word, "s": w.start, "e": w.end} for s in segs for w in (s.words or [])]

with wave.open(os.path.join(WD, "audio16k.wav")) as w:
    src = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0
cj = json.load(open(os.path.join(WD, "cuts.json"), encoding="utf-8"))
aw = json.load(open(os.path.join(WD, "aligned.json"), encoding="utf-8"))
W = [w for s in aw["segments"] for w in s["words"]]

# 1. removed audio
gap = np.zeros(int(0.8 * 16000), np.float32)
pieces, offs, t = [], [], 0.0
for c in cj["cuts"]:
    a, b = c["f0"] * 16000 // 60, c["f1"] * 16000 // 60
    pieces += [src[a:b], gap]; offs.append((t, t + (b - a) / 16000)); t += (b - a) / 16000 + 0.8
words = tx(np.concatenate(pieces))
heard = [[] for _ in cj["cuts"]]
for w in words:
    mid = (w["s"] + w["e"]) / 2
    for k, (a, b) in enumerate(offs):
        if a - 0.2 <= mid <= b + 0.2:
            heard[k].append(w["w"].strip()); break
rep = []
FILL = {"", "um", "uh", "hmm", "mm", "ah", "oh"}
for c, h in zip(cj["cuts"], heard):
    meant = {norm(x) for x in c["text"].split()}
    extra = [x for x in h if norm(x) not in FILL and norm(x) not in meant]
    rep.append({"src": round(c["start"], 2), "kind": c["kind"], "meant": c["text"], "heard": " ".join(h),
                "extra": extra, "flag": c.get("flag"), "suspect": bool(extra)})
json.dump(rep, open(os.path.join(WD, "removed.json"), "w", encoding="utf-8"), indent=1)
print("removed-audio suspects:", sum(r["suspect"] for r in rep))
for r in rep:
    if r["suspect"]:
        print(f"  {r['src']:8.2f} {r['kind']:7s} meant={r['meant']!r} heard={r['heard']!r} flag={r['flag']}")

# 2. re-transcribe the cut
raw = subprocess.run([FF, "-v", "error", "-i", CUT, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                     capture_output=True, check=True).stdout
cutw = tx(np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0)
json.dump(cutw, open(os.path.join(WD, "recheck.json"), "w", encoding="utf-8"), indent=1)
cut_idx = set()
for c in cj["cuts"]:
    if c["kind"] != "pause":
        cut_idx.update(range(c["words"][0], c["words"][1] + 1))
expect = [norm(w["w"]) for i, w in enumerate(W) if i not in cut_idx and norm(w["w"])]
got = [norm(w["w"]) for w in cutw if norm(w["w"])]
sm = difflib.SequenceMatcher(None, expect, got, autojunk=False)
left_fillers = [(round(w["s"], 2), w["w"].strip()) for w in cutw if norm(w["w"]) in ("um", "uh")]
print(f"expected {len(expect)} words, heard {len(got)}, match ratio {sm.ratio():.4f}")
print("fillers still heard in the cut:", len(left_fillers), left_fillers)
for op, a1, a2, b1, b2 in sm.get_opcodes():
    if op != "equal":
        ctx = " ".join(expect[max(0, a1 - 4):a1])
        t = cutw[min(b1, len(cutw) - 1)]["s"] if cutw else 0
        print(f"  {op:7s} @cut {t:7.2f}  ...{ctx} | expected={' '.join(expect[a1:a2])!r} heard={' '.join(got[b1:b2])!r}")
