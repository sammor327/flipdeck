# -*- coding: utf-8 -*-
"""Independent check of every _sidecars.zip written into the WP VOD folders.

Does not trust the run log. For each VOD folder: opens the zip, runs the CRC
test, and confirms every sidecar still on disk is present in the zip with
identical bytes. Prints anything that is not a clean match.
"""
import os, io, json, zipfile

SIDECAR = {'.log', '.pek', '.xml', '.sesx', '.cfa', '.pkf', '.txt'}
ZIPNAME = '_sidecars.zip'
eps = json.load(io.open('zipsplit.json', encoding='utf-8'))

ok = missing = broken = 0
problems = []
tot_members = tot_disk = 0
tot_zipbytes = tot_rawbytes = 0

for e in eps:
    for vod in e['vods']:
        vp = os.path.join(e['path'], vod)
        if not os.path.isdir(vp):
            continue
        disk = []
        for root, dirs, files in os.walk(vp):
            for f in files:
                if f == ZIPNAME or f.lower() == 'desktop.ini':
                    continue
                if os.path.splitext(f)[1].lower() in SIDECAR:
                    fp = os.path.join(root, f)
                    disk.append((fp, os.path.relpath(fp, vp).replace(os.sep, '/')))
        zp = os.path.join(vp, ZIPNAME)
        if not disk and not os.path.exists(zp):
            continue
        if not os.path.exists(zp):
            missing += 1
            problems.append('%-28s %-14s NO ZIP, %d sidecars on disk' % (e['ep'], vod, len(disk)))
            continue
        try:
            with zipfile.ZipFile(zp) as z:
                bad = z.testzip()
                if bad is not None:
                    raise RuntimeError('CRC failure at %s' % bad)
                names = set(z.namelist())
                absent = [a for _, a in disk if a not in names]
                mismatch = []
                for fp, a in disk:
                    if a not in names:
                        continue
                    with io.open(fp, 'rb') as fh:
                        if z.read(a) != fh.read():
                            mismatch.append(a)
                tot_members += len(names)
                tot_zipbytes += os.path.getsize(zp)
                tot_rawbytes += sum(i.file_size for i in z.infolist())
                tot_disk += len(disk)
            if absent or mismatch:
                broken += 1
                problems.append('%-28s %-14s %d absent, %d mismatched' % (
                    e['ep'], vod, len(absent), len(mismatch)))
            else:
                ok += 1
        except Exception as ex:
            broken += 1
            problems.append('%-28s %-14s UNREADABLE: %s' % (e['ep'], vod, ex))

print('vod folders clean        %d' % ok)
print('vod folders missing zip  %d' % missing)
print('vod folders broken       %d' % broken)
print()
print('zip members total        %d' % tot_members)
print('sidecars still on disk   %d' % tot_disk)
print('uncompressed in zips     %.2f MB' % (tot_rawbytes / 1e6))
print('zip bytes on drive       %.2f MB  (%.1f%%)' % (
    tot_zipbytes / 1e6, 100.0 * tot_zipbytes / tot_rawbytes if tot_rawbytes else 0))
if problems:
    print()
    print('--- PROBLEMS ---')
    for p in problems:
        print(p)
else:
    print()
    print('every zip verified: all sidecars captured byte-for-byte')
