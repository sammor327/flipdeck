"""10 ms RMS envelope of a 16 kHz mono wav, in dBFS, for the cut builder and aligner.

Usage: py -3.14 envelope.py <16k mono wav> <out env_db.npy>
"""
import sys, wave
import numpy as np

wav, out = sys.argv[1:3]
with wave.open(wav) as w:
    sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0
hop = sr // 100
n = len(a) // hop
rms = np.sqrt(np.mean(a[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
db = 20 * np.log10(rms)
np.save(out, db.astype(np.float32))
print(f"{n} frames, median {np.median(db):.1f} dB, p10 {np.percentile(db, 10):.1f} dB, p90 {np.percentile(db, 90):.1f} dB")
