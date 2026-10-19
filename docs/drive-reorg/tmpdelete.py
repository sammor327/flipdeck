# -*- coding: utf-8 -*-
"""Delete the Premiere .tmp render spill across the WP tree.

Sam authorised this explicitly on 2026-10-15 ("We can delete the premiere temp
files for all winning point projects").

Safety gates, because this is irreversible:
  - only ever .tmp, matched on extension, never on folder
  - a .tmp inside a Finals folder is only removed once a real exported .mp4 is
    confirmed present in that same folder, so an interrupted export that is the
    sole copy of a final can never be taken
  - re-stats each file immediately before removal and skips anything that grew
    or vanished since the scan, which would mean a live export is writing it

Run with --go. Without it, prints what it would remove.
"""
import os, io, sys, json, time

GO = '--go' in sys.argv
WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"
FINAL_DIR = ('final', 'finals')
gb = lambda b: b / 1024.0 ** 3
rel = lambda p: os.path.relpath(p, WP)

scan = json.load(io.open('tmpscan.json', encoding='utf-8'))['tmp']
print('scanned: %d .tmp files, %.2f GB' % (len(scan), gb(sum(s for _, s in scan))))
print()

todo, held = [], []
for fp, size in scan:
    if os.path.splitext(fp)[1].lower() != '.tmp':
        held.append((fp, size, 'not a .tmp, refusing'))
        continue
    if not os.path.isfile(fp):
        held.append((fp, size, 'already gone'))
        continue
    d = os.path.dirname(fp)
    if os.path.basename(d).lower() in FINAL_DIR:
        mp4 = [f for f in os.listdir(d)
               if f.lower().endswith('.mp4') and not f.lower().endswith('._00_')]
        real = []
        for f in mp4:
            try:
                if os.path.getsize(os.path.join(d, f)) > 1024 ** 3:
                    real.append(f)
            except OSError:
                pass
        if not real:
            held.append((fp, size, 'in a Finals folder with NO real .mp4 export beside it'))
            continue
    now = os.path.getsize(fp)
    if now != size:
        held.append((fp, size, 'size changed since scan (%0.2f -> %0.2f GB), may be live'
                     % (gb(size), gb(now))))
        continue
    todo.append((fp, size))

print('%10s  %s' % ('SIZE', 'TO DELETE'))
for fp, s in sorted(todo, key=lambda x: -x[1]):
    print('%7.2f GB  %s' % (gb(s), rel(fp)))
print()
print('to delete: %d files, %.2f GB' % (len(todo), gb(sum(s for _, s in todo))))
if held:
    print()
    print('HELD BACK (%d):' % len(held))
    for fp, s, why in held:
        print('  %7.2f GB  %-60s  %s' % (gb(s), rel(fp)[:60], why))

if not GO:
    print()
    print('DRY RUN, nothing deleted. Re-run with --go')
    raise SystemExit

print()
done, failed, freed = [], [], 0
for fp, s in todo:
    try:
        os.remove(fp)
        if os.path.exists(fp):
            failed.append((fp, 'still present after remove'))
        else:
            done.append((fp, s)); freed += s
            print('  removed  %7.2f GB  %s' % (gb(s), rel(fp)))
    except Exception as ex:
        failed.append((fp, str(ex)))
        print('  FAILED   %7.2f GB  %s : %s' % (gb(s), rel(fp), ex))

json.dump({'deleted': done, 'failed': failed, 'held': held, 'when': time.ctime()},
          io.open('tmpdelete-log.json', 'w', encoding='utf-8'))
print()
print('deleted  %d files, %.2f GB freed' % (len(done), gb(freed)))
if failed:
    print('FAILED   %d' % len(failed))
    for fp, why in failed:
        print('   %s : %s' % (rel(fp), why))
