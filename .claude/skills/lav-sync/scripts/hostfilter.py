"""Host handheld filter: keep the host, drop the players that bleed into the handheld.

Usage: py -3.11 hostfilter.py <out dir> <host name> <player names comma-separated> <bwf time_reference> <desc prefix>
         [--floor_db -45] [--margin_db 3]

Why not owner-wins: the handheld hears the players only 9-20 dB under their own lavs and its own-voice level is
unknown, so a level-matched ratio leaves 5-15 dB of player audio on it. This instead PREDICTS the bleed:
  1. 10 ms frame powers (150-5000 Hz) for the handheld H and each lav L_i.
  2. Couplings measured from the recording itself: c_i = how loud player i is on the handheld relative to their own lav
     (median over frames that player clearly owns), d_i = how loud the host is on lav i relative to the handheld
     (median over frames the host clearly owns).
  3. Each lav's own-voice power: L_i' = max(L_i - d_i * H, 0)  (takes the host's bleed back out of the lav).
     Predicted bleed on the handheld: B = sum_i c_i * L_i'  (+ the handheld's noise floor).
  4. Two gains, the lower one wins: (a) threshold rule, 0 dB once the handheld rises THRESH dB (10) above the predicted
     bleed, SLOPE (3) dB of attenuation per dB below that; (b) owner-wins, the same ratio rule automix.py uses, against
     the loudest level-matched lav. Every level is peak-held 80 ms first (instant attack) so a talker keeps the mic
     through syllable gaps and a newcomer's onset closes it at once; holding only the gain, or only the handheld,
     leaks the players' first syllables. Floor -45 dB, smoothed 5 ms up / 30 ms down, applied per sample.
     Measured on the C9 tables (measure_all.py): players end up 36-45 dB under the host's stem on median, 14-23 dB in
     the worst tenth of frames, the host itself at 0 dB.
Writes "<host> - SYNCED - ISOLATED (own voice, bleed ducked).wav/.mp3" over the automix version.
"""
import sys, os, glob, subprocess, argparse, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfilt_zi

SR, FR = 48000, 480
BLOCK = FR * 6000
SOS = butter(4, [150, 5000], btype='band', fs=SR, output='sos')
ap = argparse.ArgumentParser()
ap.add_argument("out_dir"); ap.add_argument("host"); ap.add_argument("players"); ap.add_argument("time_ref", type=int); ap.add_argument("desc")
ap.add_argument("--floor_db", type=float, default=-45.0)
ap.add_argument("--margin_db", type=float, default=3.0)
ap.add_argument("--rel_frames", type=float, default=8.0)
ap.add_argument("--thresh_db", type=float, default=10.0)
ap.add_argument("--slope", type=float, default=3.0)
ap.add_argument("--dry", action="store_true")
A = ap.parse_args()
d, players = A.out_dir, A.players.split(",")


def find(prefix):
    m = glob.glob(os.path.join(d, f"{prefix} - SYNCED to cam TC *.wav"))
    assert len(m) == 1, (prefix, m)
    return m[0]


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


host_path = find(A.host)
with sf.SoundFile(host_path) as f:
    NS = f.frames
NF = NS // FR
H = frame_power(host_path, NF)
Ls = np.stack([frame_power(find(p), NF) for p in players])
eps = 1e-12
dbH, dbL = 10 * np.log10(H + eps), 10 * np.log10(Ls + eps)
floorH, floorL = np.percentile(dbH, 10), np.percentile(dbL, 10, axis=1)
refL = np.percentile(dbL, 99.5, axis=1)
ML = dbL + (refL.max() - refL)[:, None]                 # lavs level-matched among themselves
top = np.argmax(ML, axis=0)
second = np.sort(ML, axis=0)[-2]
# ---- couplings
c = np.zeros(len(players)); d_ = np.zeros(len(players))
for i, p in enumerate(players):
    solo = (top == i) & (ML[i] > second + 10) & (dbL[i] > floorL[i] + 25)
    c[i] = np.median(H[solo] / Ls[i, solo]) if solo.sum() > 200 else 10 ** (-1.5)
    print(f"  {p:>8}: on the handheld {10 * np.log10(c[i]):+6.1f} dB rel. own lav  ({solo.mean() * 100:4.1f}% solo frames)")
# host-solo frames: handheld far above what any lav predicts with the couplings above
pred0 = (c[:, None] * Ls).sum(axis=0)
hsolo = (H > pred0 * 10 ** (1.5)) & (dbH > floorH + 25)
for i, p in enumerate(players):
    d_[i] = np.median(Ls[i, hsolo] / H[hsolo]) if hsolo.sum() > 200 else 10 ** (-1.5)
    print(f"  host on {p:>8}'s lav {10 * np.log10(d_[i]):+6.1f} dB rel. handheld")
print(f"  host-solo frames {hsolo.mean() * 100:.1f}%")
# ---- predicted bleed and gain
Lown = np.maximum(Ls - d_[:, None] * H[None, :], 0.0)
B = (c[:, None] * Lown).sum(axis=0) + 10 ** (floorH / 10)
rel = np.exp(-1.0 / A.rel_frames)


def hold(x):
    """Peak hold with an 80 ms release: instant attack, slow decay. Every track gets it, so a talker keeps
    ownership through syllable gaps and a newcomer's onset flips it at once (same idea as automix.py)."""
    y = np.empty_like(x); h = x[..., 0].copy()
    for t in range(x.shape[-1]):
        h = np.maximum(x[..., t], h * rel)
        y[..., t] = h
    return y


Hh, Lh = hold(H), hold(Ls)
Lown_h = np.maximum(Lh - d_[:, None] * Hh[None, :], 0.0)
Bh = (c[:, None] * Lown_h).sum(axis=0) + 10 ** (floorH / 10)
snr = 10 * np.log10((Hh + eps) / (Bh + eps))             # how far the handheld rises above the predicted bleed
psolo = np.zeros(NF, bool)
for i in range(len(players)):
    psolo |= (top == i) & (ML[i] > second + 10) & (dbL[i] > floorL[i] + 25)
loud = dbH > floorH + 25
pr = lambda x: " ".join(f"p{q}={np.percentile(x, q):+5.1f}" for q in (10, 50, 90, 99))
print(f"  signal-to-bleed on the handheld: while a player is solo  {pr(snr[psolo])}")
print(f"                                   handheld loud, any time  {pr(snr[loud])}")
print(f"                                   frames above {A.thresh_db:.0f} dB: {np.mean(snr > A.thresh_db) * 100:.1f}%  above 15 dB: {np.mean(snr > 15) * 100:.1f}%")
if A.dry:
    sys.exit(0)
thr_db = np.clip(A.slope * (snr - A.thresh_db), A.floor_db, 0.0)   # 0 dB once the handheld clears the threshold, steep below
# owner-wins view (same rule as automix.py, EXP 2): the handheld against the loudest level-matched lav
allref = np.concatenate([[np.percentile(dbH, 99.5)], refL])
adjA = np.clip(allref.max() - allref, -20, 20)
ow_db = np.clip(2.0 * ((10 * np.log10(Hh + eps) + adjA[0]) - (10 * np.log10(Lh + eps) + adjA[1:, None]).max(axis=0)), A.floor_db, 0.0)
gdb = np.minimum(thr_db, ow_db)                            # whichever view says "that is a player" wins
print(f"  threshold rule alone: open {np.mean(thr_db > -6) * 100:.1f}%   owner-wins alone: open {np.mean(ow_db > -6) * 100:.1f}%   combined: open {np.mean(gdb > -6) * 100:.1f}%")
G = np.clip(10 ** (gdb / 20), 10 ** (A.floor_db / 20), 1.0).astype(np.float32)
cu, cd = 1 - np.exp(-1 / 0.5), 1 - np.exp(-1 / 3.0)
g = G[0]; Gs = np.empty_like(G)
for t in range(NF):
    dlt = G[t] - g
    g = g + dlt * (cu if dlt > 0 else cd)
    Gs[t] = g
print(f"  handheld open (> -6 dB) {np.mean(Gs > 0.5) * 100:.1f}% of the time, median gain {20 * np.log10(np.median(Gs)):.1f} dB")
# ---- apply and write
centres = np.arange(NF) * FR + FR / 2
tmp = os.path.join(d, "_host_tmp.wav")
with sf.SoundFile(host_path) as f, sf.SoundFile(tmp, "w", SR, 1, subtype='FLOAT') as w:
    pos = 0
    while pos < NS:
        n = min(BLOCK, NS - pos)
        x = f.read(n, dtype='float32')
        gain = np.interp(np.arange(pos, pos + n), centres, Gs).astype(np.float32)
        w.write(x * gain)
        pos += n
stem = os.path.join(d, f"{A.host} - SYNCED - ISOLATED (own voice, bleed ducked).wav")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "copy", "-write_bext", "1", "-rf64", "auto",
                "-metadata", f"description={A.desc} | {A.host} | isolated: own voice, players' bleed removed (bleed-predicted gate)",
                "-metadata", f"time_reference={A.time_ref}", "-metadata", "originator=TES lav sync 2026-10-17", stem], check=True)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", stem, "-c:a", "libmp3lame", "-b:a", "320k",
                "-id3v2_version", "3", os.path.splitext(stem)[0] + ".mp3"], check=True)
os.remove(tmp)
np.save(os.path.join(d, "_host_gain.npy"), Gs)
print("wrote", os.path.basename(stem))
