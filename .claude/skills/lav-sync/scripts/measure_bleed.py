"""How much of the players ends up on the host handheld, raw and after the automix?

Usage: py -3.11 measure_bleed.py <out dir> <host name> <player names comma-separated>
Frames of 10 ms. Owner = loudest level-matched track (same rule as automix.py). On frames a player owns clearly
(owner 20 dB above its floor), report where the handheld sits relative to that player's own lav, and how far the
ISOLATED handheld was pushed down there.
"""
import sys, os, glob, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfilt_zi

SR, FR = 48000, 480
BLOCK = FR * 6000
SOS = butter(4, [150, 5000], btype='band', fs=SR, output='sos')
d, host, players = sys.argv[1], sys.argv[2], sys.argv[3].split(",")


def frame_power(path):
    zi = sosfilt_zi(SOS) * 0.0
    out = []
    with sf.SoundFile(path) as f:
        n_fr = f.frames // FR
        pos = 0
        while pos < n_fr * FR:
            n = min(BLOCK, n_fr * FR - pos)
            x = f.read(n, dtype='float32')
            y, zi = sosfilt(SOS, x, zi=zi)
            out.append((y.reshape(-1, FR) ** 2).mean(axis=1))
            pos += n
    return np.concatenate(out)


def find(prefix, kind):
    pats = {"raw": f"{prefix} - SYNCED to cam TC *.wav", "iso": f"{prefix} - SYNCED - ISOLATED*.wav"}
    m = glob.glob(os.path.join(d, pats[kind]))
    assert len(m) == 1, (prefix, kind, m)
    return m[0]


names = players + [host]
P = np.stack([frame_power(find(n, "raw")) for n in names])
Piso_host = frame_power(find(host, "iso"))
L = min(P.shape[1], len(Piso_host))
P, Piso_host = P[:, :L], Piso_host[:L]
db = 10 * np.log10(P + 1e-12)
ref = np.percentile(db, 99.5, axis=1)
floor = np.percentile(db, 10, axis=1)
adj = np.clip(ref.max() - ref, -20, 20)
M = db + adj[:, None]
owner = np.argmax(M, axis=0)
hi = len(names) - 1
print(f"{d}: {L / 100 / 60:.1f} min, host = {host}")
print("  frames owned:", ", ".join(f"{n} {np.mean(owner == i) * 100:.0f}%" for i, n in enumerate(names)))
duck = 10 * np.log10((Piso_host + 1e-12) / (P[hi] + 1e-12))
for i, n in enumerate(players):
    sel = (owner == i) & (db[i] > floor[i] + 20)
    if sel.sum() < 100:
        continue
    rel = db[hi, sel] - M[i, sel]                 # handheld (raw) relative to the player's matched lav
    resid = rel + duck[sel]                       # after the automix
    print(f"  while {n:>8} talks ({sel.mean() * 100:4.1f}% of time): handheld raw sits {np.median(rel):+5.1f} dB below/above "
          f"the lav (p90 {np.percentile(rel, 90):+5.1f}); automix pushes it {np.median(duck[sel]):+5.1f} dB (p90 {np.percentile(duck[sel], 90):+5.1f}); "
          f"residual {np.median(resid):+5.1f} dB, worst 10% {np.percentile(resid, 90):+5.1f} dB")
sel = (owner == hi) & (db[hi] > floor[hi] + 20)
print(f"  while the host talks ({sel.mean() * 100:.1f}%): isolated host gain median {np.median(duck[sel]):+.1f} dB (should be ~0)")
