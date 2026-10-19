"""QC a rendered cut: a contact sheet of the first frame after every cut (plus the slate), the file's facts, and
per-segment audio loudness so a dead or hot segment stands out.
Usage: py -3.14 qc.py <cut.json> <mp4> <out dir>"""
import json, os, subprocess, sys, re
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C

cutp, mp4, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
cut = C.load_cut(cutp)
pos = cut["slate"]["seconds"] if cut.get("slate") else 0.0
marks = [(0.6, "slate")]
rows = []
for s in cut["segs"]:
    marks.append((pos + min(1.2, s["dur"] / 2), f"{s['i']} {s['angle'][:4]} {C.mmss(s['a'])}"))
    rows.append((pos, s)); pos += s["dur"]
# frames
tiles = []
for i, (t, label) in enumerate(marks):
    p = os.path.join(out, f"f{i:03d}.jpg")
    if not os.path.exists(p):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", mp4, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", p])
    if os.path.exists(p):
        tiles.append((label, Image.open(p)))
cols = 8
th = tiles[0][1].height
rowsn = (len(tiles) + cols - 1) // cols
sheet = Image.new("RGB", (cols * 480, rowsn * (th + 16)), (0, 0, 0))
d = ImageDraw.Draw(sheet)
for i, (label, im) in enumerate(tiles):
    x, y = (i % cols) * 480, (i // cols) * (th + 16)
    sheet.paste(im, (x, y + 16)); d.text((x + 3, y + 2), label, fill=(255, 255, 0))
sheet.save(os.path.join(out, "cuts_sheet.jpg"), quality=80)
# loudness per segment (integrated LUFS over the segment)
r = subprocess.run(["ffmpeg", "-nostdin", "-i", mp4, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
summ = r.stderr.split("Summary:")[-1]
print("file:", mp4)
print(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size,bit_rate", "-of", "default=nw=1", mp4], capture_output=True, text=True).stdout.strip().replace("\n", "  "))
print("loudness:", " ".join(l.strip() for l in summ.splitlines() if l.strip())[:200])
# a quick per-segment RMS via astats on each range (first 40 segments to keep it short)
print("per-segment mean volume (dB):")
for pos0, s in rows:
    rr = subprocess.run(["ffmpeg", "-nostdin", "-ss", f"{pos0:.3f}", "-t", f"{s['dur']:.3f}", "-i", mp4, "-vn", "-af", "volumedetect", "-f", "null", "-"],
                        capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = re.search(r"mean_volume: (-?[\d.]+) dB", rr.stderr); mx = re.search(r"max_volume: (-?[\d.]+) dB", rr.stderr)
    print(f"  {C.mmss(pos0)} seg {s['i']:3d} {s['angle']:8s} {s['dur']:5.1f}s mean {m.group(1) if m else '?':>6s} max {mx.group(1) if mx else '?':>6s}  {s['note'][:60]}")
