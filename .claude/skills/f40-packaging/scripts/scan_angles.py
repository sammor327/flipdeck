"""Sample every keyframe (vMix MultiCorder writes one per second) of one or more
recordings into a small RGB array, for the program-feed classifier.

Usage: py -3.14 scan_angles.py <out.npz> <name>=<video>[|<part 2>] [<name>=<video> ...]
  e.g. scan_angles.py work/scan.npz out1="F:/Vmix Records/F40-Ziggs/MultiCorder7 - Output 1 ....mp4"
  A split recording (00000 + 00001) is one name with its parts joined by "|".

Writes, per name: <name> (N x 90 x 160 x 3 uint8) and <name>_t (N float seconds,
the keyframe's own timestamp in that file).
"""
import sys, subprocess, numpy as np, os

FF = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "node_modules", "ffmpeg-static", "ffmpeg.exe")
FP = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "node_modules", "@remotion",
                  "compositor-win32-x64-msvc", "ffprobe.exe")
W, H = 160, 90


def keyframe_times(path):
    out = subprocess.run([FP, "-v", "error", "-select_streams", "v", "-skip_frame", "nokey",
                          "-show_entries", "frame=pts_time", "-of", "csv=p=0", path],
                         capture_output=True, text=True, check=True).stdout
    return np.array([float(x) for x in out.split() if x.strip()])


def frames(path):
    p = subprocess.run([FF, "-v", "error", "-skip_frame", "nokey", "-i", path, "-vsync", "0",
                        "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                       capture_output=True, check=True)
    a = np.frombuffer(p.stdout, np.uint8)
    return a.reshape(-1, H, W, 3)


def duration(path):
    return float(subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                capture_output=True, text=True, check=True).stdout.strip())


out = sys.argv[1]
data = {}
for arg in sys.argv[2:]:
    name, paths = arg.split("=", 1)
    # a recording over 30 min is split into 00000/00001 parts: name="<part 1>|<part 2>" joins them,
    # each part's times shifted by the parts before it, so the index stays ~one keyframe per second
    fs, ts, base = [], [], 0.0
    for path in paths.split("|"):
        t = keyframe_times(path)
        f = frames(path)
        n = min(len(t), len(f))
        fs.append(f[:n]); ts.append(t[:n] + base)
        base += duration(path)
    f, t = np.concatenate(fs), np.concatenate(ts)
    data[name], data[name + "_t"] = f, t
    print(name, len(t), "keyframes", f"{t[0]:.2f}..{t[-1]:.2f}", f"({len(fs)} part(s))", flush=True)
np.savez_compressed(out, **data)
