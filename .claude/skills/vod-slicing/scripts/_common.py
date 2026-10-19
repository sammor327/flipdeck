"""Shared helpers: locating ffmpeg/ffprobe and formatting timecodes.

Nothing here assumes a system-wide ffmpeg. Most machines that do video work
already have one of these three, and checking in this order means a repo's
pinned binary wins over whatever happens to be on PATH.
"""
import os
import shutil
import subprocess
import sys

_CANDIDATE_DIRS = [
    # repo-local (npm ffmpeg-static / ffprobe-static)
    ("node_modules/ffmpeg-static/ffmpeg.exe", "node_modules/ffmpeg-static/ffmpeg"),
    ("node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe",
     "node_modules/ffprobe-static/bin/linux/x64/ffprobe"),
]


def _from_imageio(name):
    try:
        import imageio_ffmpeg
    except ImportError:
        return None
    exe = imageio_ffmpeg.get_ffmpeg_exe()
    if name == "ffmpeg":
        return exe
    # imageio only ships ffmpeg; ffprobe duties fall back to ffmpeg -i parsing
    return None


def find_tool(name, repo_root=None):
    """Locate `ffmpeg` or `ffprobe`. Returns a path or None."""
    root = repo_root or os.getcwd()
    idx = 0 if name == "ffmpeg" else 1
    for rel in _CANDIDATE_DIRS[idx]:
        p = os.path.join(root, rel.replace("/", os.sep))
        if os.path.exists(p):
            return p
    got = _from_imageio(name)
    if got:
        return got
    return shutil.which(name)


def ffmpeg(repo_root=None):
    p = find_tool("ffmpeg", repo_root)
    if not p:
        sys.exit("ffmpeg not found: install ffmpeg, or `pip install imageio-ffmpeg`")
    return p


def run(args, **kw):
    kw.setdefault("check", True)
    kw.setdefault("stdout", subprocess.DEVNULL)
    kw.setdefault("stderr", subprocess.DEVNULL)
    return subprocess.run(args, **kw)


def duration(path, repo_root=None):
    """Seconds, via ffprobe when available, else parsed from ffmpeg -i."""
    probe = find_tool("ffprobe", repo_root)
    if probe:
        out = subprocess.run(
            [probe, "-v", "error", "-show_entries", "format=duration",
             "-of", "csv=p=0", path],
            capture_output=True, text=True).stdout.strip()
        if out:
            return float(out)
    out = subprocess.run([ffmpeg(repo_root), "-hide_banner", "-i", path],
                         capture_output=True, text=True).stderr
    for line in out.splitlines():
        if "Duration:" in line:
            h, m, s = line.split("Duration:")[1].split(",")[0].strip().split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    raise RuntimeError(f"could not determine duration of {path}")


def hhmmss(t):
    t = int(t)
    return f"{t // 3600:d}:{t % 3600 // 60:02d}:{t % 60:02d}"


def load_font(size):
    """A monospace face for tile labels; falls back to PIL's bitmap default."""
    from PIL import ImageFont
    for name in ("consola.ttf", "DejaVuSansMono.ttf", "Menlo.ttc", "cour.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()
