# -*- coding: utf-8 -*-
"""Find the rest of the Adobe Media Encoder export spill across the WP tree.

Deleting the .tmp files exposed a bigger pattern in the same folders. A single
AME export leaves behind, beside the real NAME.mp4:

  NAME.mp4._00_          partial-render marker, same size as the mp4
  NAME.<n>.<n>.m4v       demuxed video elementary stream
  NAME.<n>.<n>.aac       demuxed audio elementary stream

All three are intermediates. The .mp4 beside them is the deliverable. This
counts them but deletes nothing: Sam authorised .tmp only.

A candidate is reported ONLY when a real sibling .mp4 over 1 GB exists, so an
orphaned intermediate that might be someone's only copy is never counted as junk.
"""
import os, io, re, json, collections

WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"
AME = re.compile(r'^(?P<stem>.+?)\.\d+\.\d+\.(m4v|aac)$', re.I)
gb = lambda b: b / 1024.0 ** 3
rel = lambda p: os.path.relpath(p, WP)

groups = collections.defaultdict(list)
orphan = []

for root, dirs, files in os.walk(WP):
    if 'adobe premiere pro auto-save' in root.lower():
        continue
    real = {}
    for f in files:
        if f.lower().endswith('.mp4') and not f.lower().endswith('._00_'):
            try:
                s = os.path.getsize(os.path.join(root, f))
            except OSError:
                s = 0
            if s > 1024 ** 3:
                real[os.path.splitext(f)[0].lower()] = s
    for f in files:
        fp = os.path.join(root, f)
        try:
            s = os.path.getsize(fp)
        except OSError:
            continue
        stem = kind = None
        if f.lower().endswith('.mp4._00_'):
            stem, kind = f[:-len('.mp4._00_')], '._00_'
        else:
            m = AME.match(f)
            if m:
                stem, kind = m.group('stem'), '.' + m.group(0).rsplit('.', 1)[1].lower()
        if stem is None:
            continue
        if stem.lower() in real:
            groups[root].append((f, kind, s, stem))
        else:
            orphan.append((fp, kind, s))

tot = sum(s for v in groups.values() for _, _, s, _ in v)
cnt = sum(len(v) for v in groups.values())
print('=== AME export spill WITH a real .mp4 beside it (safe candidates) ===')
print('%d files, %.2f GB across %d folders' % (cnt, gb(tot), len(groups)))
print()
by_kind = collections.Counter()
by_kind_b = collections.Counter()
for v in groups.values():
    for _, k, s, _ in v:
        by_kind[k] += 1; by_kind_b[k] += s
for k, n in by_kind.most_common():
    print('  %-8s %4d files  %8.2f GB' % (k, n, gb(by_kind_b[k])))
print()
print('%10s  %s' % ('SIZE', 'FOLDER / FILE'))
for d, v in sorted(groups.items(), key=lambda kv: -sum(x[2] for x in kv[1])):
    print('  -- %s  (%.2f GB)' % (rel(d), gb(sum(x[2] for x in v))))
    for f, k, s, _ in sorted(v, key=lambda x: -x[2]):
        print('%7.2f GB  %s' % (gb(s), f))

if orphan:
    print()
    print('=== intermediates with NO real .mp4 beside them: DO NOT TOUCH ===')
    print('%d files, %.2f GB' % (len(orphan), gb(sum(s for _, _, s in orphan))))
    for fp, k, s in sorted(orphan, key=lambda x: -x[2])[:20]:
        print('%7.2f GB  %s' % (gb(s), rel(fp)))

json.dump({'safe': {k: v for k, v in groups.items()}, 'orphan': orphan},
          io.open('spillscan.json', 'w', encoding='utf-8'))
