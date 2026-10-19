"""Verbatim transcription of an F40 host mic, ums kept, with word timestamps.

Usage (tes-media-library venv, GPU):
  <venv python> transcribe_verbatim.py <16k mono wav> <out json> [--hot "Ziggs, Hexplosive"]

Whisper normally scrubs disfluencies. A disfluent prompt (kept alive by
conditioning on previous text) plus "Um, uh" in hotwords, re-sent every window,
keeps them in. Lifted from scripts/prerift/transcribe_verbatim.py.
"""
import os, sys, glob, json, time, site, wave, argparse

for sp in site.getsitepackages():
    for d in glob.glob(os.path.join(sp, "nvidia", "*", "bin")):
        os.add_dll_directory(d)
        os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

ap = argparse.ArgumentParser()
ap.add_argument("wav")
ap.add_argument("out")
ap.add_argument("--hot", default="", help="extra hotwords: the legend, champion and signature cards")
ap.add_argument("--model", default="large-v3-turbo")
a = ap.parse_args()

MODELS = r"C:\Users\sammo\source\repos\sammor327\tes-media-library\models"

with wave.open(a.wav) as w:
    audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0

model = WhisperModel(a.model, device="cuda", compute_type="float16", download_root=MODELS)
PROMPT = ("Um, so, uh, welcome back to First 40. Uh, today we're gonna, like, build, um, the deck. "
          "Uh, I mean, you know, it's, uh, it's Riftbound, um, Radiance.")
HOT = "Um, uh, Riftbound, Radiance, First 40, Turn'em Sideways, maybe board, battlefield, legend, champion"
if a.hot:
    HOT += ", " + a.hot
t = time.time()
segs, info = model.transcribe(audio, language="en", word_timestamps=True, vad_filter=False,
                              initial_prompt=PROMPT, hotwords=HOT, beam_size=5,
                              condition_on_previous_text=True)
out = []
for s in segs:
    out.append({"start": s.start, "end": s.end, "text": s.text.strip(),
                "words": [{"w": x.word, "s": x.start, "e": x.end, "p": x.probability} for x in (s.words or [])]})
    print(f"[{s.start:7.1f}] {s.text.strip()}", flush=True)
json.dump({"duration": len(audio) / 16000, "segments": out}, open(a.out, "w", encoding="utf-8"), indent=1)
print(f"done in {time.time()-t:.0f}s", flush=True)
