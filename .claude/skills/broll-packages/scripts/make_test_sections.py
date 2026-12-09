#!/usr/bin/env python3
"""Self-test for render_packages.py without YouTube: stand-in sections with the source time burned into the picture.

Takes a real spec, shortens every clip (default: 4 s handles around at most 5 s of moments), and writes a test spec plus
one stand-in section per moment into <out>/_cache/sections/. Each frame shows "<videoId> src <source time>". One
moment can be made 720p (to test the below-1080p flag) and one can be left out (to test the MISSING slate).

  python make_test_sections.py --spec specs/PLAYER.json --out test
  python render_packages.py --spec test/test_spec.json --out test/out --skip-download --preset ultrafast
  then grab frames at the log's "package MOMENT in TC" times: each must show the log's "source moment in".
"""
import argparse
import json
import subprocess
from pathlib import Path


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--spec', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--handle', type=float, default=4)
    ap.add_argument('--moment', type=float, default=5)
    ap.add_argument('--fps', type=int, default=60)
    ap.add_argument('--low', type=int, default=3, help='moment number to make 720p (0: none)')
    ap.add_argument('--missing', type=int, default=5, help='moment number to leave without a section (0: none)')
    args = ap.parse_args()

    spec = json.loads(Path(args.spec).read_text(encoding='utf-8'))
    out = Path(args.out)
    secdir = out / 'out' / '_cache' / 'sections'
    secdir.mkdir(parents=True, exist_ok=True)
    for m in spec['moments']:
        pre = min(args.handle, m['moment_in'] - m['clip_in'])  # keep shortened handles shortened
        m['moment_out'] = min(m['moment_out'], m['moment_in'] + args.moment)
        m['clip_in'] = m['moment_in'] - pre
        m['clip_out'] = m['moment_out'] + args.handle
        if m.get('items'):  # keep the moments that start inside the shortened clip
            m['items'] = [{**it, 'out': min(it['out'], m['moment_out'])} for it in m['items']
                          if it['in'] < m['moment_out']]
        if m['n'] == args.missing:
            continue
        w, h = (1280, 720) if m['n'] == args.low else (1920, 1080)
        dur = m['clip_out'] - m['clip_in']
        dest = secdir / f'{m["video"]}_{int(m["clip_in"])}_{int(m["clip_out"])}.mkv'
        text = f"{m['video'].lstrip('-_')} src %{{pts\\:hms\\:{m['clip_in']:.3f}}}"
        vf = (f"drawtext=font=monospace:fontsize={h // 14}:fontcolor=white:box=1:boxcolor=black:"
              f"x=40:y=40:text='{text}'")
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error',
                        '-f', 'lavfi', '-i', f'testsrc2=size={w}x{h}:rate={args.fps}:duration={dur}',
                        '-f', 'lavfi', '-i', f'sine=frequency=440:sample_rate=48000:duration={dur}',
                        '-vf', vf, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-b:a', '192k', '-ac', '2', str(dest)], check=True)
        print(dest.name)
    (out / 'test_spec.json').write_text(json.dumps(spec, indent=1, ensure_ascii=False), encoding='utf-8')
    print(f'wrote {out / "test_spec.json"}')


if __name__ == '__main__':
    main()
