"""Sum the ISOLATED stems of a table into "ALL LAVS - SYNCED - automix sum.wav" (+ MP3).

Usage: py -3.11 sum_stems.py <out dir> <bwf time_reference> <desc prefix>
"""
import sys, os, glob, subprocess, numpy as np, soundfile as sf

d, time_ref, desc = sys.argv[1], sys.argv[2], sys.argv[3]
stems = sorted(glob.glob(os.path.join(d, "*ISOLATED*.wav")))
assert stems, "no stems"
mix = None
for p in stems:
    x, sr = sf.read(p, dtype='float32')
    assert sr == 48000
    mix = x if mix is None else mix + x
    print("  +", os.path.basename(p))
peak = float(np.abs(mix).max())
if peak > 0.99:
    mix *= 0.99 / peak
tmp = os.path.join(d, "_sum_tmp.wav")
sf.write(tmp, mix, 48000, subtype='FLOAT')
out = os.path.join(d, "ALL LAVS - SYNCED - automix sum.wav")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "copy", "-write_bext", "1", "-rf64", "auto",
                "-metadata", f"description={desc} | all stems summed (lavs + host, bleed removed)", "-metadata", f"time_reference={time_ref}",
                "-metadata", "originator=TES lav sync 2026-10-17", out], check=True)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", out, "-c:a", "libmp3lame", "-b:a", "320k", "-id3v2_version", "3",
                out[:-4] + ".mp3"], check=True)
os.remove(tmp)
print(f"wrote {os.path.basename(out)}  ({len(stems)} stems, peak {peak:.3f})")
