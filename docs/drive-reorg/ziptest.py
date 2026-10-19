# -*- coding: utf-8 -*-
"""Measure what zipping the WP footage would actually buy, before moving 4 TB.

Two numbers decide the whole plan:
  1. the deflate ratio on this footage, sampled from real files
  2. read throughput off the G: Drive File Stream mount

Reads a bounded sample only. Writes nothing.
"""
import os, io, json, zlib, time, random

rows = json.load(io.open('wpsurvey2.json', encoding='utf-8'))
random.seed(7)

# Collect one real media file from each of a spread of episodes.
samples = []
for r in rows:
    for v in r['vods']:
        p = os.path.join(r['path'], v['name'])
        for root, dirs, files in os.walk(p):
            for f in files:
                if os.path.splitext(f)[1].lower() in ('.mp4', '.mkv', '.mov', '.wav', '.mp3'):
                    samples.append(os.path.join(root, f))
                    break
            if samples and samples[-1].startswith(p):
                break
random.shuffle(samples)
samples = samples[:12]

CHUNK = 24 * 1024 * 1024          # 24 MB per file is plenty to characterise a codec
print('%-9s %9s %9s %7s  %s' % ('EXT', 'READ MB', 'DEFL MB', 'RATIO', 'FILE'))
tot_raw = tot_def = 0.0
tot_secs = 0.0
for s in samples:
    try:
        t0 = time.time()
        with io.open(s, 'rb') as fh:
            data = fh.read(CHUNK)
        dt = time.time() - t0
        if not data:
            continue
        d = zlib.compress(data, 6)
        tot_raw += len(data)
        tot_def += len(d)
        tot_secs += dt
        print('%-9s %9.1f %9.1f %6.1f%%  %s  (%.0f MB/s)' % (
            os.path.splitext(s)[1].lower(), len(data) / 1e6, len(d) / 1e6,
            100.0 * len(d) / len(data), os.path.basename(s)[:44],
            (len(data) / 1e6) / dt if dt else 0))
    except Exception as e:
        print('%-9s  ERROR %s  %s' % (os.path.splitext(s)[1].lower(), e, os.path.basename(s)[:40]))

if tot_raw:
    print()
    print('sampled            %.2f GB' % (tot_raw / 1024.0 ** 3))
    print('deflate ratio      %.2f%% of original  (saves %.2f%%)' % (
        100.0 * tot_def / tot_raw, 100.0 * (1 - tot_def / tot_raw)))
    mbs = (tot_raw / 1e6) / tot_secs if tot_secs else 0
    print('read throughput    %.0f MB/s off G:' % mbs)
    TB = 4.11
    if mbs:
        hrs = (TB * 1024 ** 4 / 1e6) / mbs / 3600.0
        print()
        print('at that rate, READING all %.2f TB once        %.1f hours' % (TB, hrs))
        print('read + write the zips back to G: (2x)         %.1f hours' % (hrs * 2))
        print('zip size if ratio holds                       %.2f TB' % (TB * tot_def / tot_raw))
