"""Check the rendered SYNCED files against the cam audio (expect 0.00 ms) and each MP3 against its WAV.

Usage: py -3.11 verify_sync.py <out dir> <ref cam wav>
"""
import sys, os, glob, subprocess, numpy as np, soundfile as sf
from scipy.signal import correlate, butter, sosfiltfilt

SR = 48000
SOS = butter(4, [300, 3000], btype='band', fs=SR, output='sos')
out_dir, ref_path = sys.argv[1], sys.argv[2]


def lag_ms(a_path, b_path, t_list, W=8.0, search=0.5):
    """Where does a_path's window at t land in b_path? Returns [(t, lag ms, corr)], lag = b_time - a_time."""
    res = []
    with sf.SoundFile(a_path) as fa, sf.SoundFile(b_path) as fb:
        for t in t_list:
            s0 = int(t * SR)
            if s0 + int(W * SR) > fa.frames or s0 + int((W + search) * SR) > fb.frames or s0 - int(search * SR) < 0:
                continue
            fa.seek(s0)
            a = fa.read(int(W * SR), dtype='float32', always_2d=True).mean(axis=1)
            if np.sqrt(np.mean(a ** 2)) < 1e-4:
                continue
            fb.seek(s0 - int(search * SR))
            b = fb.read(int((W + 2 * search) * SR), dtype='float32', always_2d=True).mean(axis=1)
            aa, bb = sosfiltfilt(SOS, a).astype(np.float32), sosfiltfilt(SOS, b).astype(np.float32)
            c = correlate(bb, aa, mode='valid', method='fft')
            j = int(np.argmax(c))
            conf = float(c[j] / (np.linalg.norm(aa) * np.linalg.norm(bb[j:j + len(aa)]) + 1e-12))
            res.append((t, (j - int(search * SR)) / SR * 1000, conf))
    return res


with sf.SoundFile(ref_path) as r:
    L = r.frames
ts = [L / SR * f for f in (0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95)]
for wav in sorted(glob.glob(os.path.join(out_dir, "*SYNCED*.wav"))):
    name = os.path.basename(wav)
    with sf.SoundFile(wav) as f:
        ok_len = f.frames == L
    # the wearer's loudest 8 s window inside each of 7 equal parts, so we test the lav on its own voice
    x, _ = sf.read(wav, dtype='float32')
    e = (x[:len(x) // SR * SR].reshape(-1, SR) ** 2).mean(axis=1)
    del x
    e8 = np.convolve(e, np.ones(8), mode='valid')
    seg = len(e8) // 7
    ts = [float(k * seg + int(np.argmax(e8[k * seg:(k + 1) * seg]))) for k in range(7)]
    r = lag_ms(wav, ref_path, ts)
    good = [x for x in r if x[2] > 0.1]
    lags = [x[1] for x in good]
    print(f"{name[:70]:70} len={'OK' if ok_len else 'MISMATCH'}  vs cam: "
          + (f"{len(good)}/{len(r)} windows, lag median {np.median(lags):+.3f} ms, max |lag| {max(abs(x) for x in lags):.3f} ms"
             if good else f"no confident windows ({len(r)} tried)"))
    mp3 = wav[:-4] + ".mp3"
    if os.path.exists(mp3):
        tmp = os.path.join(out_dir, "_mp3check.wav")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", mp3, "-c:a", "pcm_f32le", tmp], check=True)
        r2 = lag_ms(wav, tmp, ts[1:4])
        with sf.SoundFile(tmp) as f:
            dl = f.frames - L
        os.remove(tmp)
        print(f"{'':70}   mp3 decoded by ffmpeg: {len(r2)} windows, lag {np.median([x[1] for x in r2]) if r2 else float('nan'):+.3f} ms, "
              f"length diff {dl:+d} samples")
