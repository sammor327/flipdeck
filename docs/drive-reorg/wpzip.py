# -*- coding: utf-8 -*-
"""Zip the sidecar clutter out of each Winning Point VOD folder.

WHY ONLY THE SIDECARS
Measured on real samples off this Drive: mp4/mkv deflate to 99.7-100.0% of
original. Zipping 3.92 TB of media would read and rewrite ~7.8 TB at the 8 MB/s
this mount sustains, take about 13 days, save nothing, and there is nowhere to
put the result. The sidecars are the opposite case: 1,255 files, 0.65 GB, pure
text and regenerable cache, a third of the file count in every VOD folder.

WHAT IT DOES, per episode
  reads  <ep>/<vodfolder>/**  for sidecar extensions only
  writes <ep>/<vodfolder>/_sidecars.zip   (deflate, zip64, relative paths)
  verifies every member back out of the zip against the source bytes
  leaves the originals alone unless --prune is passed

Usage
  py -3 -I wpzip.py                 dry run, prints the plan
  py -3 -I wpzip.py --go            write and verify the zips
  py -3 -I wpzip.py --go --prune    also delete the originals it verified
  py -3 -I wpzip.py --go --only EP51
"""
import os, io, sys, json, time, zipfile, hashlib

GO = '--go' in sys.argv
PRUNE = '--prune' in sys.argv
ONLY = None
if '--only' in sys.argv:
    ONLY = sys.argv[sys.argv.index('--only') + 1]

# Small, text or regenerable. Deliberately excludes .wav (84 GB of real audio)
# and .tmp (110 GB of render spill) even though both nominally compress.
SIDECAR = {'.log', '.pek', '.xml', '.sesx', '.cfa', '.pkf', '.txt'}
ZIPNAME = '_sidecars.zip'

eps = json.load(io.open('zipsplit.json', encoding='utf-8'))
if ONLY:
    eps = [e for e in eps if ONLY.lower() in e['ep'].lower()]

gb = lambda b: b / 1024.0 ** 3


def sha(path, cap=None):
    h = hashlib.sha256()
    with io.open(path, 'rb') as fh:
        while True:
            b = fh.read(1 << 20)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


tot_in = tot_out = 0
tot_files = 0
tot_pruned = 0
errors = []
report = []

for e in eps:
    for vod in e['vods']:
        vp = os.path.join(e['path'], vod)
        if not os.path.isdir(vp):
            continue
        members = []
        for root, dirs, files in os.walk(vp):
            for f in files:
                if f == ZIPNAME or f.lower() == 'desktop.ini':
                    continue
                if os.path.splitext(f)[1].lower() not in SIDECAR:
                    continue
                fp = os.path.join(root, f)
                members.append((fp, os.path.relpath(fp, vp)))
        if not members:
            continue
        raw = 0
        for fp, _ in members:
            try:
                raw += os.path.getsize(fp)
            except OSError:
                pass
        zp = os.path.join(vp, ZIPNAME)
        line = {'ep': e['ep'], 'vod': vod, 'zip': zp,
                'count': len(members), 'raw': raw}

        if not GO:
            print('%-28s %-14s %5d files  %8.2f MB -> %s' % (
                e['ep'][:28], vod[:14], len(members), raw / 1e6, ZIPNAME))
            tot_in += raw
            tot_files += len(members)
            report.append(line)
            continue

        if os.path.exists(zp):
            print('%-28s %-14s SKIP, %s already exists' % (e['ep'][:28], vod[:14], ZIPNAME))
            continue

        t0 = time.time()
        try:
            with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED,
                                 allowZip64=True, compresslevel=9) as z:
                for fp, arc in members:
                    z.write(fp, arc)
        except Exception as ex:
            errors.append('%s / %s: write failed: %s' % (e['ep'], vod, ex))
            print('%-28s %-14s WRITE FAILED: %s' % (e['ep'][:28], vod[:14], ex))
            if os.path.exists(zp):
                os.remove(zp)
            continue

        # Verify: every member must come back out byte-identical.
        bad = []
        try:
            with zipfile.ZipFile(zp) as z:
                if z.testzip() is not None:
                    bad.append('CRC failure at %s' % z.testzip())
                have = set(z.namelist())
                for fp, arc in members:
                    a = arc.replace(os.sep, '/')
                    if a not in have:
                        bad.append('missing member %s' % a)
                        continue
                    with io.open(fp, 'rb') as fh:
                        src = fh.read()
                    if z.read(a) != src:
                        bad.append('byte mismatch %s' % a)
        except Exception as ex:
            bad.append('verify failed: %s' % ex)

        osz = os.path.getsize(zp) if os.path.exists(zp) else 0
        dt = time.time() - t0
        if bad:
            errors.append('%s / %s: %s' % (e['ep'], vod, '; '.join(bad[:3])))
            print('%-28s %-14s VERIFY FAILED (%d issues), zip removed' % (
                e['ep'][:28], vod[:14], len(bad)))
            os.remove(zp)
            continue

        pruned = 0
        if PRUNE:
            for fp, _ in members:
                try:
                    os.remove(fp)
                    pruned += 1
                except OSError as ex:
                    errors.append('%s: could not delete %s: %s' % (e['ep'], fp, ex))

        tot_in += raw
        tot_out += osz
        tot_files += len(members)
        tot_pruned += pruned
        line.update({'zipped': osz, 'pruned': pruned, 'secs': dt})
        report.append(line)
        print('%-28s %-14s %5d files  %8.2f MB -> %7.2f MB  (%4.1f%%)  verified%s  %.0fs' % (
            e['ep'][:28], vod[:14], len(members), raw / 1e6, osz / 1e6,
            100.0 * osz / raw if raw else 0,
            '  pruned %d' % pruned if PRUNE else '', dt))

json.dump(report, io.open('wpzip-report.json', 'w', encoding='utf-8'))

print()
print('episodes touched   %d' % len({r['ep'] for r in report}))
print('vod folders        %d' % len(report))
print('sidecar files      %d' % tot_files)
print('read               %.2f MB' % (tot_in / 1e6))
if GO:
    print('written            %.2f MB  (%.1f%% of original)' % (
        tot_out / 1e6, 100.0 * tot_out / tot_in if tot_in else 0))
    print('originals deleted  %d' % tot_pruned)
if errors:
    print()
    print('!! %d PROBLEMS' % len(errors))
    for x in errors[:20]:
        print('   ' + x)
print()
print('APPLIED' if GO else 'DRY RUN, nothing written. Re-run with --go')
