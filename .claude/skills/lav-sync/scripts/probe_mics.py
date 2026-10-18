"""Level profile of an ATEM audio WAV (stereo) and its offset against a reference cam WAV.

Usage: py -3.11 probe_mics.py <atem wav> <ref wav> [window start minutes ...]
"""
import sys, numpy as np, soundfile as sf
from scipy.signal import correlate, butter, sosfiltfilt

SR = 48000
SOS = butter(4, [300, 3000], btype='band', fs=SR, output='sos')
path, ref = sys.argv[1], sys.argv[2]
mins = [float(m) for m in sys.argv[3:]] or [10, 40, 70]
with sf.SoundFile(path) as f:
    print(f"{path.split('/')[-1]}: {f.frames / SR / 60:.2f} min, {f.channels} ch, {f.subtype}")
    nmin = int(f.frames // (60 * SR))
    prof = []
    for m in range(nmin):
        f.seek(m * 60 * SR)
        x = f.read(60 * SR, dtype='float32', always_2d=True)
        prof.append(np.sqrt(np.mean(x ** 2, axis=0)))
    prof = np.array(prof)
    for ch in range(prof.shape[1]):
        p = prof[:, ch]
        print(f"  ch{ch}: per-minute rms median {np.median(p):.4f}  p90 {np.percentile(p, 90):.4f}  max {p.max():.4f}  "
              f"minutes > 0.01: {(p > 0.01).sum()}/{len(p)}")
    with sf.SoundFile(ref) as r:
        for m in mins:
            s0 = int(m * 60 * SR)
            f.seek(s0)
            a = f.read(10 * SR, dtype='float32', always_2d=True)
            r.seek(max(0, s0 - 5 * SR))
            b = r.read(20 * SR, dtype='float32', always_2d=True).mean(axis=1)
            for ch in range(a.shape[1]):
                aa = sosfiltfilt(SOS, a[:, ch]).astype(np.float32)
                bb = sosfiltfilt(SOS, b).astype(np.float32)
                c = correlate(bb, aa, mode='valid', method='fft')
                j = int(np.argmax(np.abs(c)))
                conf = c[j] / (np.linalg.norm(aa) * np.linalg.norm(bb[j:j + len(aa)]) + 1e-12)
                lag = (max(0, s0 - 5 * SR) + j - s0) / SR
                print(f"  @{m:.0f} min ch{ch}: rms {np.sqrt(np.mean(a[:, ch] ** 2)):.4f}  ref lag {lag * 1000:+.2f} ms  corr {conf:+.3f}")
