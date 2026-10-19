"""Synthesize the soft card fly-in whoosh and a quieter score pip. Royalty free by construction.
Writes sfx/whoosh.wav (0.55 s) and sfx/pip.wav (0.35 s), 48 kHz stereo, peaks about -12 dBFS.
"""
import os, numpy as np, wave

SR = 48000
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sfx")
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)


def write(path, L, R):
    x = np.stack([L, R], 1)
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def bandpass_sweep(n, f0, f1, q=1.2):
    """White noise through a resonant band-pass whose centre glides f0 -> f1 (biquad, sample by sample)."""
    noise = rng.standard_normal(n)
    y = np.zeros(n)
    x1 = x2 = y1 = y2 = 0.0
    fs = np.geomspace(f0, f1, n)
    for i in range(n):
        w0 = 2 * np.pi * fs[i] / SR
        alpha = np.sin(w0) / (2 * q)
        b0, b1, b2 = alpha, 0.0, -alpha
        a0, a1, a2 = 1 + alpha, -2 * np.cos(w0), 1 - alpha
        x0 = noise[i]
        y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, x0, y1, y0
        y[i] = y0
    return y


# Whoosh: 550 ms, airy band sweep 900 -> 2600 Hz with a soft swell that peaks at 40% and tails out.
n = int(0.55 * SR)
t = np.linspace(0, 1, n)
env = np.sin(np.pi * np.clip(t / 0.8, 0, 1)) ** 1.6 * np.exp(-2.2 * t)
air = bandpass_sweep(n, 900, 2600, q=1.0) * env
# a faint low thump at the landing (t = 0.42) so it reads as the card touching down
k = int(0.42 * SR)
th = np.zeros(n)
m = n - k
tt = np.arange(m) / SR
th[k:] = np.sin(2 * np.pi * (120 * tt - 60 * tt * tt)) * np.exp(-28 * tt) * 0.5
sig = air / (np.max(np.abs(air)) + 1e-9) * 0.75 + th
sig *= 0.25  # about -12 dBFS peak
# a touch of stereo: the right channel lags 0.4 ms and is a little duller
lag = int(0.0004 * SR)
R = np.concatenate([np.zeros(lag), sig[:-lag]]) * 0.9
write(os.path.join(out, "whoosh.wav"), sig, R)

# Score pip: 350 ms, two soft sine partials (G5 + D6) with a fast attack and a gentle decay.
n = int(0.35 * SR)
tt = np.arange(n) / SR
pip = (np.sin(2 * np.pi * 784 * tt) * 0.6 + np.sin(2 * np.pi * 1175 * tt) * 0.3) * np.exp(-9 * tt)
pip *= np.minimum(1, tt / 0.004)
pip *= 0.18
write(os.path.join(out, "pip.wav"), pip, pip)
print("wrote", os.listdir(out))
