"""Pad the automix outputs (which end on a whole 10 ms frame) to exactly the reference length and refresh their MP3s.

Usage: py -3.11 pad_fix.py <out dir> <ref wav> <bwf time_reference> <desc prefix>
"""
import sys, os, glob, subprocess, datetime, soundfile as sf

d, ref, time_ref, desc = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
with sf.SoundFile(ref) as r:
    L = r.frames
for wav in sorted(glob.glob(os.path.join(d, "*ISOLATED*.wav")) + glob.glob(os.path.join(d, "ALL LAVS*.wav"))):
    with sf.SoundFile(wav) as f:
        n = f.frames
    if n == L:
        print("ok     ", os.path.basename(wav))
        continue
    tmp = wav + ".pad.wav"
    label = os.path.basename(wav)[:-4]
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-af", f"apad=whole_len={L}",
                    "-c:a", "pcm_f32le", "-write_bext", "1", "-rf64", "auto",
                    "-metadata", f"description={desc} | {label}", "-metadata", f"time_reference={time_ref}",
                    "-metadata", f"originator=TES lav sync {datetime.date.today().isoformat()}", tmp], check=True)
    os.replace(tmp, wav)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "320k",
                    "-id3v2_version", "3", wav[:-4] + ".mp3"], check=True)
    with sf.SoundFile(wav) as f:
        print(f"padded {n} -> {f.frames}", os.path.basename(wav))
