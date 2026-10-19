# -*- coding: utf-8 -*-
"""Delete the Adobe Premiere Pro Auto-Save folders across the WP tree.

Sam authorised this on 2026-10-15 ("also delete the adobe premiere pro
auto-save folders").

Auto-Save holds timestamped .prproj snapshots Premiere writes while you work.
They are recovery copies of the project file, not the project file, and they
regenerate. The gate that matters is therefore: never remove an Auto-Save
folder unless a real .prproj lives OUTSIDE it in the same project, because then
the snapshots would be the only remaining copy of the edit.

Also sweeps the Premiere preview / Media Cache folders, which are pure render
cache with no recovery value, under the same authorisation ("premiere temp").

Run with --go.
"""
import os, io, sys, json, time, shutil

GO = '--go' in sys.argv
WP = r"G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast"
AUTOSAVE = 'adobe premiere pro auto-save'
CACHE = ('adobe premiere pro video previews', 'adobe premiere pro audio previews',
         'media cache', 'media cache files')
gb = lambda b: b / 1024.0 ** 3
rel = lambda p: os.path.relpath(p, WP)


def weigh(d):
    n = b = 0
    for r, ds, fs in os.walk(d):
        for f in fs:
            if f.lower() == 'desktop.ini':
                continue
            try:
                b += os.path.getsize(os.path.join(r, f))
            except OSError:
                pass
            n += 1
    return n, b


def project_root(d):
    """Walk up to the episode folder so we can look for a surviving .prproj."""
    p = os.path.dirname(d)
    for _ in range(3):
        if os.path.basename(p).lower() in ('project files', 'projectfiles'):
            p = os.path.dirname(p)
            continue
        break
    return p


targets, held = [], []
for root, dirs, files in os.walk(WP):
    low = os.path.basename(root).lower()
    if low == AUTOSAVE:
        n, b = weigh(root)
        if n == 0:
            targets.append((root, 0, 0, 'autosave', 'empty'))
            continue
        ep = project_root(root)
        live = []
        for r2, d2, f2 in os.walk(ep):
            if AUTOSAVE in r2.lower():
                continue
            for f in f2:
                if f.lower().endswith('.prproj'):
                    live.append(os.path.join(r2, f))
        if not live:
            held.append((root, n, b, 'NO .prproj outside Auto-Save: snapshots are the only copy'))
            continue
        targets.append((root, n, b, 'autosave', '%d live .prproj in %s' % (
            len(live), os.path.basename(ep))))
    elif low in CACHE:
        n, b = weigh(root)
        targets.append((root, n, b, 'cache', 'render cache, no recovery value'))

def inside(child, parent):
    c = os.path.abspath(child).lower().rstrip('\\/')
    p = os.path.abspath(parent).lower().rstrip('\\/')
    return c != p and c.startswith(p + os.sep)


# Premiere nests Auto-Save/RecoveryProjects/Adobe Premiere Pro Auto-Save. Those
# inner folders are snapshots of snapshots, and removing the outer folder takes
# them with it, so drop any target contained in another target. Without this the
# inner rmtree runs second, finds nothing, and reports a false failure. The same
# nesting is why the .prproj gate held them back: from inside an Auto-Save tree
# there is no project file to find. Their parent carries the real decision.
keep = [t for t in targets if not any(inside(t[0], o[0]) for o in targets)]
nested = [t for t in targets if t not in keep]
held = [h for h in held if not any(inside(h[0], o[0]) for o in keep)]
targets = keep
if nested:
    print('collapsed %d nested Auto-Save folders into their parents (%.2f GB, removed with them)'
          % (len(nested), gb(sum(t[2] for t in nested))))
    print()

a = [t for t in targets if t[3] == 'autosave']
c = [t for t in targets if t[3] == 'cache']
print('Auto-Save folders  %3d   %6d files  %8.2f GB' % (
    len(a), sum(t[1] for t in a), gb(sum(t[2] for t in a))))
print('cache folders      %3d   %6d files  %8.2f GB' % (
    len(c), sum(t[1] for t in c), gb(sum(t[2] for t in c))))
print('TOTAL                    %6d files  %8.2f GB' % (
    sum(t[1] for t in targets), gb(sum(t[2] for t in targets))))
print()
for d, n, b, kind, why in sorted(targets, key=lambda x: -x[2])[:28]:
    print('%7.2f GB %5d files  %-8s %-52s  %s' % (gb(b), n, kind, rel(d)[:52], why[:38]))
if len(targets) > 28:
    print('   ... and %d more folders' % (len(targets) - 28))
if held:
    print()
    print('HELD BACK (%d):' % len(held))
    for d, n, b, why in held:
        print('  %7.2f GB %5d files  %-50s  %s' % (gb(b), n, rel(d)[:50], why))

if not GO:
    print()
    print('DRY RUN, nothing deleted. Re-run with --go')
    raise SystemExit

print()
done, failed, freed, nfiles = [], [], 0, 0

# Deliberately no shutil.rmtree. Every file is enumerated and removed by name,
# then directories come off bottom-up with os.rmdir, which refuses to act on a
# directory that still has anything in it. If the walk missed something, the
# rmdir fails loudly and the content survives, rather than a recursive delete
# taking it silently.
for d, n, b, kind, why in targets:
    if not os.path.isdir(d):
        continue                          # already gone with its parent
    gone = bytes_gone = 0
    trouble = []
    for root, dirs, files in os.walk(d, topdown=False):
        for f in files:
            fp = os.path.join(root, f)
            try:
                sz = os.path.getsize(fp)
            except OSError:
                sz = 0
            try:
                os.remove(fp)
                gone += 1
                bytes_gone += sz
            except Exception as ex:
                trouble.append('%s: %s' % (f, ex))
        for sub in dirs:
            sp = os.path.join(root, sub)
            try:
                os.rmdir(sp)
            except OSError as ex:
                trouble.append('%s/: %s' % (sub, ex))
    try:
        os.rmdir(d)
    except OSError as ex:
        trouble.append('%s/: %s' % (os.path.basename(d), ex))
    freed += bytes_gone
    nfiles += gone
    if trouble:
        failed.append((d, '; '.join(trouble[:3])))
    else:
        done.append((d, gone, bytes_gone))

json.dump({'deleted': done, 'failed': failed, 'held': held, 'when': time.ctime()},
          io.open('autosavedelete-log.json', 'w', encoding='utf-8'))
print('deleted  %d folders, %d files, %.2f GB freed' % (len(done), nfiles, gb(freed)))
if failed:
    print('FAILED  %d' % len(failed))
    for d, why in failed:
        print('   %s : %s' % (rel(d), why))
