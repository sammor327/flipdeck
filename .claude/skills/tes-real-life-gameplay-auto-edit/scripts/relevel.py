"""Dialogue leveler for a rendered cut: measure every piece's integrated loudness, bring quiet segments up
(target -19 LUFS, gain clamped to -3..+9 dB, pieces with no speech left alone), add a gentle 2:1 compressor,
re-concat with the video streams copied, then the final -14 LUFS gain + true-peak limiter.

Usage: py -3.14 relevel.py <work dir of the cut> <out.mp4>
"""
import os, re, subprocess, sys

work, out = sys.argv[1], sys.argv[2]
TARGET, LO, HI = -18.0, -8.0, 9.0
AENC = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]


def lufs(path):
    r = subprocess.run(["ffmpeg", "-nostdin", "-i", path, "-vn", "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = re.search(r"I:\s+(-?[\d.]+) LUFS", r.stderr.split("Summary:")[-1])
    return float(m.group(1)) if m else None


pieces = [l.strip()[6:-1] for l in open(os.path.join(work, "list.txt"), encoding="utf-8") if l.startswith("file ")]
lv = []
for p in pieces:
    if os.path.basename(p).startswith("slate"):
        lv.append(p); continue
    q = p[:-4] + "_lv.mp4"
    L = lufs(p)
    gain = 0.0 if L is None or L < -45 else max(LO, min(HI, TARGET - L))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin", "-i", p, "-c:v", "copy",
                    "-af", f"volume={gain:.2f}dB,acompressor=threshold=-22dB:ratio=2:attack=12:release=220:makeup=1.5",
                    *AENC, q], check=True)
    print(f"  {os.path.basename(p)}  {L if L is not None else float('nan'):6.1f} LUFS  gain {gain:+5.1f} dB", flush=True)
    lv.append(q)
lst = os.path.join(work, "list_lv.txt")
open(lst, "w", encoding="utf-8").write("".join(f"file '{p.replace(os.sep, '/')}'\n" for p in lv))
raw = os.path.join(work, "concat_lv.mp4")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", raw], check=True)
L = lufs(raw) or -20.0
gain = max(-12.0, min(18.0, -14.0 - L))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin", "-i", raw, "-c:v", "copy",
                "-af", f"volume={gain:.2f}dB,alimiter=limit=0.8:attack=5:release=60:level=false", *AENC,
                "-movflags", "+faststart", out], check=True)
print(f"wrote {out}: pieces {len(pieces)}, concat {L:.1f} LUFS -> gain {gain:+.1f} dB, limiter -1.9 dBFS")
