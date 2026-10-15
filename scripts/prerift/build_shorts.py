"""Cut the Pre-Rift guide's vertical Shorts: per short, the audio and the 360p cam frames for its segments,
plus PreRiftShort props (captions on the short's clock, card stage, header, hook).

Usage: python scripts/prerift/build_shorts.py [scripts/prerift/shorts.json] [--only=<id>]
Then:  npx tsx scripts/prerift/render_shorts.ts [--stills=sec,sec] [--only=<id>]

Times in shorts.json are on the edit's clock (the 1080p master and the 360p first pass share it).
Segment edges snap to 60 fps frames so the cam and the audio cut on the same frame; each segment's audio
gets a 15 ms fade at both ends so an interior trim never clicks. Words come from edit_words.json, the
aligned words that survived the filler cut (scripts/prerift/build_transcript.py's list, dumped as JSON).
"""
import json, os, re, shutil, subprocess, sys

CFG = next((a for a in sys.argv[1:] if not a.startswith("--")), "scripts/prerift/shorts.json")
ONLY = next((a[7:] for a in sys.argv[1:] if a.startswith("--only=")), None)
FPS = 60
FF = os.path.join("node_modules", "ffmpeg-static", "ffmpeg.exe")
cfg = json.load(open(CFG, encoding="utf-8"))
W = json.load(open(cfg["words"], encoding="utf-8"))
WORK = cfg["work"]
PUB = os.path.join(WORK, "public")


def ff(*args):
    subprocess.run([FF, "-v", "error", "-y", *args], check=True)


def fix_tokens(toks):
    """Word fixes, then phrase fixes that merge neighbouring tokens ("Dream Root" -> "Dreamroot")."""
    for t in toks:
        t["text"] = cfg["wordFixes"].get(t["text"], t["text"])
    for a, b in cfg["phraseFixes"]:
        parts, repl = a.split(" "), b.split(" ")
        i = 0
        while i + len(parts) <= len(toks):
            if [t["text"] for t in toks[i:i + len(parts)]] == parts:
                if len(repl) == len(parts):  # word for word ("blow and" -> "blowout and")
                    for t, r in zip(toks[i:i + len(parts)], repl):
                        t["text"] = r
                else:  # tokens merge into one ("Dream Root" -> "Dreamroot")
                    toks[i]["text"] = b
                    toks[i]["endMs"] = toks[i + len(parts) - 1]["endMs"]
                    del toks[i + 1:i + len(parts)]
            i += 1
    return toks


# slim publicDir: only what PreRiftShort draws (bundling flipdeck's 12 GB public/ fills C:)
for sub in ("brand/fonts", "brand/bg", "deck-cards", "prerift-shorts"):
    os.makedirs(os.path.join(PUB, sub), exist_ok=True)
for f in ("AkzidGrtskNext-Regular.ttf", "AkzidGrtskNext-Med.ttf", "AkzidGrtskNext-ExtraBold.ttf"):
    shutil.copy2(os.path.join("public", "brand", "fonts", f), os.path.join(PUB, "brand", "fonts", f))
for f in ("GenericBG2.png", "GenericBG3.png"):
    shutil.copy2(os.path.join("public", "brand", "bg", f), os.path.join(PUB, "brand", "bg", f))
shutil.copy2(os.path.join("public", "brand", "tes-logo.png"), os.path.join(PUB, "brand", "tes-logo.png"))

for s in cfg["shorts"]:
    if ONLY and s["id"] != ONLY:
        continue
    sid = s["id"]
    wd = os.path.join(WORK, sid)
    os.makedirs(wd, exist_ok=True)
    segs = [(round(a * FPS), round(b * FPS)) for a, b in s["segments"]]
    toks, offset = [], 0
    for k, (f0, f1) in enumerate(segs):
        a, b = f0 / FPS, f1 / FPS
        dur = b - a
        # audio: 1 s preroll so the input seek lands before the cut, then an exact atrim
        pre = min(1.0, a)
        ff("-ss", f"{a - pre:.6f}", "-i", cfg["master"], "-vn", "-af",
           f"atrim=start={pre:.6f}:end={pre + dur:.6f},asetpts=PTS-STARTPTS,"
           f"afade=t=in:d=0.015,afade=t=out:st={dur - 0.015:.6f}:d=0.015",
           "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", os.path.join(wd, f"seg{k}.wav"))
        # cam: the first pass's own frames (Remotion crops the face out of the 640x360 picture)
        ff("-ss", f"{a:.6f}", "-i", cfg["firstPass"], "-frames:v", str(f1 - f0), "-an", "-r", str(FPS),
           "-c:v", "libx264", "-crf", "12", "-preset", "fast", "-pix_fmt", "yuv420p", "-g", "30",
           os.path.join(wd, f"seg{k}.mp4"))
        # extraWords: words heard on tape that the alignment missed (s/e on the edit's clock)
        for w in sorted(W + s.get("extraWords", []), key=lambda w: w["s"]):
            if a <= w["s"] < b:
                toks.append({"text": w["w"], "startMs": round((w["s"] - a + offset) * 1000),
                             "endMs": round((min(w["e"], b) - a + offset) * 1000)})
        offset += dur
    n = len(segs)
    with open(os.path.join(wd, "list_a.txt"), "w") as f:
        f.writelines(f"file 'seg{k}.wav'\n" for k in range(n))
    with open(os.path.join(wd, "list_v.txt"), "w") as f:
        f.writelines(f"file 'seg{k}.mp4'\n" for k in range(n))
    ff("-f", "concat", "-safe", "0", "-i", os.path.join(wd, "list_a.txt"), "-c", "copy", os.path.join(wd, "audio.wav"))
    ff("-f", "concat", "-safe", "0", "-i", os.path.join(wd, "list_v.txt"), "-c", "copy",
       os.path.join(PUB, "prerift-shorts", f"{sid}-cam.mp4"))
    ff("-i", os.path.join(wd, "audio.wav"), "-ac", "1", "-ar", "16000", os.path.join(wd, "audio16k.wav"))

    toks = fix_tokens(toks)
    captions = [{"text": (" " if i else "") + t["text"], "startMs": t["startMs"], "endMs": t["endMs"],
                 "timestampMs": (t["startMs"] + t["endMs"]) // 2, "confidence": 1} for i, t in enumerate(toks)]

    stage = []
    for st in s["stage"]:
        if "atWord" in st:
            hit = next(t for t in toks if re.sub(r"[^\w']", "", t["text"]).lower() == re.sub(r"[^\w']", "", st["atWord"]).lower())
            at = max(0, hit["startMs"] - 150)
        else:
            at = round(st["at"] * 1000)
        stage.append({"atMs": at, "cards": st["cards"]})
        for c in st["cards"]:
            shutil.copy2(os.path.join("public", "deck-cards", f"{c}.webp"), os.path.join(PUB, "deck-cards", f"{c}.webp"))
    shutil.copy2(os.path.join("public", "deck-cards", f"{s['thumbCard']}.webp"), os.path.join(PUB, "deck-cards", f"{s['thumbCard']}.webp"))

    props = {"camSrc": f"prerift-shorts/{sid}-cam.mp4", "durationSec": round(offset, 4), "captions": captions,
             "kicker": cfg["kicker"], "topic": s.get("topic", cfg["topic"]), "hook": s["hook"],
             "thumbCard": s["thumbCard"], "stage": stage, "layout": s.get("layout", cfg["layout"])}
    json.dump(props, open(os.path.join(wd, "props.json"), "w", encoding="utf-8"), indent=1)
    text = "".join(c["text"] for c in captions)
    print(f"{sid}: {offset:.2f} s, {len(captions)} words, stage at {[x['atMs'] for x in stage]} ms")
    print("   ", text)
