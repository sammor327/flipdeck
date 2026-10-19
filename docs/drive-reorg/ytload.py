# -*- coding: utf-8 -*-
"""Load the two YouTube exports and the Drive corpus they will be matched against."""
import csv, io, json, re, math
from collections import Counter
import units as U

VID = r"C:\Users\sammo\Downloads\Video Table data.csv"
LIVE = r"C:\Users\sammo\Downloads\Streams and Live Table data.csv"


def load_yt(path, kind):
    out = []
    for r in csv.DictReader(io.open(path, encoding='utf-8-sig', errors='replace')):
        vid = (r.get('Content') or '').strip()
        if not vid or vid == 'Total':
            continue
        title = (r.get('Video title') or '').strip()
        if not title:
            continue
        out.append({
            'id': vid, 'title': title, 'kind': kind,
            'published': (r.get('Video publish time') or '').strip(),
            'duration': int(r['Duration']) if r.get('Duration', '').strip().isdigit() else 0,
            'views': int(r['Views']) if r.get('Views', '').strip().isdigit() else 0,
        })
    return out


yt = load_yt(VID, 'video') + load_yt(LIVE, 'live')
print('youtube rows:', len(yt), Counter(y['kind'] for y in yt))

# ---- Drive corpus: one bag of words per project ----
dr = U.load()
ul = U.units(dr)
unit_sorted = sorted(ul, key=len, reverse=True)
FINSEG = re.compile(r'^(finals?|exports?|deliverables|export\d.*|9-14 upload|delivered shorts|obs deliverables)$', re.I)


def owner(p):
    for u in unit_sorted:
        if p.startswith(u + '/'):
            return u
    return None


STOP = set('''the a an and or of to in on at for with from by is it its this that
these those we our you your i my he she they them as be are was were will would
can could should just not no yes new all every any more most best worst how what
why who when where riftbound turn em sideways tes final finals v1 v2 v3 v4 mp4
png jpg psd txt mp3 wav thumbnail thumb transcript project files raw footage
gfx sfx renders vods log output call multicorder timeline pm am'''.split())


def toks(s):
    s = s.lower()
    s = re.sub(r"['\u2019]", '', s)
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    out = []
    for t in s.split():
        if t in STOP or len(t) < 2:
            continue
        out.append(t)
    return out


corpus = {}
for p, kind, name, size, mod, mime in dr:
    u = owner(p)
    if u is None:
        continue
    rel = p[len(u) + 1:]
    segs = rel.split('/')
    infin = any(FINSEG.match(s) for s in segs[:-1])
    if kind == 'Folder':
        if len(segs) <= 3:
            corpus.setdefault(u, Counter()).update(toks(segs[-1] or ''))
        continue
    ext = name.lower().rsplit('.', 1)[-1] if '.' in name else ''
    # Only names that plausibly describe the deliverable.
    if infin or ext in ('psd', 'prproj') or re.search(r'thumb|transcript|final|master', name, re.I):
        w = 3 if infin else 1
        for t in toks(name):
            corpus.setdefault(u, Counter())[t] += w
    for s in segs[:-1]:
        if s and not FINSEG.match(s):
            for t in toks(s):
                corpus.setdefault(u, Counter())[t] += 1

# project folder name itself counts heavily
for u in ul:
    c = corpus.setdefault(u, Counter())
    for t in toks(u.split('/')[-1]):
        c[t] += 8
    parent = u.split('/')[-2] if u.count('/') > 1 else ''
    for t in toks(parent):
        c[t] += 2

# idf over projects
N = len(ul)
df = Counter()
for u in ul:
    for t in corpus[u]:
        df[t] += 1
idf = {t: math.log((N + 1) / (d + 0.5)) for t, d in df.items()}

json.dump(yt, io.open('yt.json', 'w', encoding='utf-8'))
json.dump({u: dict(c) for u, c in corpus.items()}, io.open('corpus.json', 'w', encoding='utf-8'))
json.dump(idf, io.open('idf.json', 'w', encoding='utf-8'))
print('projects in corpus:', len(corpus), 'vocab:', len(idf))
