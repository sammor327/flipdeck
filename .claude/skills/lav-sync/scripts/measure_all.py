"""Bleed matrix for a table: while track i owns a frame, how loud is every other track, raw and ISOLATED?

Usage: py -3.11 measure_all.py <out dir> <names comma-separated (players then host)>
Levels are what the mix hears: dB of the other track relative to the owner's own stem, median over the owner's clear
frames (owner 20 dB over its floor and loudest level-matched). Target for the ISOLATED column: -25 dB or lower.
"""
import sys, os, glob, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfilt_zi

SR, FR = 48000, 480
BLOCK = FR * 6000
SOS = butter(4, [150, 5000], btype='band', fs=SR, output='sos')
d, names = sys.argv[1], sys.argv[2].split(",")


def frame_power(path, L=None):
    zi = sosfilt_zi(SOS) * 0.0
    out = []
    with sf.SoundFile(path) as f:
        n_fr = f.frames // FR if L is None else L
        pos = 0
        while pos < n_fr * FR:
            n = min(BLOCK, n_fr * FR - pos)
            x = f.read(n, dtype='float32')
            y, zi = sosfilt(SOS, x, zi=zi)
            out.append((y.reshape(-1, FR) ** 2).mean(axis=1))
            pos += n
    return np.concatenate(out)


def find(prefix, kind):
    pat = f"{prefix} - SYNCED to cam TC *.wav" if kind == "raw" else f"{prefix} - SYNCED - ISOLATED*.wav"
    m = glob.glob(os.path.join(d, pat))
    assert len(m) == 1, (prefix, kind, m)
    return m[0]


L = None
for n in names:
    with sf.SoundFile(find(n, "raw")) as f:
        L = f.frames // FR if L is None else min(L, f.frames // FR)
RAW = np.stack([frame_power(find(n, "raw"), L) for n in names])
ISO = np.stack([frame_power(find(n, "iso"), L) for n in names])
eps = 1e-12
dbR, dbI = 10 * np.log10(RAW + eps), 10 * np.log10(ISO + eps)
ref = np.percentile(dbR, 99.5, axis=1)
floor = np.percentile(dbR, 10, axis=1)
M = dbR + np.clip(ref.max() - ref, -20, 20)[:, None]
owner = np.argmax(M, axis=0)
second = np.sort(M, axis=0)[-2]
print(f"{d}: {L / 6000:.1f} min")
print(f"{'owner talks':>34} | " + " | ".join(f"{n[:9]:>9}" for n in names))
for i, n in enumerate(names):
    sel = (owner == i) & (dbR[i] > floor[i] + 20) & (M[i] > second + 6)
    if sel.sum() < 100:
        print(f"{n[:30]:>30} ({sel.mean() * 100:3.0f}%) | too few clear frames")
        continue
    raw_rel = [np.median(dbR[j, sel] - dbR[i, sel]) for j in range(len(names))]
    iso_rel = [np.median(dbI[j, sel] - dbI[i, sel]) for j in range(len(names))]
    iso_p90 = [np.percentile(dbI[j, sel] - dbI[i, sel], 90) for j in range(len(names))]
    own_keep = np.median(dbI[i, sel] - dbR[i, sel])
    print(f"{n[:30]:>30} ({sel.mean() * 100:3.0f}%) | " + " | ".join(
        ("   own" + f"{own_keep:+4.1f}") if j == i else f"{raw_rel[j]:+5.1f}>{iso_rel[j]:+5.1f}" for j in range(len(names))))
    print(f"{'(worst 10% after)':>34} | " + " | ".join("         " if j == i else f"    {iso_p90[j]:+5.1f}" for j in range(len(names))))
print("cells: raw dB > isolated dB, both relative to the owner's own stem; 'own' = what the owner's stem keeps of itself")
