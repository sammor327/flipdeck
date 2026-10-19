# -*- coding: utf-8 -*-
"""Final-export inventory, one row per finished video.

A finished video is one sitting in a FINALS / Finals / FINAL / Exports /
DELIVERABLES folder, which is how TES has filed finished cuts since EP1.
For each one, find its transcript, thumbnail and (Winning Point) MP3 by
matching filename stems inside the same folder, then the same project.
"""
import json, io, csv, os, re
import units as U

dr = U.load()
ul = U.units(dr)
rowsmap = {r['drive']: r for r in json.load(io.open('rows.json', encoding='utf-8'))}

FINSEG = re.compile(r'^(finals?|exports?|deliverables|export\d.*|9-14 upload|delivered shorts|obs deliverables)$', re.I)
VID = {'mp4', 'mov', 'm4v', 'mkv'}
IMG = {'png', 'jpg', 'jpeg', 'webp'}
TXT = {'txt', 'srt', 'vtt', 'sbv', 'docx', 'prtranscript'}

unit_sorted = sorted(ul, key=len, reverse=True)


def owner(p):
    for u in unit_sorted:
        if p.startswith(u + '/'):
            return u
    return None


VERSION_RE = re.compile(
    r'(?:[-_ ]*(?:v|ver|version|cut|draft|rev|r)[ ]?\d+)+$|'      # -v2, _V10, draft2, R1
    r'(?:[-_ ]\d{1,2})$|'                                         # _1, -02
    r'(?:\.\d{3,}){1,}$',                                         # .22200.49548
    re.I)


def stem(n):
    n = n.rsplit('.', 1)[0] if '.' in n else n
    n = re.sub(r'[-_ ]*(transcript|thumbnail|thumb|final|finals|master|mixdown|'
               r'firstcut|first cut|draft|wip|rough)[-_ ]*', '', n, flags=re.I)
    for _ in range(3):
        n2 = VERSION_RE.sub('', n)
        if n2 == n:
            break
        n = n2
    return re.sub(r'[^a-z0-9]', '', n.lower())


# index every file by project and by containing folder
byproj = {}
for p, kind, name, size, mod, mime in dr:
    if kind != 'File':
        continue
    u = owner(p)
    if u is None:
        continue
    folder = p.rsplit('/', 1)[0]
    ext = name.lower().rsplit('.', 1)[-1] if '.' in name else ''
    try:
        sz = int(size) if size else 0
    except ValueError:
        sz = 0
    segs = p[len(u) + 1:].split('/')[:-1]
    infin = any(FINSEG.match(s) for s in segs)
    byproj.setdefault(u, []).append(
        {'name': name, 'path': p, 'folder': folder, 'ext': ext, 'size': sz,
         'mod': mod, 'fin': infin, 'stem': stem(name)})


def best(cands, target_stem, folder):
    """Same folder and same stem, then same stem anywhere, then same folder.

    Deliberately stops there. Reaching across a project for any loose transcript
    produces confident-looking pairings that are simply wrong.
    """
    for test in (lambda c: c['folder'] == folder and c['stem'] == target_stem,
                 lambda c: c['stem'] == target_stem,
                 lambda c: c['folder'] == folder):
        hit = [c for c in cands if test(c)]
        if hit:
            hit.sort(key=lambda c: -c['size'])
            return hit[0]
    return None


recs = []
for u in ul:
    fs = byproj.get(u, [])
    vids = [f for f in fs if f['ext'] in VID and f['fin']]
    if not vids:
        vids = [f for f in fs if f['ext'] in VID
                and re.search(r'\b(final|master|upload)\b', f['name'], re.I)]
        inferred = True
    else:
        inferred = False
    txts = [f for f in fs if f['ext'] in TXT]
    imgs = [f for f in fs if f['ext'] in IMG and
            (f['fin'] or re.search(r'thumb', f['name'], re.I))]
    mp3s = [f for f in fs if f['ext'] == 'mp3' and
            (f['fin'] or re.search(r'final|mixdown|master', f['name'], re.I))]
    is_wp = 'TheWinningPoint' in u
    tgt = rowsmap.get(u, {}).get('target', '')
    status = rowsmap.get(u, {}).get('status', '')
    if not vids:
        recs.append({'unit': u, 'target': tgt, 'fstatus': status, 'novid': True,
                     'ntxt': len(txts), 'nimg': len(imgs),
                     'gb': rowsmap.get(u, {}).get('gb', '')})
        continue
    # Collapse version families: V1/V4/Draft/Draft-v2 in one folder are one
    # deliverable, not four. Keep the newest, then the largest, as the candidate.
    fams = {}
    for f in vids:
        fams.setdefault((f['folder'], f['stem']), []).append(f)
    picked = []
    for key, group in fams.items():
        group.sort(key=lambda f: (f['mod'] or '', f['size']), reverse=True)
        head = dict(group[0])
        head['nver'] = len(group)
        head['fam_gb'] = round(sum(g['size'] for g in group) / 1e9, 2)
        head['others'] = [g['name'] for g in group[1:]]
        picked.append(head)
    vids = sorted(picked, key=lambda f: f['path'])
    for v in vids:
        t = best(txts, v['stem'], v['folder'])
        i = best(imgs, v['stem'], v['folder'])
        m = best(mp3s, v['stem'], v['folder']) if is_wp else None
        need = [v is not None, t is not None, i is not None] + ([m is not None] if is_wp else [])
        recs.append({'unit': u, 'target': tgt, 'fstatus': status, 'novid': False,
                     'mp4': v['path'], 'mp4_gb': round(v['size'] / 1e9, 2),
                     'inferred': 'inferred from filename' if inferred else 'in FINALS folder',
                     'mod': v['mod'][:10] if v['mod'] else '',
                     'txt': t['path'] if t else '', 'img': i['path'] if i else '',
                     'mp3': m['path'] if m else '', 'wp': is_wp,
                     'complete': all(need),
                     'nver': v['nver'], 'fam_gb': v['fam_gb'], 'others': v['others'],
                     'gb': rowsmap.get(u, {}).get('gb', '')})

recs.sort(key=lambda r: (r['unit'], r.get('mp4', '')))
os.makedirs('out', exist_ok=True)

vidrecs = [r for r in recs if not r['novid']]
# Written Content is articles. It is not supposed to have a video, so it does not
# belong in a list of projects missing one.
novid = [r for r in recs if r['novid'] and '/Written Content/' not in r['unit']]
written = [r for r in recs if r['novid'] and '/Written Content/' in r['unit']]

with io.open('out/TES-Final-Exports.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(['Project (current Drive path)', 'Proposed target path', 'Final video path',
                'Video size (GB)', 'Found how', 'Video modified',
                'Matching transcript path', 'Matching thumbnail path', 'Matching MP3 path',
                'Archive set complete', 'Versions of this cut in the folder',
                'All versions (GB)', 'Other versions', 'Whole project size (GB)'])
    for r in vidrecs:
        w.writerow([r['unit'], r['target'], r['mp4'], r['mp4_gb'], r['inferred'], r['mod'],
                    r['txt'], r['img'], r['mp3'],
                    'yes' if r['complete'] else 'no', r['nver'], r['fam_gb'],
                    '; '.join(r['others']), r['gb']])

with io.open('out/TES-Projects-Missing-Final.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(['Project (current Drive path)', 'Proposed target path', 'Folder status',
                'Transcripts in project', 'Thumbnails in project', 'Project size (GB)'])
    for r in novid:
        w.writerow([r['unit'], r['target'], r['fstatus'], r['ntxt'], r['nimg'], r['gb']])

# ---- readable text version ----
L = []
A = L.append
A('TES FINAL EXPORTS AND THEIR MATCHING TRANSCRIPTS')
A('Built 13 Oct 2026 from "Google Shared Drive Audit - Content (10-13-2026) - Inventory.csv"')
A('(42,911 rows, 14.91 TB).')
A('')
A('HOW A "FINAL EXPORT" WAS IDENTIFIED')
A('  A video inside a FINALS / Finals / FINAL / Exports / DELIVERABLES folder in its')
A('  project. That is the convention TES has used since the first Winning Point episode.')
A('  Where a project has no such folder, a video whose own filename says FINAL, MASTER')
A('  or UPLOAD was accepted and is flagged "inferred from filename".')
A('  Transcripts, thumbnails and MP3s are matched to a video by filename stem, first in')
A('  the same folder, then anywhere in the project.')
A('')
A('WHAT THIS LIST CANNOT TELL YOU')
A('  The drive inventory has no YouTube URLs, so nothing here is confirmed against the')
A('  channel. These are the finished exports the drive holds. Matching them to video IDs')
A('  needs a channel pull, which the youtube-seo-audit skill already does.')
A('')
A('TOTALS')
A('  Projects scanned ........................ %d' % len(ul))
A('  Finished videos found ................... %d' % len(vidrecs))
A('    in a FINALS folder .................... %d' % sum(1 for r in vidrecs if r['inferred'].startswith('in ')))
A('    inferred from the filename ............ %d' % sum(1 for r in vidrecs if r['inferred'].startswith('inferred')))
A('  Of those, with a matching transcript .... %d' % sum(1 for r in vidrecs if r['txt']))
A('  With a matching thumbnail ............... %d' % sum(1 for r in vidrecs if r['img']))
A('  Complete archive sets ................... %d' % sum(1 for r in vidrecs if r['complete']))
A('  Video projects with NO finished video ... %d' % len(novid))
A('  Written Content projects (no video expected) ... %d' % len(written))
A('')

section = None
for r in vidrecs:
    parts = r['unit'].split('/')
    sec = parts[1] + (' / ' + parts[2] if len(parts) > 2 else '')
    if sec != section:
        section = sec
        A('')
        A('=' * 80)
        A(section)
        A('=' * 80)
    A('')
    A('%s%s' % (r['mp4'].replace('TES-CONTENT/', ''),
                '' if r['inferred'].startswith('in ') else '   (inferred)'))
    A('    size ........ %s GB   modified %s%s' % (
        r['mp4_gb'], r['mod'],
        '' if r['nver'] == 1 else '   (+%d older version(s) in the same folder, %s GB for the set)'
        % (r['nver'] - 1, r['fam_gb'])))
    A('    transcript .. %s' % (r['txt'].replace('TES-CONTENT/', '') if r['txt'] else '*** MISSING ***'))
    A('    thumbnail ... %s' % (r['img'].replace('TES-CONTENT/', '') if r['img'] else '*** MISSING ***'))
    if r['wp']:
        A('    mp3 ......... %s' % (r['mp3'].replace('TES-CONTENT/', '') if r['mp3'] else '*** MISSING ***'))

A('')
A('')
A('=' * 80)
A('VIDEO PROJECTS WITH NO FINISHED VIDEO ON THE DRIVE (%d)' % len(novid))
A('=' * 80)
A('Each of these published from someone\'s machine, or the finished cut only ever existed')
A('on YouTube. Every one needs its published MP4 pulled back down before its project files')
A('can be zipped and its raws dropped.')
A('')
for r in sorted(novid, key=lambda r: -(r['gb'] or 0)):
    extra = []
    if r['nimg']:
        extra.append('%d thumbnail(s)' % r['nimg'])
    if r['ntxt']:
        extra.append('%d transcript(s)' % r['ntxt'])
    A('  %9s GB  %-66s %s' % (r['gb'], r['unit'].replace('TES-CONTENT/', ''),
                              ('has ' + ', '.join(extra)) if extra else ''))

io.open('out/TES-Final-Exports.txt', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('videos', len(vidrecs), 'with transcript', sum(1 for r in vidrecs if r['txt']),
      'complete', sum(1 for r in vidrecs if r['complete']), 'projects w/o video', len(novid))
