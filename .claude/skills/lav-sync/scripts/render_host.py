"""Put the host's handheld (an ATEM MIC track) on the cam clock: mono, shifted by its measured lag, cut to the cam length.

Usage: py -3.11 render_host.py <manifest.json> <out dir>
Manifest "host": {"name": "Kangas HOST handheld (ATEM MIC 1)", "atem_wav": "<ATEM 'MIC n 01.wav'>", "channel": 0,
                  "lag_ms": 0.28}
lag_ms is how far the MIC WAV sits behind the reference (positive = MIC is late, so it is shifted earlier). Measure it
with probe_mics.py <atem wav> <ref wav>; on the C9 ARAM day the ATEM's own MIC WAVs sat +0.25 to +0.31 ms behind the
ISO audio. Writes "<name> - SYNCED to cam TC <tc>.wav" (+ MP3) with the same BWF time_reference as the lavs.
Does nothing when the manifest has no host.
"""
import sys, os, json, subprocess, datetime, numpy as np, soundfile as sf

man = json.load(open(sys.argv[1], encoding="utf-8"))
out_dir = sys.argv[2]
host = man.get("host")
if not host:
    print("manifest has no host: nothing to do")
    sys.exit(0)
SR = 48000
tc, fps = man["tc"], float(man.get("fps", 59.94))
hh, mm, ss, ff = (int(v) for v in tc.replace(";", ":").split(":"))
TIME_REF = int(round((hh * 3600 + mm * 60 + ss + ff / round(fps)) * SR))
tc_disp = f"{hh:02d}:{mm:02d}:{ss:02d};{ff:02d}" if abs(fps - round(fps)) > 1e-6 else f"{hh:02d}:{mm:02d}:{ss:02d}:{ff:02d}"
tc_file = tc_disp.replace(":", "-").replace(";", "-")
with sf.SoundFile(man["ref"]) as r:
    L = r.frames
x = sf.read(host["atem_wav"], dtype='float32', always_2d=True)[0][:, int(host.get("channel", 0))]
shift = -int(round(float(host.get("lag_ms", 0.0)) / 1000 * SR))     # MIC late by lag -> move it earlier
y = np.zeros(L, np.float32)
if shift >= 0:
    n = min(len(x), L - shift)
    y[shift:shift + n] = x[:n]
else:
    n = min(len(x) + shift, L)
    y[:n] = x[-shift:-shift + n]
os.makedirs(out_dir, exist_ok=True)
out = os.path.join(out_dir, f"{host['name']} - SYNCED to cam TC {tc_file}.wav")
tmp = out + ".tmp.wav"
sf.write(tmp, y, SR, subtype='FLOAT')
desc = f"{man['table']} | {host['name']} | synced, starts at cam TC {tc_disp}"
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "copy", "-write_bext", "1", "-rf64", "auto",
                "-metadata", f"description={desc}", "-metadata", f"time_reference={TIME_REF}",
                "-metadata", f"originator=TES lav sync {datetime.date.today().isoformat()}", out], check=True)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", out, "-c:a", "libmp3lame", "-b:a", "320k",
                "-id3v2_version", "3", out[:-4] + ".mp3"], check=True)
os.remove(tmp)
print(f"{os.path.basename(out)}: {len(x) / SR:.2f}s source, shifted {shift:+d} samples, cut to {L / SR:.2f}s, peak {np.abs(y).max():.3f}")
