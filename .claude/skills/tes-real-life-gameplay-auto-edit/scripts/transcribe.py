"""Transcribe every isolated lav stem of the C9 Game 2 table with faster-whisper on the GPU,
then merge them into one speaker-labelled transcript on the cam clock (every stem starts at
cam frame 0, so stem time == source time).

Usage: <tes-media-library venv python> transcribe.py <stems dir> <out dir> [project.json]
  <stems dir> holds <Speaker>.mp3 (or .wav) per speaker; speakers, hotwords and the prompt come from project.json
  ("speakers", optional "hotwords" and "prompt"); without one, every audio file in the folder is a speaker.
"""
import os, sys, glob, json, time, site, wave, subprocess

for sp in site.getsitepackages():
    for d in glob.glob(os.path.join(sp, "nvidia", "*", "bin")):
        os.add_dll_directory(d)
        os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

FF = r"C:\Users\sammo\source\repos\sammor327\flipdeck\node_modules\ffmpeg-static\ffmpeg.exe"
MODELS = os.environ.get("WHISPER_MODELS", r"C:\Users\sammo\source\repos\sammor327\tes-media-library\models")
stems_dir, out_dir = sys.argv[1], sys.argv[2]
os.makedirs(out_dir, exist_ok=True)
PROJ = json.load(open(sys.argv[3], encoding="utf-8")) if len(sys.argv) > 3 else {}
SPEAKERS = PROJ.get("speakers") or sorted({os.path.splitext(f)[0] for f in os.listdir(stems_dir) if f.lower().endswith((".mp3", ".wav")) and "16k" not in f})

HOT = ("Riftbound, battlefield, legend, champion, rune, conquer, hold, score, point, mulligan, showdown, exhaust, ready, "
       + ", ".join(SPEAKERS) + (", " + PROJ["hotwords"] if PROJ.get("hotwords") else ""))
PROMPT = PROJ.get("prompt") or ("Welcome back to another Riftbound game. " + " and ".join(SPEAKERS) + " are at the table. "
                                "Let's conquer the battlefield and score some points.")

model = WhisperModel("large-v3-turbo", device="cuda", compute_type="float16", download_root=MODELS)
merged = []
for name in SPEAKERS:
    src = next((os.path.join(stems_dir, name + ext) for ext in (".mp3", ".wav") if os.path.exists(os.path.join(stems_dir, name + ext))), None)
    if not src:
        print("no audio for", name); continue
    wav = os.path.join(out_dir, name + "16k.wav")
    outj = os.path.join(out_dir, name + ".json")
    if os.path.exists(outj):
        print("have", outj);
        for s in json.load(open(outj, encoding="utf-8"))["segments"]:
            merged.append((s["start"], name, s))
        continue
    if not os.path.exists(wav):
        subprocess.run([FF, "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav], check=True)
    with wave.open(wav) as w:
        audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0
    t = time.time()
    segs, info = model.transcribe(audio, language="en", word_timestamps=True,
                                  vad_filter=True, vad_parameters=dict(min_silence_duration_ms=400, speech_pad_ms=200),
                                  initial_prompt=PROMPT, hotwords=HOT, beam_size=5,
                                  condition_on_previous_text=False, no_speech_threshold=0.5)
    out = []
    for s in segs:
        if s.no_speech_prob > 0.8 and s.avg_logprob < -1.0:
            continue
        rec = {"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(),
               "nsp": round(s.no_speech_prob, 3), "lp": round(s.avg_logprob, 3),
               "words": [{"w": x.word, "s": round(x.start, 2), "e": round(x.end, 2), "p": round(x.probability, 2)} for x in (s.words or [])]}
        out.append(rec)
        merged.append((rec["start"], name, rec))
        print(f"{name:8s} [{s.start:7.1f}] {s.text.strip()}", flush=True)
    json.dump({"speaker": name, "duration": len(audio) / 16000, "segments": out}, open(outj, "w", encoding="utf-8"), indent=1)
    print(f"{name}: {len(out)} segments in {time.time()-t:.0f}s", flush=True)

merged.sort(key=lambda x: x[0])
with open(os.path.join(out_dir, "MERGED.txt"), "w", encoding="utf-8") as f:
    for t0, name, s in merged:
        m, sec = divmod(int(t0), 60)
        f.write(f"[{m:02d}:{sec:02d}] {name:8s} {s['text']}\n")
json.dump([{"t": t0, "speaker": n, **s} for t0, n, s in merged], open(os.path.join(out_dir, "MERGED.json"), "w", encoding="utf-8"))
print("merged", len(merged))
