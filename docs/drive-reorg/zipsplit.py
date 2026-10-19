# -*- coding: utf-8 -*-
"""Split the WP raw footage into what is worth zipping and what is not.

Measured on real samples: H.264/H.265 mp4 and mkv deflate to 99.7-100.0% of
original, so zipping them costs days of transfer and saves nothing. The
Premiere/OBS sidecar files (.log .pek .cfa .xml .sesx .tmp .ini) are text or
sparse binary and collapse to a few percent, and they dominate the FILE COUNT,
which is what actually makes a Drive to NAS sync crawl.

Read-only. Reports both buckets per episode.
"""
import os, io, json, collections

rows = json.load(io.open('wpsurvey2.json', encoding='utf-8'))

# Compresses well and is regenerable cache or plain text.
SIDECAR = {'.log', '.pek', '.cfa', '.xml', '.sesx', '.tmp', '.ini', '.txt',
           '.json', '.srt', '.csv', '.prproj', '.aep', '.wav'}
# Already-compressed media. Zipping is a no-op.
MEDIA = {'.mp4', '.mkv', '.mov', '.mp3', '.m4v', '.aac', '.avi', '.m4a',
         '.mxf', '.webm', '.jpg', '.jpeg', '.png'}

per_ep = []
ext_side = collections.Counter()
ext_side_b = collections.Counter()
ext_med = collections.Counter()
ext_med_b = collections.Counter()
ext_unk = collections.Counter()

for r in rows:
    sf = sb = mf = mb = uf = ub = 0
    for v in r['vods']:
        p = os.path.join(r['path'], v['name'])
        for root, dirs, files in os.walk(p):
            for f in files:
                if f.lower() == 'desktop.ini':
                    continue
                e = os.path.splitext(f)[1].lower()
                try:
                    s = os.path.getsize(os.path.join(root, f))
                except OSError:
                    s = 0
                if e in SIDECAR:
                    sf += 1; sb += s; ext_side[e] += 1; ext_side_b[e] += s
                elif e in MEDIA:
                    mf += 1; mb += s; ext_med[e] += 1; ext_med_b[e] += s
                else:
                    uf += 1; ub += s; ext_unk[e] += 1
    if r['vods']:
        per_ep.append({'ep': r['ep'], 'path': r['path'],
                       'vods': [v['name'] for v in r['vods']],
                       'side_files': sf, 'side_bytes': sb,
                       'med_files': mf, 'med_bytes': mb,
                       'unk_files': uf, 'unk_bytes': ub})

json.dump(per_ep, io.open('zipsplit.json', 'w', encoding='utf-8'))

gb = lambda b: b / 1024.0 ** 3
tb = lambda b: b / 1024.0 ** 4
SF = sum(e['side_files'] for e in per_ep); SB = sum(e['side_bytes'] for e in per_ep)
MF = sum(e['med_files'] for e in per_ep);  MB = sum(e['med_bytes'] for e in per_ep)
UF = sum(e['unk_files'] for e in per_ep);  UB = sum(e['unk_bytes'] for e in per_ep)

print('=== WHAT IS ACTUALLY IN THE 60 VOD FOLDERS ===')
print()
print('%-22s %8s %12s %10s' % ('BUCKET', 'FILES', 'SIZE', 'SHARE OF SIZE'))
print('%-22s %8d %10.2f GB %9.2f%%' % ('sidecar / cache', SF, gb(SB), 100.0*SB/(SB+MB+UB)))
print('%-22s %8d %10.2f TB %9.2f%%' % ('media (no gain)', MF, tb(MB), 100.0*MB/(SB+MB+UB)))
print('%-22s %8d %10.2f GB %9.2f%%' % ('other', UF, gb(UB), 100.0*UB/(SB+MB+UB)))
print('%-22s %8d %10.2f TB' % ('TOTAL', SF+MF+UF, tb(SB+MB+UB)))
print()
print('sidecar files are %.1f%% of all files but only %.3f%% of the bytes' % (
    100.0*SF/(SF+MF+UF), 100.0*SB/(SB+MB+UB)))
print()
print('--- sidecar extensions (these zip to a few percent) ---')
for e, n in ext_side.most_common():
    print('  %-9s %6d files  %9.2f GB' % (e, n, gb(ext_side_b[e])))
print()
print('--- media extensions (zipping these is a no-op) ---')
for e, n in ext_med.most_common():
    print('  %-9s %6d files  %9.2f GB' % (e, n, gb(ext_med_b[e])))
if ext_unk:
    print()
    print('--- unclassified ---')
    for e, n in ext_unk.most_common(15):
        print('  %-9s %6d files' % (e or '(none)', n))
print()
print('--- episodes with the most sidecar clutter ---')
print('%-28s %8s %10s %8s' % ('EPISODE', 'SIDECAR', 'SIDECAR GB', 'MEDIA'))
for e in sorted(per_ep, key=lambda x: -x['side_files'])[:18]:
    print('%-28s %8d %9.2f GB %8d' % (e['ep'][:28], e['side_files'],
                                      gb(e['side_bytes']), e['med_files']))
