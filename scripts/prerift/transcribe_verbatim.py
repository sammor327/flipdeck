"""Verbatim transcription (keeps um/uh) with word timestamps.

Usage: python transcribe_verbatim.py <16k mono wav> <out json>
"""
import os, sys, glob, json, time, site, wave
for sp in site.getsitepackages():
    for d in glob.glob(os.path.join(sp, "nvidia", "*", "bin")):
        os.add_dll_directory(d)
        os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

WAV, OUT = sys.argv[1], sys.argv[2]
MODELS = r"C:\Users\sammo\source\repos\sammor327\tes-media-library\models"

with wave.open(WAV) as w:
    audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0

model = WhisperModel("large-v3-turbo", device="cuda", compute_type="float16", download_root=MODELS)
# Whisper normally scrubs disfluencies. A disfluent prompt (kept alive by conditioning on
# previous text) plus "Um, uh" in hotwords, which is re-sent every window, keeps them in.
PROMPT = ("Um, so, uh, today we're gonna, like, talk about, um, the Pre-Rift. Uh, I mean, "
          "you know, it's, uh, it's Riftbound, um, Radiance.")
HOT = "Um, uh, Riftbound, Radiance, Pre-Rift, Turn'em Sideways"
t = time.time()
segs, info = model.transcribe(audio, language="en", word_timestamps=True, vad_filter=False,
                              initial_prompt=PROMPT, hotwords=HOT, beam_size=5,
                              condition_on_previous_text=True)
out = []
for s in segs:
    out.append({"start": s.start, "end": s.end, "text": s.text.strip(),
                "words": [{"w": x.word, "s": x.start, "e": x.end, "p": x.probability} for x in (s.words or [])]})
    print(f"[{s.start:7.1f}] {s.text.strip()}", flush=True)
json.dump({"duration": len(audio) / 16000, "segments": out}, open(OUT, "w", encoding="utf-8"), indent=1)
print(f"done in {time.time()-t:.0f}s", flush=True)
