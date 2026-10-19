"""Replacement stems, one per ORIGINAL recorder chunk, same sample count as the original, bleed removed, in two layouts.

Usage: py -3.11 build_variants.py <manifest.json> <label> <synced dir> <dest root> <host name> <host atem wav> <host shift samples>

  A - REPLACE IN PLACE : the chunk's first sample stays where the editor put it; the content is the clean (ISOLATED)
                         audio on the cam clock from that point on, so the recorder's drift is gone. Before the cam
                         started (pre-show) the original audio is kept as it was.
  B - REPLACE AT COMMON START : for chunks that were dropped end to end at the SAME start as the cam / host mic.
                         Chunk k carries the clean audio for cam time [sum of earlier chunk lengths, + its own length):
                         the recorder's head start against the cam is removed, and where the lav runs past the end of
                         the cam the file is silent. Replace every chunk and the whole stack is in lockstep.
Both: the host handheld as a drop-in for the ATEM MIC WAV (same length, same stereo layout, ch1 silent).
"""
import sys, os, json, glob, shutil, numpy as np, soundfile as sf

SR = 48000
man_path, label, synced_dir, dest, host, host_src, host_shift = sys.argv[1:8]
host_shift = int(host_shift)
man = json.load(open(man_path, encoding="utf-8"))
here = os.path.dirname(os.path.abspath(__file__))
A_DIR = os.path.join(dest, "A - REPLACE IN PLACE (keeps where you put each chunk)")
B_DIR = os.path.join(dest, "B - REPLACE AT COMMON START (chunks dropped at the cam start)")
for d_ in (A_DIR, B_DIR):
    os.makedirs(d_, exist_ok=True)


def iso_path(prefix):
    m = glob.glob(os.path.join(synced_dir, f"{prefix} - SYNCED - ISOLATED*.wav"))
    assert len(m) == 1, (prefix, m)
    return m[0]


BLOCK = SR * 60
rows = []
for lav, spec in man["lavs"].items():
    iso, sr = sf.read(iso_path(lav), dtype='float32')
    assert sr == SR
    REF = len(iso)
    al = json.load(open(os.path.join(here, f"align_{label}_{lav}.json")))
    for group, fit in zip(spec["groups"], al["groups"]):
        if fit["a"] is None:
            for p in group:
                rows.append(dict(lav=lav, source=os.path.basename(p), A=None, B=None, note="soundcheck before the cam rolled: no replacement"))
            continue
        a_s = int(round(fit["a"] * SR))
        for ch in fit["chunks"]:
            src, N, c = ch["path"], ch["samples"], ch["cum_start"]
            name = os.path.splitext(os.path.basename(src))[0] + " - ISOLATED.wav"
            # ---- A: start preserved, cam-clock clean audio from the cam start on, raw before it
            with sf.SoundFile(src) as f, sf.SoundFile(os.path.join(A_DIR, name), "w", SR, 1, subtype='FLOAT') as w:
                pos = 0
                while pos < N:
                    n = min(BLOCK, N - pos)
                    raw = f.read(n, dtype='float32')
                    idx = a_s + c + pos + np.arange(n)
                    out = raw.copy()
                    ok = (idx >= 0) & (idx < REF)
                    out[ok] = iso[idx[ok]]
                    w.write(out)
                    pos += n
            # ---- B: common start, slice of the cam-clock clean audio at the chunk's own position in the chain
            with sf.SoundFile(os.path.join(B_DIR, name), "w", SR, 1, subtype='FLOAT') as w:
                pos = 0
                while pos < N:
                    n = min(BLOCK, N - pos)
                    idx = c + pos + np.arange(n)
                    out = np.zeros(n, np.float32)
                    ok = idx < REF
                    out[ok] = iso[idx[ok]]
                    w.write(out)
                    pos += n
            a_from, a_to = max(0, -(a_s + c)) / SR, min(N, REF - (a_s + c)) / SR
            b_to = max(0, min(N, REF - c)) / SR
            rows.append(dict(lav=lav, source=os.path.basename(src), samples=N, seconds=N / SR, A=name, B=name,
                             A_clean_from_s=a_from, A_clean_to_s=a_to, B_audio_to_s=b_to,
                             chunk_start_vs_cam_s=(a_s + c) / SR))
            print(f"  {name}: {N} samples | A clean {a_from:.1f}-{a_to:.1f}s of the file | B audio to {b_to:.1f}s", flush=True)
    del iso

# ---- host drop-in for the ATEM MIC wav (both folders)
with sf.SoundFile(host_src) as f:
    N, chn, sub = f.frames, f.channels, f.subtype
y, _ = sf.read(iso_path(host), dtype='float32')
y = np.concatenate([y[host_shift:], np.zeros(host_shift, np.float32)])      # back onto the ATEM WAV's own clock
y = np.concatenate([y, np.zeros(max(0, N - len(y)), np.float32)])[:N]
out = np.zeros((N, chn), np.float32)
out[:, 0] = y
hname = os.path.splitext(os.path.basename(host_src))[0] + " - ISOLATED.wav"
sf.write(os.path.join(A_DIR, hname), out, SR, subtype=sub)
shutil.copyfile(os.path.join(A_DIR, hname), os.path.join(B_DIR, hname))
rows.append(dict(lav=host, source=os.path.basename(host_src), samples=N, seconds=N / SR, A=hname, B=hname,
                 note=f"{chn} ch {sub} like the original, ch1 silent; same clock as the ATEM WAV"))
print(f"  {hname}: {N} samples, {chn} ch {sub}")
json.dump(rows, open(os.path.join(dest, "replacements.json"), "w"), indent=1)
print("done")
