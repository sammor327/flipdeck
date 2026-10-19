# -*- coding: utf-8 -*-
"""Complete VOD-folder inventory for every Winning Point episode.

The first pass only matched VODS/VODs/VOD and so missed the vMix-era episodes,
where the raw footage sits in "Talent VODS" + "vmix vods" + "Multicorder", and
EP63 where it is just "FOOTAGE". This pass matches every one of those, and
reports the episodes that genuinely hold no raw footage at all.

Read-only.
"""
import os, io, re, json, collections

WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"

# Every spelling of "raw footage folder" seen across the 76 episodes.
VOD_RE = re.compile(r'^(vod|vods|vod files|talent vods?|vmix|vmix vods?|'
                    r'multicorder|footage|imported files)$', re.I)
# Folders that are deliberately NOT raw footage.
NOT_VOD = re.compile(r'^(finals?|project files|thumbnails|resources|drafts|quotes|'
                     r'logs|media cache|adobe premiere pro .*|edit)$', re.I)

SKIP_FILE = {'desktop.ini'}


def walk_size(p):
    n = size = 0
    ext = collections.Counter()
    big = []
    for root, dirs, files in os.walk(p):
        for f in files:
            if f.lower() in SKIP_FILE:
                continue
            fp = os.path.join(root, f)
            try:
                s = os.path.getsize(fp)
            except OSError:
                s = 0
            size += s
            n += 1
            ext[os.path.splitext(f)[1].lower()] += 1
            if s >= 4 * 1024 ** 3:
                big.append((s, os.path.relpath(fp, p)))
    return n, size, ext, big


rows = []
for year in ('2025', '2026'):
    ydir = os.path.join(WP, year)
    for ep in sorted(os.listdir(ydir)):
        p = os.path.join(ydir, ep)
        if not os.path.isdir(p):
            continue
        vods, others = [], []
        for c in sorted(os.listdir(p)):
            cp = os.path.join(p, c)
            if not os.path.isdir(cp):
                continue
            if VOD_RE.match(c):
                n, size, ext, big = walk_size(cp)
                vods.append({'name': c, 'files': n, 'bytes': size,
                             'ext': dict(ext), 'over4gb': len(big)})
            elif NOT_VOD.match(c):
                others.append(c)
            else:
                n, size, ext, big = walk_size(cp)
                others.append('%s[?%.0fGB]' % (c, size / 1024.0 ** 3))
        loose = [f for f in sorted(os.listdir(p))
                 if os.path.isfile(os.path.join(p, f)) and f.lower() not in SKIP_FILE]
        rows.append({'year': year, 'ep': ep, 'path': p, 'vods': vods,
                     'others': others, 'loose': loose})

json.dump(rows, io.open('wpsurvey2.json', 'w', encoding='utf-8'))

gb = lambda b: b / 1024.0 ** 3
tot = sum(v['bytes'] for r in rows for v in r['vods'])
totf = sum(v['files'] for r in rows for v in r['vods'])
nvod = sum(1 for r in rows if r['vods'])
over = sum(v['over4gb'] for r in rows for v in r['vods'])

print('episodes                 %d' % len(rows))
print('with raw footage         %d' % nvod)
print('without any raw footage  %d' % (len(rows) - nvod))
print('total raw footage        %.2f TB in %d files' % (tot / 1024.0 ** 4, totf))
print('files over 4 GB          %d  (zip64 required)' % over)
print()
print('--- episodes WITH raw footage ---')
print('%-28s %10s %6s %9s  %s' % ('EPISODE', 'FOLDERS', 'FILES', 'GB', 'NAMES'))
for r in rows:
    if not r['vods']:
        continue
    print('%-28s %10d %6d %9.2f  %s' % (
        r['ep'][:28], len(r['vods']),
        sum(v['files'] for v in r['vods']),
        gb(sum(v['bytes'] for v in r['vods'])),
        ', '.join('%s (%.0fGB)' % (v['name'], gb(v['bytes'])) for v in r['vods'])))
print()
print('--- episodes with NO raw-footage folder ---')
for r in rows:
    if r['vods']:
        continue
    print('%-28s  children: %s%s' % (
        r['ep'][:28], ', '.join(r['others']) or 'NONE',
        ('  loose files: %d' % len(r['loose'])) if r['loose'] else ''))
