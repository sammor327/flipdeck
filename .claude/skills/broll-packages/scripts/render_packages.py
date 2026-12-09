#!/usr/bin/env python3
"""Render b-roll packages from build_spec.py specs: 1080p footage, a slate before every moment, handles on both sides.

For each moment in a spec: download only that stretch of the YouTube video (yt-dlp --download-sections, best
1080p format, frame-accurate cut), check it is really 1080p, encode it to the package format, make a slate,
then join head slate + (slate, clip) x N + end slate into one file per player with chapters, plus a log CSV
and a flags sheet.

Usage (Windows PC with a signed-in browser, Git Bash or PowerShell):
  python render_packages.py --spec specs/PLAYER-A.json --spec specs/PLAYER-B.json --out "D:/BRoll Packages" \
      --cookies-from-browser firefox --js-runtimes node
Useful flags:
  --dry-run              print the plan (downloads, sizes) and stop
  --codec prores         ProRes 422 HQ .mov instead of H.264 .mp4
  --source-dir DIR       cut from full VODs already on disk (DIR/<videoId>.mp4|mkv|webm) instead of downloading
  --fast-cuts            stream-copy sections (faster, cuts snap to the keyframe before the in-point)
  --min-height 1080      sources below this are flagged (and scaled up so the package stays 1920x1080)
Everything is resumable: downloaded sections and encoded clips in the cache are reused on the next run.
Needs: python 3.9+, ffmpeg/ffprobe on PATH, yt-dlp ("pip install -U yt-dlp[default]"), Pillow ("pip install pillow").
"""
import argparse
import csv
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

W, H = 1920, 1080
CAT_COLOR = {'trophy': (245, 183, 0), 'soundbite': (25, 195, 230), 'interview': (61, 220, 132),
             'feature': (232, 79, 209)}
STD_FPS = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60]
FONT_CANDIDATES = {
    'bold': ['C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf',
             '/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
             '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'],
    'regular': ['C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf',
                '/usr/share/fonts/opentype/inter/Inter-Regular.otf', '/System/Library/Fonts/Supplemental/Arial.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'],
    'mono': ['C:/Windows/Fonts/consola.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
             '/System/Library/Fonts/Menlo.ttc'],
}


class StopDownloads(Exception):
    """YouTube asked for a bot check, or yt-dlp could not open the browser's cookies: every later download would
    fail the same way, so stop and let the person sort it out."""


def run(cmd, check=True):
    p = subprocess.run(cmd, capture_output=True, encoding='utf-8', errors='replace')
    if check and p.returncode != 0:
        raise RuntimeError(f'command failed ({p.returncode}): {" ".join(map(str, cmd))[:400]}\n{p.stderr[-2000:]}')
    return p


def hms(sec, frac=False):
    neg = sec < 0
    sec = abs(sec)
    s = int(sec)
    out = f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}'
    if frac:
        out += f'.{int(round((sec - s) * 1000)):03d}'
    return ('-' if neg else '') + out


def tc(sec, fps):
    fr = int(round(sec * fps))
    nominal = int(round(fps))
    f = fr % nominal
    s = fr // nominal
    return f'{s // 3600:02d}:{s % 3600 // 60:02d}:{s % 60:02d}:{f:02d}'


def safe(s, n=60):
    s = re.sub(r'[<>:"/\\|?*\x00-\x1f]', '', s)
    s = re.sub(r'\s+', ' ', s).strip().rstrip('. ')
    return s[:n].rstrip('. ')


def probe(path):
    p = run(['ffprobe', '-v', 'error', '-show_entries',
             'stream=codec_type,width,height,avg_frame_rate,r_frame_rate,start_time:format=duration,start_time',
             '-of', 'json', str(path)])
    j = json.loads(p.stdout)
    v = next((s for s in j.get('streams', []) if s.get('codec_type') == 'video'), {})
    a = any(s.get('codec_type') == 'audio' for s in j.get('streams', []))
    starts = [float(s['start_time']) for s in j.get('streams', []) if s.get('start_time') not in (None, 'N/A')]

    def rate(r):
        try:
            n, d = r.split('/')
            return float(n) / float(d) if float(d) else 0.0
        except Exception:
            return 0.0
    fps = rate(v.get('avg_frame_rate', '0/1')) or rate(v.get('r_frame_rate', '0/1'))
    # where the picture starts once ffmpeg has shifted the file to begin at 0 (audio can start a little earlier)
    v0 = float(v['start_time']) - min(starts) if v.get('start_time') not in (None, 'N/A') and starts else 0.0
    return {'width': v.get('width'), 'height': v.get('height'), 'fps': fps, 'audio': a, 'v0': max(v0, 0.0),
            'duration': float(j.get('format', {}).get('duration') or 0)}


def snap_fps(f):
    return min(STD_FPS, key=lambda s: abs(s - f)) if f else 30


def fps_arg(f):
    return {23.976: '24000/1001', 29.97: '30000/1001', 59.94: '60000/1001'}.get(f, str(int(f)))


# ---------------------------------------------------------------- slates

def load_fonts():
    from PIL import ImageFont
    fonts = {}
    for k, cands in FONT_CANDIDATES.items():
        path = next((c for c in cands if Path(c).exists()), None)
        fonts[k] = (lambda size, path=path: ImageFont.truetype(path, size)) if path else \
            (lambda size: ImageFont.load_default(size))
    return fonts


def wrap(draw, text, font, width, max_lines):
    words, lines, cur = text.split(), [], ''
    for w_ in words:
        t = (cur + ' ' + w_).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w_
        if len(lines) == max_lines:
            break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    used = ' '.join(lines)
    if len(used) < len(' '.join(words)) and lines:
        last = lines[-1]
        while last and draw.textlength(last + ' ...', font=font) > width:
            last = last[:-1]
        lines[-1] = last.rstrip() + ' ...'
    return lines


def slate_moment(path, F, pkg, m, total, warn):
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (W, H), (14, 17, 22))
    d = ImageDraw.Draw(img)
    col = CAT_COLOR.get(m['category'], (200, 200, 200))
    items = m.get('items') or []
    d.rectangle([0, 0, 24, H], fill=col)
    d.text((90, 64), pkg['title'].upper(), font=F['bold'](40), fill=(235, 238, 242))
    d.text((90, 116), 'B-ROLL PACKAGE', font=F['regular'](28), fill=(140, 148, 160))
    num = f'{m["n"]:02d} / {total:02d}'
    nf = F['bold'](96)
    d.text((W - 90 - d.textlength(num, font=nf), 52), num, font=nf, fill=(235, 238, 242))
    d.text((90, 210), m['category_label'], font=F['bold'](84), fill=col)
    y = 330
    for ln in wrap(d, m['description'], F['regular'](46), W - 180, 2 if len(items) > 1 else 4):
        d.text((90, y), ln, font=F['regular'](46), fill=(235, 238, 242))
        y += 60
    if len(items) > 1:  # every moment in the clip, with where it starts after the slate
        y += 14
        f_it, f_cat = F['regular'](32), F['bold'](26)
        for it in items[:4]:
            off = f'+{hms(it["in"] - m["clip_in"])[2:]}'
            d.text((90, y + 2), off, font=F['mono'](30), fill=(220, 224, 230))
            d.text((230, y + 4), it['category_label'], font=f_cat, fill=CAT_COLOR.get(it['category'], col))
            tx = wrap(d, it['description'], f_it, W - 640, 1)[0]
            d.text((560, y), tx, font=f_it, fill=(200, 205, 212))
            y += 44
        if len(items) > 4:
            d.text((90, y), f'and {len(items) - 4} more: see the log', font=f_it, fill=(140, 148, 160))
            y += 44
    y = max(y + 24, 600 if len(items) <= 1 else y + 24)
    mono, lab = F['mono'](32), F['bold'](26)
    span = f'{hms(m["moment_in"])} - {hms(m["moment_out"])} on the source video  ({hms(m["moment_out"] - m["moment_in"])})'
    trimmed = [it for it in items if it.get('trimmed')]
    if len(items) == 1 and trimmed:
        span = (f'{hms(m["moment_in"])} - {hms(m["moment_out"])}  ({hms(m["moment_out"] - m["moment_in"])[2:]} of '
                f'{hms(trimmed[0]["full_out"] - trimmed[0]["full_in"])[2:]} on file, rest in the log)')
    elif trimmed:
        span += f'  {len(trimmed)} trimmed'
    rows = [
        ('SOURCE', m['url']),
        ('MOMENT', span),
        ('HANDLES', f'{int(m["moment_in"] - m["clip_in"])} s before, {int(m["clip_out"] - m["moment_out"])} s after'
                    f'  (clip {hms(m["clip_in"])} - {hms(m["clip_out"])})'),
        ('OWNER / CHECK', f'{m["owner"] or "?"}  /  {m["check"] or "?"}  /  {m["source"]}'),
        ('PICTURE', m.get('res_text', 'not checked')),
    ]
    for k, v in rows:
        d.text((90, y + 6), k, font=lab, fill=(140, 148, 160))
        d.text((420, y), v[:78], font=mono, fill=(220, 224, 230))
        y += 46
    if warn:
        wy = H - 34 - 46 * min(len(warn), 3)
        d.rectangle([0, wy - 18, W, H], fill=(120, 20, 20) if any('BLUR' in w or 'DO NOT' in w for w in warn)
                    else (120, 80, 0))
        for w_ in warn[:3]:
            d.text((90, wy), w_[:110], font=F['bold'](32), fill=(255, 255, 255))
            wy += 46
    else:
        d.text((90, H - 80), f'Moment starts {int(m["moment_in"] - m["clip_in"])} s into the clip that follows.',
               font=F['regular'](30), fill=(140, 148, 160))
    img.save(path)


def slate_head(path, F, pkg, spec, counts, runtime, n_flags):
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (W, H), (14, 17, 22))
    d = ImageDraw.Draw(img)
    p = spec['player']
    d.text((90, 90), p['tag'].upper(), font=F['bold'](120), fill=(235, 238, 242))
    d.text((90, 240), f'B-ROLL PACKAGE  ·  {p["name"]}  ·  rank {p["rank"]} of 100', font=F['regular'](44),
           fill=(140, 148, 160))
    y = 380
    for k in ('trophy', 'soundbite', 'interview', 'feature'):
        lab = {'trophy': 'Trophy & champion moments', 'soundbite': 'Soundbites', 'interview': 'Interviews',
               'feature': 'Personality & features'}[k]
        d.rectangle([90, y + 8, 114, y + 40], fill=CAT_COLOR[k])
        d.text((140, y), f'{counts.get(k, 0):>2}  {lab}', font=F['bold'](46), fill=(235, 238, 242))
        y += 72
    s = spec['settings']
    budget = f' (budget {s["budget"]:g} min)' if s.get('budget') else ''
    info = [f'Runtime {hms(runtime)}, 1920x1080, {pkg["fps_label"]} fps, {pkg["codec_label"]}.',
            f'{sum(counts.values())} moments in {pkg["n_clips"]} clips{budget}. Moments that share footage share a '
            f'clip; its slate lists them.',
            f'Handles: {int(s["pre"])} s before and {int(s["post"])} s after every clip. A slate precedes every clip.',
            "Turn'em Sideways footage excluded. DO NOT AIR footage excluded.",
            f'{n_flags} flags: read the Flags sheet before cutting. Log CSV has package timecodes for every moment.',
            f'Source: {s.get("source_title", "player dossier")}{" + Rift Registry footage index" if s["registry"] else ""}.'
            f' Rendered {dt.date.today().isoformat()}.']
    y += 40
    for ln in info:
        d.text((90, y), ln, font=F['regular'](34), fill=(200, 205, 212))
        y += 50
    img.save(path)


def slate_end(path, F, pkg):
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (W, H), (14, 17, 22))
    d = ImageDraw.Draw(img)
    t = f'END OF PACKAGE  ·  {pkg["title"].upper()}'
    f = F['bold'](64)
    d.text(((W - d.textlength(t, font=f)) / 2, H / 2 - 40), t, font=f, fill=(235, 238, 242))
    img.save(path)


# ---------------------------------------------------------------- encode helpers

def venc(args):
    if args.codec == 'prores':
        return ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le', '-vendor', 'apl0']
    return ['-c:v', 'libx264', '-preset', args.preset, '-crf', str(args.crf), '-profile:v', 'high',
            '-pix_fmt', 'yuv420p', '-tune', 'film']


def fps_exact(f):
    return {23.976: 24000 / 1001, 29.97: 30000 / 1001, 59.94: 60000 / 1001}.get(f, float(f))


def vf(fps):
    return (f'scale={W}:{H}:force_original_aspect_ratio=decrease:flags=lanczos,'
            f'pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps={fps_arg(fps)}')


# Parts are encoded to .mov with PCM audio and their audio is cut to the exact length of their video. AAC parts
# would each carry ~21 ms of encoder priming and end on a 1024-sample boundary, and the concat demuxer would add
# that to every join: the picture slides later at each join and the log's timecodes stop matching. Audio is
# encoded to AAC once, for the whole package.
PCM = ['-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2']


def vlen(path, fps):
    p = run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
             'stream=nb_read_packets', '-of', 'csv=p=0', str(path)])
    return int(p.stdout.strip().split(',')[0]) / fps_exact(fps)


def conform(path, fps):
    """Make the part's audio exactly as long as its video (frames / fps) and return that length in seconds."""
    p = run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
             'stream=nb_read_packets,start_time', '-of', 'json', str(path)])
    st = json.loads(p.stdout)['streams'][0]
    if abs(float(st.get('start_time') or 0)) > 0.002:
        raise RuntimeError(f'{path.name}: video starts at {st["start_time"]} s, not 0')
    vdur = int(st['nb_read_packets']) / fps_exact(fps)
    tmp = path.with_name(path.stem + '.conform' + path.suffix)
    run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(path), '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy',
         '-af', f'aresample=async=1:first_pts=0,apad,atrim=end_sample={round(vdur * 48000)}', *PCM, str(tmp)])
    tmp.replace(path)
    return vdur


def encode_still(png, out, seconds, fps, args):
    n = int(round(seconds * fps_exact(fps)))
    run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-loop', '1', '-framerate', fps_arg(fps), '-i', str(png),
         '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a',
         '-vf', vf(fps), '-frames:v', str(n), *venc(args), '-g', str(int(round(fps)) * 2),
         '-af', f'atrim=end_sample={round(n / fps_exact(fps) * 48000)}', *PCM, str(out)])
    return conform(out, fps)


def encode_clip(src, out, fps, args, has_audio, v0=0.0, ss=None, to=None):
    """Picture and sound both start at 0 and keep their sync: both are moved back by v0, where the picture
    starts once ffmpeg has shifted the file to begin at 0; sound from before the first picture is dropped."""
    cmd = ['ffmpeg', '-nostdin', '-y', '-v', 'error']
    if ss is not None:
        cmd += ['-ss', f'{ss:.3f}', '-to', f'{to:.3f}']
    cmd += ['-i', str(src)]
    if not has_audio:
        cmd += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest']
    cmd += ['-map', '0:v:0', '-map', '0:a:0' if has_audio else '1:a:0', '-vf', vf(fps) + ',setpts=PTS-STARTPTS',
            *venc(args), '-g', str(int(round(fps)) * 2), '-af', f'asetpts=PTS-{v0:.6f}/TB,aresample=async=1:first_pts=0', *PCM]
    run(cmd + [str(out)])
    return conform(out, fps)


def deliver_clip(part, dest, args):
    """The standalone clip editors pull from clips/: same picture, AAC (H.264 .mp4) or PCM (ProRes .mov) audio."""
    if args.codec == 'prores':
        shutil.copyfile(part, dest)
    else:
        run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(part), '-map', '0', '-c:v', 'copy',
             '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', str(dest)])


# ---------------------------------------------------------------- download

def download_section(m, dest, args):
    """yt-dlp: only the [clip_in, clip_out] stretch, best 1080p, frame-accurate unless --fast-cuts."""
    url = f'https://www.youtube.com/watch?v={m["video"]}'
    accurate = not args.fast_cuts or any('shortened' in n for n in m['notes'])
    cmd = [sys.executable, '-m', 'yt_dlp', '--no-playlist', '--no-progress', '-f', args.format,
           '--merge-output-format', 'mkv', '--download-sections', f'*{m["clip_in"]:.0f}-{m["clip_out"]:.0f}',
           '--sleep-interval', '5', '--max-sleep-interval', '15', '-o', str(dest.with_suffix('')) + '.%(ext)s']
    if accurate:
        cmd += ['--force-keyframes-at-cuts', '--downloader-args',
                'ffmpeg_o:-c:v libx264 -preset veryfast -crf 10 -pix_fmt yuv420p -c:a aac -b:a 320k']
    if args.cookies_from_browser:
        cmd += ['--cookies-from-browser', args.cookies_from_browser]
    if args.js_runtimes:
        cmd += ['--js-runtimes', args.js_runtimes]
    cmd.append(url)
    p = run(cmd, check=False)
    blob = (p.stdout or '') + (p.stderr or '')
    if 'confirm you' in blob and 'not a bot' in blob:
        raise StopDownloads('YouTube bot check ("Sign in to confirm you\'re not a bot"). Wait, open YouTube in the '
                            'browser to refresh the signed-in session, then rerun the same command.')
    low = blob.lower()
    if 'database is locked' in low or 'could not copy' in low or 'failed to decrypt' in low:
        raise StopDownloads('yt-dlp could not read the browser cookies (database locked). Close the browser '
                            'completely, then rerun the same command.')
    got = sorted(dest.parent.glob(dest.stem + '.*'))
    got = [g for g in got if g.suffix in ('.mkv', '.mp4', '.webm') and not g.name.endswith('.part')]
    if p.returncode != 0 or not got:
        raise RuntimeError(blob[-1500:])
    if got[0] != dest:
        got[0].replace(dest)
    return dest


def local_source(args, vid):
    if not args.source_dir:
        return None
    for ext in ('.mp4', '.mkv', '.webm', '.mov'):
        p = Path(args.source_dir) / f'{vid}{ext}'
        if p.exists():
            return p
    return None


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--spec', action='append', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--cache', help='default: <out>/_cache')
    ap.add_argument('--cookies-from-browser', help='e.g. firefox (ask before using the signed-in browser)')
    ap.add_argument('--js-runtimes', help='e.g. node (yt-dlp needs a JS runtime for YouTube)')
    ap.add_argument('--format', default='bv*[height=1080]+ba/bv*[height>1080]+ba/bv*+ba/b',
                    help='yt-dlp format: 1080p first, then higher, then best available (flagged if < --min-height)')
    ap.add_argument('--min-height', type=int, default=1080)
    ap.add_argument('--codec', choices=['h264', 'prores'], default='h264')
    ap.add_argument('--crf', type=int, default=14)
    ap.add_argument('--preset', default='medium')
    ap.add_argument('--fps', default='auto', help='auto (highest source fps, snapped to a standard rate) or a number')
    ap.add_argument('--slate-seconds', type=float, default=5)
    ap.add_argument('--head-seconds', type=float, default=8)
    ap.add_argument('--source-dir', help='cut from full local VODs named <videoId>.<ext> instead of downloading')
    ap.add_argument('--fast-cuts', action='store_true', help='stream-copy sections (cut snaps to a keyframe)')
    ap.add_argument('--skip-download', action='store_true', help='render only what is already in the cache')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--gap', type=float, default=8, help='seconds to wait between YouTube downloads')
    args = ap.parse_args()

    out_root = Path(args.out)
    cache = Path(args.cache) if args.cache else out_root / '_cache'
    specs = [json.loads(Path(s).read_text(encoding='utf-8')) for s in args.spec]

    # ---- plan
    plan = []
    for spec in specs:
        for m in spec['moments']:
            key = f'{m["video"]}_{int(m["clip_in"])}_{int(m["clip_out"])}'
            plan.append((spec, m, cache / 'sections' / f'{key}.mkv'))
    todo = [(s, m, p) for s, m, p in plan if not p.exists() and not local_source(args, m['video'])]
    secs = sum(m['clip_out'] - m['clip_in'] for _, m, _ in todo)
    all_secs = sum(m['clip_out'] - m['clip_in'] for _, m, _ in plan)
    # rough disk use per hour of 1080p60 broadcast footage: frame-accurate sections are re-encoded at CRF 10
    # (~20 GB/h, ~5 GB/h with --fast-cuts); H.264 CRF 14 parts, package and clips ~10 GB/h each; ProRes HQ ~100 GB/h
    sec_gb = secs / 3600 * (5 if args.fast_cuts else 20)
    out_gb = all_secs / 3600 * (300 if args.codec == 'prores' else 30)
    n_items = sum(len(m.get('items') or [m]) for _, m, _ in plan)
    print(f'{n_items} moments in {len(plan)} clips, {len(specs)} packages ({hms(all_secs)} of footage with handles); '
          f'{len(todo)} sections to download ({hms(secs)}). Disk: about {sec_gb:.0f} GB of downloads in the cache '
          f'(delete _cache when the packages are done) and {out_gb:.0f} GB for packages, clips and work files.')
    if args.dry_run:
        for s, m, p in todo:
            print(f'  {s["player"]["tag"]:18s} #{m["n"]:02d} {m["video"]} {hms(m["clip_in"])}-{hms(m["clip_out"])}')
        return 0
    try:
        F = load_fonts()
    except ImportError:
        raise SystemExit('Pillow is missing: pip install pillow')
    for tool in ('ffmpeg', 'ffprobe'):
        if not shutil.which(tool):
            raise SystemExit(f'{tool} not found on PATH')

    # ---- download (sequential, polite; stop at the first bot check or cookie error)
    (cache / 'sections').mkdir(parents=True, exist_ok=True)
    failures = {}
    bot = None
    for i, (spec, m, path) in enumerate(todo):
        if args.skip_download:
            break
        tag = spec['player']['tag']
        print(f'[{i + 1}/{len(todo)}] {tag} #{m["n"]:02d} {m["video"]} {hms(m["clip_in"])}-{hms(m["clip_out"])}',
              flush=True)
        try:
            download_section(m, path, args)
        except StopDownloads as e:
            bot = str(e)
            print(f'Stopping downloads: {bot} Finished sections are kept.', flush=True)
            break
        except Exception as e:  # keep going; the moment gets a MISSING slate and a flag
            failures[path] = str(e)[-600:]
            print(f'   failed: {str(e)[-300:]}', flush=True)
        if i + 1 < len(todo):
            time.sleep(args.gap)

    # ---- per package
    for spec in specs:
        p = spec['player']
        title = p['tag']
        pdir = out_root / safe(f'{title} - B-Roll Package')
        (pdir / 'clips').mkdir(parents=True, exist_ok=True)
        (pdir / 'slates').mkdir(parents=True, exist_ok=True)
        work = cache / 'encoded' / safe(title)
        work.mkdir(parents=True, exist_ok=True)
        moments = spec['moments']
        flags = list(spec['flags'])

        # sources + picture check
        srcs = {}
        for m in moments:
            key = f'{m["video"]}_{int(m["clip_in"])}_{int(m["clip_out"])}'
            sec = cache / 'sections' / f'{key}.mkv'
            loc = local_source(args, m['video'])
            if sec.exists():
                srcs[m['n']] = (sec, None, None)
            elif loc:
                srcs[m['n']] = (loc, m['clip_in'], m['clip_out'])
            else:
                srcs[m['n']] = None
                m['res_text'] = 'MISSING: not downloaded'
                why = failures.get(sec, 'downloads stopped: ' + bot if bot else 'not downloaded yet')
                flags.append(f'MISSING #{m["n"]:02d}: {m["description"][:90]} ({m["url"]}): {why[-200:]}')
                continue
            info = probe(srcs[m['n']][0])
            m['probe'] = info
            m['res_text'] = f'{info["width"]}x{info["height"]} at {info["fps"]:.2f} fps' + \
                ('' if info['audio'] else ', NO AUDIO')
            if (info['height'] or 0) < args.min_height:
                m['res_text'] += f'  BELOW {args.min_height}p, scaled up'
                flags.append(f'NOT 1080p #{m["n"]:02d}: best available was {info["width"]}x{info["height"]} '
                             f'for {m["url"]} ({m["description"][:80]})')
            want = m['clip_out'] - m['clip_in']
            if srcs[m['n']][1] is None and info['duration'] and info['duration'] < want - 3:
                flags.append(f'SHORT #{m["n"]:02d}: got {info["duration"]:.0f} s of {want:.0f} s ({m["url"]})')
        fps_list = [m['probe']['fps'] for m in moments if m.get('probe')]
        if args.fps == 'auto':
            fps = snap_fps(max(fps_list)) if fps_list else 30
            fps = min(fps, 60)
        else:
            fps = snap_fps(float(args.fps))
        ext = '.mov' if args.codec == 'prores' else '.mp4'
        pkg = {'title': title, 'fps_label': f'{fps:g}', 'codec_label':
               'ProRes 422 HQ' if args.codec == 'prores' else f'H.264 High CRF {args.crf}'}

        # slates + clips
        parts, chapters, log_rows = [], [], []
        counts = Counter(it['category'] for m in moments if srcs.get(m['n']) for it in (m.get('items') or [m]))
        pkg['n_clips'] = sum(1 for m in moments if srcs.get(m['n']))
        t = 0.0
        runtime_est = args.head_seconds + sum(args.slate_seconds + (m['clip_out'] - m['clip_in'])
                                              for m in moments if srcs.get(m['n'])) + 3
        all_flags = flags + [f'EXCLUDED: {x["reason"]}: {x["description"][:100]}' for x in spec['excluded']
                             if not x['reason'].startswith('left out for length')]
        head_png = pdir / 'slates' / '00_head.png'
        slate_head(head_png, F, pkg, spec, counts, runtime_est, len(all_flags))
        head = work / '00_head.mov'
        t += encode_still(head_png, head, args.head_seconds, fps, args)
        parts.append(head)
        chapters.append((0.0, f'{title} - B-roll package'))
        total = len(moments)
        for m in moments:
            warn = []
            who = spec['settings'].get('restricted') or 'the restricted person'
            if m['air'] == 'BLUR':
                warn.append(f'BLUR {who.upper()} wherever {who} appears in frame')
            if m['air'] == 'CAUTION':
                warn.append(f'CAUTION: {who} is mentioned in the audio; do not use that passage')
            if m['owner'] in ('Player', '3P'):
                warn.append(f'{m["owner"]} footage: get permission before air')
            if any(n.startswith('UNVERIFIED') for n in m['notes']):
                warn.append('UNVERIFIED range: check the picture')
            if 'BELOW' in m.get('res_text', ''):
                warn.append(f'SOURCE BELOW {args.min_height}p: {m["res_text"].split("  ")[0]}')
            if srcs.get(m['n']) is None:
                warn.insert(0, 'FOOTAGE MISSING: download failed, see Flags sheet')
            png = pdir / 'slates' / f'{m["n"]:02d}.png'
            slate_moment(png, F, pkg, m, total, warn)
            sl = work / f'{m["n"]:02d}_slate.mov'
            slate_len = encode_still(png, sl, args.slate_seconds, fps, args)
            parts.append(sl)
            chapters.append((t, f'{m["n"]:02d} {m["category_label"]}: {m["description"][:70]}'))
            slate_tc = t
            t += slate_len
            row = {'n': m['n'], 'category': m['category_label'], 'description': m['description'],
                   'slate_tc': tc(slate_tc, fps)}
            if srcs.get(m['n']):
                src, ss, to = srcs[m['n']]
                clip = pdir / 'clips' / safe(f'{m["n"]:02d} - {m["category_label"]} - {m["video"]} '
                                             f'{hms(m["moment_in"]).replace(":", "-")} - {m["description"]}', 110)
                clip = clip.with_name(clip.name + ext)
                part = work / f'{m["n"]:02d}_{m["video"]}_{int(m["clip_in"])}_{int(m["clip_out"])}_{fps:g}fps.mov'
                if part.exists():
                    clen = vlen(part, fps)
                else:
                    clen = encode_clip(src, part, fps, args, m['probe']['audio'],
                                       m['probe']['v0'] if ss is None else 0.0, ss, to)
                if not clip.exists() or clip.stat().st_mtime < part.stat().st_mtime:
                    deliver_clip(part, clip, args)
                parts.append(part)
                row.update({'clip_t': t, 'clip_tc': tc(t, fps), 'clip_end_tc': tc(t + clen, fps),
                            'clip_file': clip.name})
                t += clen
            log_rows.append((m, row))
        end_png = pdir / 'slates' / '99_end.png'
        slate_end(end_png, F, pkg)
        end = work / '99_end.mov'
        encode_still(end_png, end, 3, fps, args)
        parts.append(end)

        # join: every part has the same codec, size, fps and PCM audio cut to its picture, so the picture is
        # stream-copied and the timecodes in the log hold to the frame; the audio is encoded once here
        lst = work / 'concat.txt'
        lst.write_text(''.join("file '" + str(Path(x).resolve()).replace('\\', '/').replace("'", "'\\''") + "'\n"
                               for x in parts), encoding='utf-8')
        meta = work / 'chapters.txt'
        lines = [';FFMETADATA1', f'title={title} - B-Roll Package']
        bounds = [c[0] for c in chapters] + [t + 3]
        for (cs, ctitle), ce in zip(chapters, bounds[1:]):
            lines += ['[CHAPTER]', 'TIMEBASE=1/1000', f'START={int(cs * 1000)}', f'END={int(ce * 1000)}',
                      'title=' + re.sub(r'([=;#\\])', r'\\\1', ctitle)]
        meta.write_text('\n'.join(lines) + '\n', encoding='utf-8')
        final = pdir / safe(f'{title} - B-Roll Package (1080p)', 100)
        final = final.with_name(final.name + ext)
        run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-i', str(meta),
             '-map', '0:v', '-map', '0:a', '-map_metadata', '1', '-map_chapters', '1', '-c:v', 'copy',
             *(['-c:a', 'copy'] if args.codec == 'prores' else
               ['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart']), str(final)])
        fin = probe(final)

        # log + flags
        with open(pdir / (safe(f'{title} - Package Log') + '.csv'), 'w', newline='', encoding='utf-8-sig') as f:
            w = csv.writer(f)
            w.writerow(['clip', 'category', 'description', 'package slate TC', 'package clip in TC',
                        'package MOMENT in TC', 'package moment out TC', 'package clip out TC', 'clip file',
                        'source url', 'source moment in', 'source moment out', 'full range on file', 'trimmed',
                        'source clip in', 'source clip out', 'picture', 'owner', 'check', 'air', 'from', 'notes'])
            for m, r in log_rows:
                for it in m.get('items') or [{**m, 'in': m['moment_in'], 'out': m['moment_out'],
                                              'full_in': m['moment_in'], 'full_out': m['moment_out'],
                                              'trimmed': False}]:
                    t0 = r.get('clip_t')
                    w.writerow([m['n'], it['category_label'], it['description'], r['slate_tc'],
                                r.get('clip_tc', 'MISSING'),
                                tc(t0 + it['in'] - m['clip_in'], fps) if t0 is not None else '',
                                tc(t0 + it['out'] - m['clip_in'], fps) if t0 is not None else '',
                                r.get('clip_end_tc', ''), r.get('clip_file', ''),
                                f'https://youtu.be/{m["video"]}?t={int(it["in"])}', hms(it['in']), hms(it['out']),
                                f'{hms(it["full_in"])}-{hms(it["full_out"])}', 'yes' if it['trimmed'] else '',
                                hms(m['clip_in']), hms(m['clip_out']), m.get('res_text', ''), it['owner'],
                                it['check'], it['air'], it['source'], ' | '.join(it['notes'])])
        below = [x for x in flags if x.startswith('NOT 1080p')]
        md = [f'# {title}: b-roll package flags', '',
              f'Package: `{final.name}`, {hms(fin["duration"])}, {fin["width"]}x{fin["height"]}, {fps:g} fps, '
              f'{pkg["codec_label"]}. {sum(len(m.get("items") or [m]) for m in moments)} moments in {len(moments)} '
              f'clips, each clip after a {args.slate_seconds:g} s slate; the log has a package timecode for every '
              f'moment.', '',
              f'1080p check: {"all sources were 1080p or better" if not below and fps_list else str(len(below)) + " below 1080p (listed below)" if fps_list else "nothing downloaded"}.',
              '', '## Flags', ''] + [f'- {x}' for x in flags] + ['', '## Left out of the package', ''] + \
             [f'- {x["reason"].split("; on file at")[0]}: {x["description"]}' +
              (f' (https://youtu.be/{x["video"]}?t={int(x.get("moment_in") or x.get("link_t") or 0)})'
               if x.get('video') else '') for x in spec['excluded']] + \
             ['', '## Check codes', '', '- T: checked against a transcript or captions. V: checked by eye. '
              'L: from a title only, verify before use.',
              '- R / R? / R??: from the Rift Registry footage index (high / medium / low confidence), '
              'not a dossier pick.']
        if bot:
            md += ['', '## Downloads stopped', '', bot + ' Rerun the same command later; '
                   'finished sections are cached.']
        (pdir / (safe(f'{title} - Flags') + '.md')).write_text('\n'.join(md) + '\n', encoding='utf-8')
        print(f'{title}: {final} ({hms(fin["duration"])}, {fin["width"]}x{fin["height"]}), {len(flags)} flags')
    return 2 if bot else 0


if __name__ == '__main__':
    sys.exit(main())
