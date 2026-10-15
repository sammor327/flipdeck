"""Render the first-pass cut from cuts.json.

Usage: python render_cut.py <workdir> <out.mp4>
workdir holds src.mov, audio48k.wav (24-bit stereo) and cuts.json.
Audio and video are cut on the same 1/60 s boundaries (800 samples), so sync can't drift.
"""
import json, os, subprocess, sys, wave, re
import numpy as np

WD, OUT = sys.argv[1], sys.argv[2]
FF = r"C:\Users\sammo\source\repos\sammor327\tes-media-library\tools\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
SPF = 800  # samples per frame at 48 kHz / 60 fps
FADE = 144  # 3 ms
cj = json.load(open(os.path.join(WD, "cuts.json"), encoding="utf-8"))
keeps = cj["keeps"]

# ---- audio
with wave.open(os.path.join(WD, "audio48k.wav")) as w:
    ch, sw, n = w.getnchannels(), w.getsampwidth(), w.getnframes()
    raw = np.frombuffer(w.readframes(n), np.uint8)
assert sw == 3
b = raw.reshape(-1, 3).astype(np.int32)
pcm = ((b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)) << 8) >> 8
x = (pcm.astype(np.float32) / 8388608.0).reshape(-1, ch)
ramp = np.linspace(0, 1, FADE, dtype=np.float32)[:, None]
parts = []
for k, (f0, f1) in enumerate(keeps):
    seg = x[f0 * SPF:min(f1 * SPF, len(x))].copy()
    if k > 0 and len(seg) > 2 * FADE: seg[:FADE] *= ramp
    if k < len(keeps) - 1 and len(seg) > 2 * FADE: seg[-FADE:] *= ramp[::-1]
    parts.append(seg)
y = np.concatenate(parts)
want = sum(f1 - f0 for f0, f1 in keeps) * SPF
if len(y) < want:
    y = np.concatenate([y, np.zeros((want - len(y), ch), np.float32)])
rawf = os.path.join(WD, "cut_audio.f32")
y.astype("<f4").tofile(rawf)
print(f"audio {len(y) / 48000:.2f}s")

# two-pass loudnorm to -14 LUFS / -1.5 dBTP after a gentle compressor (source sits at -31.5 LUFS)
pre = "acompressor=threshold=-30dB:ratio=2.5:attack=5:release=150:knee=6"
m = subprocess.run([FF, "-hide_banner", "-nostats", "-f", "f32le", "-ar", "48000", "-ac", str(ch), "-i", rawf,
                    "-af", pre + ",loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True).stderr
meas = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={meas['input_i']}:measured_TP={meas['input_tp']}:"
      f"measured_LRA={meas['input_lra']}:measured_thresh={meas['input_thresh']}:offset={meas['target_offset']}:linear=true")
wav = os.path.join(WD, "cut_audio_norm.wav")
subprocess.run([FF, "-hide_banner", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", str(ch), "-i", rawf,
                "-af", pre + "," + ln + ",aresample=48000", "-c:a", "pcm_s24le", wav], check=True)
print("loudnorm measured", meas["input_i"], meas["input_tp"])

# ---- video: keep ranges + the Riven slide patch over the 23:58.8-24:01.5 mis-click
patch_src = (86329, 86490)  # source frames where the next slide flashes early
removed_before = lambda f: sum(max(0, min(f, c["f1"]) - c["f0"]) for c in cj["cuts"] if c["f0"] < f)
o0, o1 = patch_src[0] - removed_before(patch_src[0]), patch_src[1] - removed_before(patch_src[1])
still = os.path.join(WD, "patch_riven.png")
subprocess.run([FF, "-hide_banner", "-v", "error", "-y", "-ss", f"{86320 / 60:.4f}", "-i", os.path.join(WD, "src.mov"),
                "-frames:v", "1", "-vf", "crop=425:282:80:78", still], check=True)
# One select per removed range (a single 218-term expression overflows ffmpeg's parser). Each drops
# source frames [g0, g1) by timestamp, so earlier drops don't renumber later ones. Single-quoted at the
# filtergraph level, so the commas need no backslashes.
gaps = [(a[1], b[0]) for a, b in zip([[0, 0]] + keeps, keeps) if b[0] > a[1]]
sel = ",".join(f"select='not(between(t,{(g0 - 0.5) / 60:.5f},{(g1 - 0.5) / 60:.5f}))'" for g0, g1 in gaps)
fscript = os.path.join(WD, "filter.txt")
open(fscript, "w").write(
    f"[0:v]{sel},setpts=N/(60*TB)[cut];"
    f"[cut][1:v]overlay=x=80:y=78:enable='between(n,{o0},{o1 - 1})',format=yuv420p[v]")
print(f"patch output frames {o0}-{o1} ({o0 / 60:.2f}-{o1 / 60:.2f}s)")
subprocess.run([FF, "-hide_banner", "-v", "error", "-stats", "-y", "-i", os.path.join(WD, "src.mov"), "-i", still,
                "-i", wav, "-/filter_complex", fscript, "-map", "[v]", "-map", "2:a",
                "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-r", "60", "-g", "120",
                "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", OUT], check=True)
print("wrote", OUT)
