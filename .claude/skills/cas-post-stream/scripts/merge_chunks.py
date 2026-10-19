"""Merge parallel whisper.cpp chunk transcripts into one stream-time transcript.

    py -3.14 merge_chunks.py <chunk dir> [--chunk 1300] [--rerun c3b=3990:c3 ...]
                             [--from S] [--to S] [--out file.txt]

<chunk dir> holds c0.json, c1.json, ... from `main.exe ... -oj -of <dir>/cN`,
where chunk N starts at N * --chunk seconds. A re-run of a looped stretch is
named like c3b.json and declared with --rerun c3b=3990:c3: it starts at 3990 s
and replaces c3 from 3990 s on. Segments that are only bracketed noise
("[BLANK_AUDIO]", "(soft music)") are dropped.

Times are whisper's own and drift after a loop (up to 40 s on 10-15): use them
to find moments, then place cuts with scripts/shorts/force-align.py.
"""
import argparse, glob, json, os, re


def load(path):
    return json.load(open(path, encoding='utf-8', errors='replace'))['transcription']


def fmt(t):
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dir')
    ap.add_argument('--chunk', type=float, default=1300)
    ap.add_argument('--rerun', action='append', default=[], help='cNb=START:cN')
    ap.add_argument('--from', dest='start', type=float, default=0)
    ap.add_argument('--to', dest='end', type=float, default=1e9)
    ap.add_argument('--out')
    a = ap.parse_args()

    reruns = {}
    for r in a.rerun:
        name, rest = r.split('=')
        start, replaces = rest.split(':')
        reruns[name] = (float(start), replaces)
    cut_from = {rep: start for name, (start, rep) in reruns.items()}

    rows = []
    for path in glob.glob(os.path.join(a.dir, 'c*.json')):
        name = os.path.splitext(os.path.basename(path))[0]
        if name in reruns:
            off = reruns[name][0]
        elif re.fullmatch(r'c\d+', name):
            off = int(name[1:]) * a.chunk
        else:
            continue
        for s in load(path):
            t = s['offsets']['from'] / 1000 + off
            if name in cut_from and t >= cut_from[name]:
                continue
            text = s['text'].strip()
            if not text or re.fullmatch(r'[\[(].*[\])]', text):
                continue
            rows.append((t, text))
    rows.sort()
    lines = [f'{fmt(t)} {x}' for t, x in rows if a.start <= t < a.end]
    if a.out:
        open(a.out, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
        print(f'{len(lines)} lines -> {a.out}')
    else:
        print('\n'.join(lines))


if __name__ == '__main__':
    main()
