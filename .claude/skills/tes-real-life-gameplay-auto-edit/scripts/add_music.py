"""Lay music beds under a finished cut without touching its video: each cue is a stretch of one track
with its own level ramp, mixed under the existing dialogue, then the true-peak limiter again.

Usage: py -3.14 add_music.py <cut.json> <in.mp4> <out.mp4>
cut.json["music"] = [{"file": "...mp3", "in": 20.17, "start": 0.0, "end": 63.0,
                      "levels": [[0.0, -14], [4.0, -14], [5.5, -26], [57.0, -26], [63.0, -60]]}]
levels are (seconds on the cut's clock, dB) breakpoints; the bed is linearly ramped between them.
"""
import json, os, subprocess, sys
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C

cutp, src, out = sys.argv[1:4]
cut = json.load(open(cutp, encoding="utf-8"))
cues = cut.get("music", [])
if not cues:
    raise SystemExit("no music cues in the cut")
AENC = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]
args = ["ffmpeg", "-v", "error", "-y", "-nostdin", "-i", src]
fc, mix = [], ["[0:a]"]
for k, c in enumerate(cues):
    args += ["-i", C.music_path(c["file"])]
    dur = c["end"] - c["start"]
    # volume expression: piecewise-linear dB ramp on the cue's own clock
    pts = c["levels"]
    expr = f"{pts[0][1]}"
    for (t0, d0), (t1, d1) in zip(pts, pts[1:]):
        seg = f"({d0}+({d1}-({d0}))*(t-{t0 - c['start']})/{max(0.01, t1 - t0)})"
        expr = f"if(lt(t,{t1 - c['start']}),{expr if (t0, d0) == tuple(pts[0]) and False else ''}" if False else expr
    # build nested ifs from the end backwards
    expr = f"{pts[-1][1]}"
    for (t0, d0), (t1, d1) in reversed(list(zip(pts, pts[1:]))):
        a, b = t0 - c["start"], t1 - c["start"]
        expr = f"if(lt(t,{b:.3f}),({d0})+(({d1})-({d0}))*max(0,(t-{a:.3f}))/{max(0.01, b - a):.3f},{expr})"
    fc.append(f"[{k + 1}:a]atrim=start={c['in']:.3f}:duration={dur:.3f},asetpts=PTS-STARTPTS,"
              f"aformat=sample_rates=48000:channel_layouts=stereo,"
              f"volume='pow(10,({expr})/20)':eval=frame,"
              f"adelay=delays={int(c['start'] * 1000)}:all=1[m{k}]")
    mix.append(f"[m{k}]")
fc.append(f"{''.join(mix)}amix=inputs={len(mix)}:normalize=0:duration=first,"
          f"alimiter=limit=0.8:attack=5:release=60:level=false[a]")
args += ["-filter_complex", ";".join(fc), "-map", "0:v", "-map", "[a]", "-c:v", "copy", *AENC, "-movflags", "+faststart", out]
r = subprocess.run(args)
if r.returncode:
    raise SystemExit("ffmpeg failed")
print(f"wrote {out} with {len(cues)} music cue(s)")
