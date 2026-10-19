# -*- coding: utf-8 -*-
"""Delete the Adobe Media Encoder intermediates across the WP tree.

Sam authorised this on 2026-10-15 ("Delete the 186 gigs of Media Encoder
intermediates").

Removes only the three AME artefact shapes:
  NAME.mp4._00_        partial-render marker
  NAME.<n>.<n>.m4v     demuxed video elementary stream
  NAME.<n>.<n>.aac     demuxed audio elementary stream

Safety gates, because 186 GB is irreversible:
  1. the sibling NAME.mp4 must exist in the same folder and exceed 1 GB
  2. that .mp4 must look like a COMPLETE mp4, not a truncated export: a valid
     ftyp box at the head and a locatable moov atom. The entire justification
     for deleting an intermediate is that the mp4 is the deliverable, so if the
     mp4 is broken the intermediate is the only copy and must be kept.
  3. re-stat immediately before removal, skip anything that changed since the
     scan, which would mean an export is live
  4. orphan intermediates with no sibling mp4 are never considered

Run with --go. Without it, prints the plan.
"""
import os, io, sys, re, json, time, struct

GO = '--go' in sys.argv
WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"
AME = re.compile(r'^(?P<stem>.+?)\.\d+\.\d+\.(?P<ext>m4v|aac)$', re.I)
gb = lambda b: b / 1024.0 ** 3
rel = lambda p: os.path.relpath(p, WP)
TAIL = 4 * 1024 * 1024


def mp4_complete(path):
    """True when the file has an ftyp head and a moov atom we can find.

    Reads only the first and last few MB. A truncated Premiere export keeps its
    ftyp but loses the trailing moov, which is exactly the case to catch.
    """
    try:
        size = os.path.getsize(path)
        if size < 1024:
            return False, 'too small'
        with io.open(path, 'rb') as fh:
            head = fh.read(16)
            if len(head) < 12:
                return False, 'unreadable head'
            if head[4:8] not in (b'ftyp',):
                return False, 'no ftyp box (not a well-formed mp4)'
            # moov usually trails in a Premiere export; scan the tail, then the head.
            fh.seek(max(0, size - TAIL))
            tail = fh.read(TAIL)
            if b'moov' in tail:
                return True, 'moov in tail'
            fh.seek(0)
            if b'moov' in fh.read(TAIL):
                return True, 'moov in head (faststart)'
        return False, 'NO moov atom: export looks truncated'
    except Exception as ex:
        return False, 'check failed: %s' % ex


# Rebuild the candidate set from disk rather than trusting the earlier scan.
cand, held = [], []
checked = {}
for root, dirs, files in os.walk(WP):
    if 'adobe premiere pro auto-save' in root.lower():
        continue
    fset = set(files)
    for f in files:
        stem = ext = None
        if f.lower().endswith('.mp4._00_'):
            stem, ext = f[:-len('.mp4._00_')], '._00_'
        else:
            m = AME.match(f)
            if m:
                stem, ext = m.group('stem'), '.' + m.group('ext').lower()
        if stem is None:
            continue
        fp = os.path.join(root, f)
        try:
            size = os.path.getsize(fp)
        except OSError:
            continue
        sib = None
        for c in files:
            if c.lower() == (stem + '.mp4').lower() and not c.lower().endswith('._00_'):
                sib = os.path.join(root, c)
                break
        if sib is None:
            held.append((fp, size, 'no sibling .mp4, orphan intermediate'))
            continue
        try:
            ssz = os.path.getsize(sib)
        except OSError:
            ssz = 0
        if ssz <= 1024 ** 3:
            held.append((fp, size, 'sibling .mp4 only %.2f GB, too small to trust' % gb(ssz)))
            continue
        if sib not in checked:
            checked[sib] = mp4_complete(sib)
        ok, why = checked[sib]
        if not ok:
            held.append((fp, size, 'sibling %s FAILED: %s' % (os.path.basename(sib), why)))
            continue
        cand.append((fp, size, ext, sib, ssz))

tot = sum(s for _, s, _, _, _ in cand)
print('candidates: %d files, %.2f GB' % (len(cand), gb(tot)))
print('sibling .mp4 files verified complete: %d' % sum(1 for v in checked.values() if v[0]))
print()
bykind = {}
for _, s, e, _, _ in cand:
    a, b = bykind.get(e, (0, 0))
    bykind[e] = (a + 1, b + s)
for e, (n, b) in sorted(bykind.items(), key=lambda kv: -kv[1][1]):
    print('  %-8s %4d files  %8.2f GB' % (e, n, gb(b)))
print()
cur = None
for fp, s, e, sib, ssz in sorted(cand, key=lambda x: (os.path.dirname(x[0]), -x[1])):
    d = os.path.dirname(fp)
    if d != cur:
        cur = d
        print('  -- %s' % rel(d))
    print('%7.2f GB  %-58s  keeps %s (%.2f GB)' % (
        gb(s), os.path.basename(fp)[:58], os.path.basename(sib)[:40], gb(ssz)))

if held:
    print()
    print('HELD BACK (%d files, %.2f GB):' % (len(held), gb(sum(s for _, s, _ in held))))
    for fp, s, why in sorted(held, key=lambda x: -x[1]):
        print('  %7.2f GB  %-54s  %s' % (gb(s), rel(fp)[:54], why))

if not GO:
    print()
    print('DRY RUN, nothing deleted. Re-run with --go')
    raise SystemExit

print()
done, failed, freed = [], [], 0
for fp, s, e, sib, ssz in cand:
    try:
        if not os.path.isfile(fp):
            continue
        if os.path.getsize(fp) != s:
            failed.append((fp, 'size changed since scan, skipped'))
            continue
        if not os.path.isfile(sib):
            failed.append((fp, 'sibling vanished, skipped'))
            continue
        os.remove(fp)
        if os.path.exists(fp):
            failed.append((fp, 'still present after remove'))
        else:
            done.append((fp, s)); freed += s
    except Exception as ex:
        failed.append((fp, str(ex)))

json.dump({'deleted': done, 'failed': failed, 'held': held, 'when': time.ctime()},
          io.open('spilldelete-log.json', 'w', encoding='utf-8'))
print('deleted  %d files, %.2f GB freed' % (len(done), gb(freed)))
if failed:
    print('FAILED / SKIPPED  %d' % len(failed))
    for fp, why in failed:
        print('   %s : %s' % (rel(fp), why))
