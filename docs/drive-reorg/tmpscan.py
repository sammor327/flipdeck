# -*- coding: utf-8 -*-
"""Inventory every Premiere temp / cache artefact across the whole WP tree.

The earlier count of 14 .tmp files was scoped to VOD folders only. Sam
authorised deleting the Premiere temp files for ALL Winning Point projects, so
this walks the entire series tree, including FINALS, Project Files and the
Premiere preview and cache folders.

Read-only. Separates what was explicitly authorised (.tmp) from the adjacent
regenerable cache that was not named, so the second group can be decided on
its own.
"""
import os, io, json, collections

WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"

# Explicitly authorised: Premiere render / export spill.
TMP_EXT = {'.tmp'}
# Premiere-generated, regenerable, but NOT named in the authorisation.
CACHE_EXT = {'.pek', '.cfa', '.pkf', '.ims'}
CACHE_DIR = ('adobe premiere pro video previews', 'adobe premiere pro audio previews',
             'media cache', 'media cache files', 'adobe premiere pro auto-save')

tmp, cache_f, cache_d = [], [], collections.OrderedDict()

for root, dirs, files in os.walk(WP):
    low = os.path.basename(root).lower()
    in_cache_dir = any(c in root.lower() for c in CACHE_DIR)
    if low in CACHE_DIR:
        tot = n = 0
        for r2, d2, f2 in os.walk(root):
            for f in f2:
                if f.lower() == 'desktop.ini':
                    continue
                try:
                    tot += os.path.getsize(os.path.join(r2, f))
                except OSError:
                    pass
                n += 1
        cache_d[root] = (n, tot)
    for f in files:
        if f.lower() == 'desktop.ini' or f.endswith('.zip'):
            continue
        e = os.path.splitext(f)[1].lower()
        fp = os.path.join(root, f)
        try:
            s = os.path.getsize(fp)
        except OSError:
            s = 0
        if e in TMP_EXT:
            tmp.append((fp, s))
        elif e in CACHE_EXT and not in_cache_dir:
            cache_f.append((fp, s))

json.dump({'tmp': tmp}, io.open('tmpscan.json', 'w', encoding='utf-8'))
gb = lambda b: b / 1024.0 ** 3
rel = lambda p: os.path.relpath(p, WP)

print('=== AUTHORISED FOR DELETION: .tmp across the whole WP tree ===')
print('%d files, %.2f GB' % (len(tmp), gb(sum(s for _, s in tmp))))
print()
print('%10s  %s' % ('SIZE', 'PATH'))
for fp, s in sorted(tmp, key=lambda x: -x[1]):
    print('%7.2f GB  %s' % (gb(s), rel(fp)))

print()
print('=== NOT AUTHORISED, reporting only: Premiere cache FOLDERS ===')
tn = tb = 0
for d, (n, b) in sorted(cache_d.items(), key=lambda kv: -kv[1][1]):
    if n == 0:
        continue
    tn += n; tb += b
    print('%7.2f GB  %5d files  %s' % (gb(b), n, rel(d)))
print('   subtotal %.2f GB in %d files across %d folders' % (
    gb(tb), tn, sum(1 for v in cache_d.values() if v[0])))

if cache_f:
    print()
    print('=== NOT AUTHORISED: loose Premiere cache files outside those folders ===')
    print('   %d files, %.2f GB (these are already inside the new zips)' % (
        len(cache_f), gb(sum(s for _, s in cache_f))))
