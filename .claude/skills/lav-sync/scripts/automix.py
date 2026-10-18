"""Owner-wins automix: on every synced lav keep only its wearer, duck everybody else's bleed.

Usage: py -3.11 automix.py <out dir> <bwf time_reference> <desc prefix> <name=path> [name=path ...] [--aux name=path ...]
All inputs are mono 48 kHz WAVs on the same clock and the same length (the SYNCED files).
--aux tracks (e.g. the host's handheld) take part in deciding who is talking but only get written if listed
normally as well.

How it decides: 10 ms frames, band-passed (150-5000 Hz) RMS per track, each track level-matched on its own
loud-speech reference (99.5th percentile), peak-held with an 80 ms release so a talker keeps ownership through
the gaps between words. gain_i = (P_i / P_max) ** (EXP/2) in amplitude, floored at FLOOR_DB: the loudest track
(the wearer: a lav hears its own wearer 15-25 dB above the others) stays at 0 dB, a track whose signal is 15 dB
below the loudest is pushed down a further 30 dB. Two people talking over each other at similar level both stay
open. Gains are smoothed 5 ms up / 30 ms down and interpolated per sample.
Also writes "ALL - automix sum.wav": the stems summed, i.e. the clean table mix.
"""
import sys, os, subprocess, datetime, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfilt_zi

SR, FR = 48000, 480                 # 10 ms frames
BLOCK = FR * 6000                   # 60 s
EXP, FLOOR_DB = 2.0, -35.0
REL_FRAMES = 8.0                    # 80 ms level release
UP_TC, DOWN_TC = 0.5, 3.0           # gain smoothing in frames (5 ms / 30 ms)
SOS = butter(4, [150, 5000], btype='band', fs=SR, output='sos')

args = sys.argv[1:]
out_dir, time_ref, desc = args[0], int(args[1]), args[2]
names, paths, aux = [], [], set()
mode = "main"
for a in args[3:]:
    if a == "--aux":
        mode = "aux"; continue
    n, p = a.split("=", 1)
    names.append(n); paths.append(p)
    if mode == "aux":
        aux.add(n)
os.makedirs(out_dir, exist_ok=True)
N = len(paths)
L = None
for p in paths:
    with sf.SoundFile(p) as f:
        assert f.samplerate == SR and f.channels == 1, p
        L = f.frames if L is None else min(L, f.frames)
NF = L // FR
print(f"{N} tracks, {L / SR / 60:.1f} min, {NF} frames", flush=True)

# ---- pass 1: frame power per track
P = np.zeros((N, NF), np.float32)
for i, p in enumerate(paths):
    zi = sosfilt_zi(SOS) * 0.0
    with sf.SoundFile(p) as f:
        pos = 0
        while pos < NF * FR:
            n = min(BLOCK, NF * FR - pos)
            x = f.read(n, dtype='float32')
            y, zi = sosfilt(SOS, x, zi=zi)
            P[i, pos // FR:(pos + n) // FR] = (y.reshape(-1, FR) ** 2).mean(axis=1)
            pos += n
    print(f"  levels {names[i]}", flush=True)

# ---- level match + peak-hold release
db = 10 * np.log10(P + 1e-12)
ref = np.percentile(db, 99.5, axis=1)                      # each wearer's loud speech
floor = np.percentile(db, 10, axis=1)
adj = np.clip(ref.max() - ref, -20, 20)                    # bring every track's own-speech up to the hottest one
for i in range(N):
    print(f"  {names[i]:>10}: floor {floor[i]:6.1f} dB  loud speech {ref[i]:6.1f} dB  -> level match {adj[i]:+.1f} dB"
          + ("  (aux: used for decisions only)" if names[i] in aux else ""))
Pm = P * (10 ** (adj / 10))[:, None]
rel = np.exp(-1.0 / REL_FRAMES)
H = np.empty_like(Pm)
h = Pm[:, 0].copy()
for t in range(NF):                                        # peak hold with exponential release
    h = np.maximum(Pm[:, t], h * rel)
    H[:, t] = h

# ---- owner-wins gains, smoothed
ratio = H / (H.max(axis=0, keepdims=True) + 1e-20)
G = np.clip(ratio ** (EXP / 2), 10 ** (FLOOR_DB / 20), 1.0).astype(np.float32)
cu, cd = 1 - np.exp(-1 / UP_TC), 1 - np.exp(-1 / DOWN_TC)
Gs = np.empty_like(G)
g = G[:, 0].copy()
for t in range(NF):
    d = G[:, t] - g
    g = g + d * np.where(d > 0, cu, cd)
    Gs[:, t] = g
for i in range(N):
    on = (Gs[i] > 0.5).mean() * 100
    print(f"  {names[i]:>10}: open (gain > -6 dB) {on:5.1f}% of the time, median gain {20 * np.log10(np.median(Gs[i]) + 1e-9):6.1f} dB")

# ---- pass 2: apply (per-sample linear interpolation between frame centres) and write
centres = np.arange(NF) * FR + FR / 2
tmp = os.path.join(out_dir, "_mix_tmp.wav")
mix = np.zeros(NF * FR, np.float32)                        # the stems summed, built block by block
written = []
ORIGINATOR = f"TES lav sync {datetime.date.today().isoformat()}"
for i, p in enumerate(paths):
    if names[i] in aux:
        continue
    stem = os.path.join(out_dir, f"{names[i]} - SYNCED - ISOLATED (own voice, bleed ducked).wav")
    with sf.SoundFile(p) as f, sf.SoundFile(tmp, "w", SR, 1, subtype='FLOAT') as w:
        pos = 0
        while pos < NF * FR:
            n = min(BLOCK, NF * FR - pos)
            x = f.read(n, dtype='float32')
            gain = np.interp(np.arange(pos, pos + n), centres, Gs[i]).astype(np.float32)
            y = x * gain
            w.write(y)
            mix[pos:pos + n] += y
            pos += n
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "copy", "-write_bext", "1",
                    "-rf64", "auto", "-metadata", f"description={desc} | {names[i]} | isolated: own voice, bleed ducked",
                    "-metadata", f"time_reference={time_ref}", "-metadata", f"originator={ORIGINATOR}", stem], check=True)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", stem, "-c:a", "libmp3lame", "-b:a", "320k",
                    "-id3v2_version", "3", os.path.splitext(stem)[0] + ".mp3"], check=True)
    written.append(os.path.basename(stem))
    print(f"  wrote {os.path.basename(stem)}", flush=True)
peak = float(np.abs(mix).max())
if peak > 0.99:
    mix *= 0.99 / peak
sf.write(tmp, mix, SR, subtype='FLOAT')
summ = os.path.join(out_dir, "ALL LAVS - SYNCED - automix sum.wav")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "copy", "-write_bext", "1", "-rf64", "auto",
                "-metadata", f"description={desc} | all lavs automixed", "-metadata", f"time_reference={time_ref}", summ], check=True)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", summ, "-c:a", "libmp3lame", "-b:a", "320k",
                "-id3v2_version", "3", os.path.splitext(summ)[0] + ".mp3"], check=True)
os.remove(tmp)
np.save(os.path.join(out_dir, "_automix_gains.npy"), Gs)
print("done:", written + [os.path.basename(summ)])
