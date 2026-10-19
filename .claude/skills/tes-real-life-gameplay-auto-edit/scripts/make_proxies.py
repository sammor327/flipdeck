"""Premiere-attachable proxies for every angle: quarter-size H.264 (NVENC), same frame rate, same duration, same audio
layout and the original start timecode, named <original stem>_Proxy.mp4 in a Proxies folder next to the originals
(or under --out). Premiere: select the clips in the Project panel > right-click > Proxy > Attach Proxies and pick
these files; the Toggle Proxies button then switches the whole edit to them.

Usage: py -3.14 make_proxies.py <project.json> [--out <dir>] [--scale 960:540] [--only overhead,table] [--test 60]
"""
import argparse, json, os, subprocess, sys, time

ap = argparse.ArgumentParser()
ap.add_argument("project"); ap.add_argument("--out"); ap.add_argument("--scale", default="960:540")
ap.add_argument("--only"); ap.add_argument("--test", type=float, default=0, help="seconds (a short sample instead of the whole file)")
ap.add_argument("--cq", default="28")
A = ap.parse_args()
P = json.load(open(A.project, encoding="utf-8"))
angles = P["angles"]
if A.only:
    angles = {k: v for k, v in angles.items() if k in A.only.split(",")}
out_dir = A.out or os.path.join(os.path.dirname(next(iter(P["angles"].values()))["local"]), "Proxies")
os.makedirs(out_dir, exist_ok=True)


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=r_frame_rate,width,height:stream_tags=timecode:format=duration", "-of", "json", path],
                       capture_output=True, text=True)
    d = json.loads(r.stdout)
    st = d["streams"][0]
    return dict(fps=st["r_frame_rate"], tc=st.get("tags", {}).get("timecode"), dur=float(d["format"]["duration"]),
                w=st["width"], h=st["height"])


for key, ang in angles.items():
    src = ang["local"]
    info = probe(src)
    stem = os.path.splitext(os.path.basename(src))[0]
    dst = os.path.join(out_dir, (ang.get("short") or stem) + "_Proxy.mp4")
    if os.path.exists(dst) and not A.test:
        print("have", dst); continue
    t0 = time.time()
    args = ["ffmpeg", "-v", "error", "-y", "-nostdin", "-hwaccel", "cuda", "-i", src]
    if A.test:
        args += ["-t", str(A.test)]
    args += ["-map", "0:v:0", "-map", "0:a?", "-vf", f"scale={A.scale}:flags=bicubic",
             "-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", A.cq, "-b:v", "0", "-maxrate", "6M", "-bufsize", "12M",
             "-profile:v", "main", "-pix_fmt", "yuv420p", "-r", info["fps"], "-g", "60",
             "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-ar", "48000",
             "-movflags", "+faststart", "-map_metadata", "0"]
    if info["tc"]:
        args += ["-timecode", info["tc"]]
    args += [dst]
    r = subprocess.run(args)
    if r.returncode:
        raise SystemExit(f"proxy failed for {key}")
    out = probe(dst)
    print(f"{key:9s} {os.path.basename(dst)}  {out['w']}x{out['h']} {out['fps']} tc {out['tc']}  "
          f"{out['dur']:.2f}s (src {info['dur']:.2f}s)  {os.path.getsize(dst) / 1e6:.0f} MB  {time.time() - t0:.0f}s", flush=True)
print("proxies in", out_dir)
