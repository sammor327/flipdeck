"""Second opinion on what Cas actually said, with whisper run cold (no conditioning on earlier text).

Usage (tes-media-library venv, GPU):
  <venv python> check_speech.py <call16k.wav> regions <s-e> [<s-e> ...]
      re-transcribe each stretch on its own: tells a real restart (the words come out twice) from a
      whisper loop (the verbatim pass repeats a phrase it heard once, often with squeezed timestamps)
  <venv python> check_speech.py <call16k.wav> joins <cuts.json> [--kinds restart,trim] [--ctx 4]
      splice the audio around every cut of those kinds (ctx seconds each side, the cut removed) and
      transcribe the join: each should read as one clean sentence
  <venv python> check_speech.py <call16k.wav> try <ctx0> <cut start> <cut end> <ctx1>
      the same for one candidate cut before it goes into slice.json

Written for the Orianna run (2026-10-16), where the verbatim pass invented seven repeats and dropped
three real stumbles ("whatever other, whatever other").
"""
import os, sys, glob, site, wave, json

for sp in site.getsitepackages():
    for d in glob.glob(os.path.join(sp, "nvidia", "*", "bin")):
        os.add_dll_directory(d)
        os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

MODELS = r"C:\Users\sammo\source\repos\sammor327\tes-media-library\models"
SR = 16000
wav, mode = sys.argv[1], sys.argv[2]
with wave.open(wav) as w:
    audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0
model = WhisperModel("large-v3-turbo", device="cuda", compute_type="float16", download_root=MODELS)


def say(clip, offset=None):
    segs, _ = model.transcribe(clip, language="en", condition_on_previous_text=False, beam_size=5,
                               word_timestamps=offset is not None, vad_filter=False,
                               initial_prompt="Um, uh, so, like, I, I mean.")
    if offset is None:
        return " ".join(s.text.strip() for s in segs)
    return " ".join(f"{w.word.strip()}@{offset + w.start:.2f}" for s in segs for w in s.words)


def cut(c0, s, e, c1):
    return np.concatenate([audio[int(c0 * SR):int(s * SR)], audio[int(e * SR):int(c1 * SR)]])


if mode == "regions":
    for r in sys.argv[3:]:
        s, e = (float(x) for x in r.split("-"))
        print(f"{s:.1f}-{e:.1f}: {say(audio[int(s * SR):int(e * SR)], s)}", flush=True)
elif mode == "joins":
    args = sys.argv[3:]
    kinds = args[args.index("--kinds") + 1].split(",") if "--kinds" in args else ["restart", "trim"]
    ctx = float(args[args.index("--ctx") + 1]) if "--ctx" in args else 4.0
    for c in json.load(open(args[0], encoding="utf-8"))["cuts"]:
        if c["kind"] in kinds and c["start"] > 1.0 and c["end"] < len(audio) / SR - 1.0:
            print(f"{c['start']:.2f}-{c['end']:.2f} {c['kind']}: {say(cut(c['start'] - ctx, c['start'], c['end'], c['end'] + ctx))}",
                  flush=True)
elif mode == "try":
    c0, s, e, c1 = (float(x) for x in sys.argv[3:7])
    print(say(cut(c0, s, e, c1)))
else:
    sys.exit(__doc__)
