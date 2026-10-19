# -*- coding: utf-8 -*-
"""Assign every YouTube item to the deepest Drive folder that matches it.

Matching against all 2,979 folders rather than a shallow project list, because
series like "Vendetta F40s" nest their episodes one level deeper than the
project folder and a shallow pass reports them as missing when they are not.

Passes, in order of trust:
  A. KEYED    the title carries a key that is also in a folder name: an episode
              number, a legend, a player handle, a city, a set, an event.
  B. DATED    the weekly long-form shows, whose editorial titles share no words
              with the folder. One-to-one nearest-shoot-date-before-publish.
              Flagged for verification, never presented as certain.
  C. ABSENT   nothing on the drive. Reported as absent, not guessed at.
"""
import json, io, re, csv, datetime as dt
from collections import Counter, defaultdict
import units as U

yt = json.load(io.open('yt.json', encoding='utf-8'))
rows = {r['drive']: r for r in json.load(io.open('rows.json', encoding='utf-8'))}
dr = U.load()
UNITS = U.units(dr)
unit_sorted = sorted(UNITS, key=len, reverse=True)
ALL = sorted(set(r[0].strip('/') for r in dr if r[1] == 'Folder'))

FINSEG = re.compile(r'^(finals?|exports?|deliverables|export\d.*|9-14 upload|delivered shorts|obs deliverables)$', re.I)
VIDEXT = ('.mp4', '.mov', '.m4v', '.mkv')

# finals, transcripts and file counts per folder SUBTREE
fin_v = Counter()
fin_t = Counter()
nfiles = Counter()
for p, kind, name, size, mod, mime in dr:
    if kind != 'File':
        continue
    segs = p.strip('/').split('/')
    infin = any(FINSEG.match(s) for s in segs[:-1])
    ln = name.lower()
    isvid = ln.endswith(VIDEXT)
    istxt = bool(re.search(r'transcript|\.srt$|\.vtt$|\.sbv$', ln))
    for i in range(1, len(segs)):
        anc = '/'.join(segs[:i])
        nfiles[anc] += 1
        if infin and isvid:
            fin_v[anc] += 1
        if istxt:
            fin_t[anc] += 1


def low(s):
    return re.sub(r"['’]", '', s.lower())


LEAF = {p: p.split('/')[-1].strip() for p in ALL}
MDY = re.compile(r'^(\d{1,2})-(\d{1,2})-(20\d\d)')
YMD = re.compile(r'^(20\d\d)-(\d{1,2})(?:-(\d{1,2}))?')


def folder_date(p):
    leaf = LEAF[p]
    m = MDY.match(leaf)
    if m:
        try:
            return dt.date(int(m.group(3)), int(m.group(1)), int(m.group(2)))
        except ValueError:
            return None
    m = YMD.match(leaf)
    if m:
        try:
            return dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3) or 1))
        except ValueError:
            return None
    return None


FDATE = {p: folder_date(p) for p in ALL}


def yt_date(s):
    for f in ('%b %d, %Y', '%B %d, %Y'):
        try:
            return dt.datetime.strptime(s, f).date()
        except ValueError:
            pass
    return None


def ep_of(p):
    m = re.search(r'\bEP\s?(\d{1,2})\b', LEAF[p], re.I)
    if m:
        return int(m.group(1))
    m = re.search(r'\bWP(\d{1,2})\b', LEAF[p], re.I)
    return int(m.group(1)) if m else None


def pool(rx):
    return [p for p in ALL if re.search(rx, p, re.I) and not FINSEG.match(LEAF[p])]


WP = pool(r'TheWinningPoint')
BB = pool(r'BattlefieldBreakdown')
SS = pool(r'Sideways Showdown')
F40 = pool(r'First40')
DTK = pool(r'DeckTechs|Deck Tech|Decktech')
SETREV = pool(r'Set Review')
COS = pool(r'Co-Streams')

LEGENDS = {'ahri': 'ahri', 'akali': 'akali', 'ambessa': 'ambessa', 'annie': 'annie',
           'aurora': 'aurora', 'azir': 'azir', 'darius': 'darius', 'diana': 'diana',
           'draven': 'draven', 'ekko': 'ekko', 'evelynn': 'evelynn', 'ezreal': 'ezreal',
           'fiora': 'fiora', 'garen': 'garen', 'irelia': 'irelia', 'jarvan': 'jarvan',
           'jax': 'jax', 'jayce': 'jayce', 'jinx': 'jinx', "kai'sa": 'kaisa',
           'kaisa': 'kaisa', 'kennen': 'kennen', "k'sante": 'sante', 'ksante': 'sante',
           'leblanc': 'leblanc', 'leona': 'leona', 'lucian': 'lucian', 'lux': 'lux',
           'mel': 'mel', 'mordekaiser': 'morde', 'nasus': 'nasus', 'orianna': 'orianna',
           'ornn': 'ornn', 'poppy': 'poppy', 'pyke': 'pyke', 'renata': 'ren',
           'renekton': 'renekton', 'rengar': 'rengar', "rek'sai": 'reksai',
           'reksai': 'reksai', 'riven': 'riven', 'seraphine': 'seraphine', 'sett': 'sett',
           'shen': 'shen', 'sivir': 'sivir', 'teemo': 'teemo', 'vex': 'vex',
           'viktor': 'viktor', 'yasuo': 'yasuo', 'zed': 'zed', 'ziggs': 'ziggs',
           'jhin': 'jhin'}

HANDLES = ['alanzq', 'majinbae', 'maijiinbae', 'ricemaster', 'gonkra', 'gorica',
           'theverybestgamer', 'knightingale', 'boky', 'daemon', 'prismaticism',
           'prismatism', 'samdsherman', 'aggresia', 'agresia', 'alex shans',
           'violetexe', 'noveggies', 'ashenoce', 'ashen', 'linsanity', 'teecggaming',
           'squirtle', 'factor', 'housesarebig', 'yuuj', 'grenton', 'ryan miles',
           'ghosterdriver', 'cecilia', 'randyyytcg', 'randy', 'declan']

CITIES = {'shanghai': 'shanghai', 'houston': 'houston', 'chengdu': 'chengdu',
          'dalian': 'dalian', 'nanjing': 'nanjing', 'fuzhou': 'fuzhou',
          'shenzhen': 'shenzhen', "xi'an": 'xian', 'hangzhou': 'hangzhou',
          'chongqing': 'chongqing', 'guangzhou': 'guangzhou', 'beijing': 'beijing',
          'wuhan': 'wuhan', 'shenyang': 'shenyang', 'tianjin': 'tianjin',
          'sydney': 'sydney', 'utrecht': 'utrecht', 'vancouver': 'vancouver',
          'barcelona': 'barcelona', 'singapore': 'singapore', 'lille': 'lille',
          'atlanta': 'atlanta', 'dallas': 'dallas', 'pittsburgh': 'pittsburgh',
          'orlando': 'orlando', 'bologna': 'bologna', 'vegas': 'vegas'}

# Hand-verified one-offs. TES titles for these share no key with the folder, so a
# rule can never find them. Each was checked against the folder listing by eye.
MANUAL = {
    'We Played Riftbound 2v2': 'Footage and Video Catchall/2026-1 2v2-CasBlevvsAnuCharmer',
    'We Opened 1500 Packs': 'Footage and Video Catchall/2025/2025-10 Invasion Release Event/Raw Footage/1500PackOpening',
    'You NEED to Buy These 10': 'Footage and Video Catchall/2026-07 Cards to Buy',
    'I can’t believe Riot banned this': 'Footage and Video Catchall/2026-3 Reaction to Bans',
    'The BEST Decks in Unleashed': 'Footage and Video Catchall/2026-5-Unleashed Tierlist',
    'The CORRECT Spiritforged Post-Ban Tier List': 'Footage and Video Catchall/2026-4 Spiritforged 2 Tierlist',
    'Riftbound Rules Update EXPLAINED by an L3 Judge': 'Footage and Video Catchall/2026-3 L3 Judge',
    'Riftbound Vendetta Rules FAQ EXPLAINED': 'Footage and Video Catchall/2026-8 VendettaJudgeFAQ',
    'How Promising Future ACTUALLY Works': 'Footage and Video Catchall/2026-08 Promising Future',
    'We read the rules so you don\'t have to': 'Footage and Video Catchall/2026-07 July Rules Update Vendetta',
    'What Riftbound Players ACTUALLY Pack': 'Footage and Video Catchall/2026-9 Bag Check',
    'I got paid to fly to Singapore': 'Footage and Video Catchall/2026-10-05 Singapore Vlog',
    'Riftbound\'s Infinite Combos EXPLAINED': 'Footage and Video Catchall/2026-6-InfiniteDecks',
    'Riftbound Roadmap has EVERYTHING': 'Footage and Video Catchall/2026-2-RoadmapSotGRipandShip',
    'NEW RIFTBOUND SPOILERS UNLEASHED': 'Footage and Video Catchall/2026-3-UnleashedSpoiler',
    'EVERY LEGEND IN UNLEASHED REVEALED': 'Footage and Video Catchall/2026-3-UnleashedSpoiler',
    'Lux Is DEAD. Purple Isn\'t': 'Footage and Video Catchall/2026-9StackedEkkoBanReaction',
    'Riftbound\'s Latest Bans Change Everything': 'Footage and Video Catchall/2026-07 July BNR Reaction',
    'What to Expect at a Riftbound Launch Event': 'Footage and Video Catchall/2025/2025-10 Invasion Release Event',
    'What\'s the best starter deck for YOU': 'Footage and Video Catchall/2025/2025-10 Invasion Release Event/Bo1-LeeSinJinxiCasCharmer-Starterdeck',
    'The Riftbound Worlds 2025 Bundle': 'Footage and Video Catchall/2025/2025-11 Charmer Worlds Bundle Review',
    'Battlebot Blevs Emerge': 'Footage and Video Catchall/2025/2025-11 Card Reveal',
    'How Alanzq Won Best-Of': 'Footage and Video Catchall/2026-8 Vendetta Deck Techs/Alanzq-Mel',
    'How I Became the REAL Winner of PPG Dallas': 'Live Streams + Events/2026-07 PPG Dallas',
}
MANUAL = {k: 'TES-CONTENT/' + v for k, v in MANUAL.items()}

res = {}


def deepest(cands):
    """Prefer the most specific folder, then the one with the most files."""
    if not cands:
        return ''
    cands = sorted(set(cands), key=lambda p: (-p.count('/'), -nfiles.get(p, 0)))
    return cands[0]


def put(y, folder, rule, note=''):
    if y['id'] not in res:
        res[y['id']] = {'folder': folder, 'rule': rule, 'note': note}


ALLSET = set(ALL)
for y in yt:
    t, lt = y['title'], low(y['title'])
    pd = yt_date(y['published'])

    # low() strips apostrophes, so the keys have to be put through it too.
    hit = [v for k, v in MANUAL.items() if low(k) in lt]
    if hit:
        put(y, hit[0] if hit[0] in ALLSET else '',
            'hand-verified' if hit[0] in ALLSET else 'ABSENT: hand-check found no folder')
        continue

    if 'interview' in lt:
        h = [x for x in HANDLES if x in lt]
        cand = [p for p in ALL for x in h if x in low(LEAF[p])]
        cand = [p for p in cand if p.count('/') <= 5 and not FINSEG.match(LEAF[p])]
        if cand:
            put(y, deepest(cand), 'keyed: interview subject')
            continue

    m = re.search(r'winning\s*point\s*(?:ep\.?|episode)?\s*(\d{1,2})', t, re.I)
    if m:
        n = int(m.group(1))
        hit = [p for p in WP if ep_of(p) == n]
        put(y, deepest(hit), 'keyed: Winning Point EP%d' % n if hit
            else 'ABSENT: Winning Point EP%d has no folder' % n)
        continue

    m = re.search(r'sideways\s*showdown.*?ep\.?\s*(\d{1,2})', t, re.I)
    if m:
        n = int(m.group(1))
        hit = [p for p in SS if ep_of(p) == n]
        put(y, deepest(hit), 'keyed: Sideways Showdown EP%d' % n if hit
            else 'ABSENT: Sideways Showdown EP%d has no folder' % n)
        continue

    if 'sideways showdown' in lt and 'cn vs' in lt:
        put(y, deepest([p for p in SS if 'cnvsworld' in low(p).replace(' ', '')]),
            'keyed: Sideways Showdown CN vs the World')
        continue

    m = re.search(r'set\s*review\s*part\s*(\d)', t, re.I)
    if m:
        which = 'vendetta' if 'vendetta' in lt else ('spiritforged' if 'spiritforged' in lt else '')
        hit = [p for p in SETREV if which and which in low(p)] or \
              [p for p in SETREV if re.search(r'rating|card 12', low(p))]
        put(y, deepest(hit), 'keyed: Set Review part %s %s' % (m.group(1), which),
            'Set Review folders are per set, not per part: all parts share one folder.')
        continue

    if re.search(r'first\s*40|first40', t, re.I) or ('riftbound radiance' in lt and 'deck you' in lt):
        lg = [v for k, v in LEGENDS.items() if re.search(r'\b' + re.escape(k) + r'\b', lt)]
        hit = [p for p in F40 for g in lg if g in low(LEAF[p]).replace(' ', '')]
        put(y, deepest(hit), 'keyed: First 40 legend' if hit
            else 'ABSENT: no First 40 folder for %s' % (', '.join(lg) or 'the legend in the title'))
        continue

    if re.search(r'deck\s*tech|legend tech|decktech', t, re.I):
        h = [x for x in HANDLES if x in lt]
        hit = [p for p in ALL for x in h if x in low(LEAF[p])]
        if not hit:
            lg = [v for k, v in LEGENDS.items() if re.search(r'\b' + re.escape(k) + r'\b', lt)]
            hit = [p for p in DTK for g in lg if g in low(LEAF[p])]
        put(y, deepest(hit), 'keyed: deck tech name' if hit
            else 'ABSENT: no deck tech folder for %s' % (', '.join(h) or 'any name in the title'))
        continue

    if re.search(r'SCG\s*CON', t, re.I):
        put(y, deepest(pool(r'SCG Event')), 'keyed: SCG CON Vegas',
            'One folder holds the whole event and every round VOD.')
        continue
    if 'riftlab' in lt:
        put(y, deepest(pool(r'Riftlab')), 'keyed: Riftlab Trials',
            'One folder holds the whole event.')
        continue
    if 'convergence' in lt:
        n = re.search(r'#\s*(\d)', t)
        hit = [p for p in pool(r'Convergence') if not n or '#' + n.group(1) in LEAF[p]]
        put(y, deepest(hit), 'keyed: Convergence %s' % (('#' + n.group(1)) if n else '')
            if hit else 'ABSENT: Convergence %s has no folder' % (('#' + n.group(1)) if n else ''))
        continue
    if 'star wars' in lt:
        put(y, '', 'ABSENT: Star Wars Unlimited co-stream, nothing on the drive')
        continue
    if 'riftbrawl' in lt:
        put(y, '', 'ABSENT: Riftbrawl, nothing on the drive')
        continue
    if 'laughing dragon' in lt:
        put(y, '', 'ABSENT: Laughing Dragon Expo, nothing on the drive')
        continue

    city = [v for k, v in CITIES.items() if k in lt] or \
           (['angeles'] if re.search(r'\bLA\b|los angeles', t) else [])
    if city:
        iscos = bool(re.search(r'co-?stream|national open|regional open', t, re.I))
        cand = [p for p in (COS if iscos else ALL) for c in city if c in low(p)]
        if not cand:
            cand = [p for p in ALL for c in city if c in low(p)]
        cand = [p for p in cand if p.count('/') <= 4]
        if cand and pd:
            cand.sort(key=lambda p: (abs(((FDATE[p] or dt.date(2000, 1, 1)) - pd).days),
                                     -nfiles.get(p, 0)))
        put(y, cand[0] if cand else '',
            'keyed: city %s' % city[0] if cand else 'ABSENT: no folder for %s' % ', '.join(city))
        continue

# ---- pass B: weekly long-form by date ----
EXCL = re.compile(r'2v2|set review|tier list|interview|pre-?rift|unboxing|pack opening|'
                  r'carousel|vlog|showdown', re.I)
LONG = [y for y in yt if y['id'] not in res and y['duration'] >= 2400
        and yt_date(y['published']) and not EXCL.search(y['title'])]
POOL = [p for p in WP + BB if FDATE[p] and nfiles.get(p, 0) > 0 and ep_of(p)]
cands = []
for y in LONG:
    pd = yt_date(y['published'])
    for p in POOL:
        gap = (pd - FDATE[p]).days
        if 0 <= gap <= 18:
            cands.append((gap, y['id'], p))
cands.sort()
uy, up = set(), set()
for gap, yid, p in cands:
    if yid in uy or p in up:
        continue
    uy.add(yid)
    up.add(p)
    put(next(x for x in yt if x['id'] == yid), p,
        'date-derived: weekly long-form, published %d day(s) after the shoot date' % gap,
        'The title carries no episode number. Assigned one-to-one by nearest shoot date. VERIFY before acting on it.')

# ---- pass B2: squashed-substring match ----
# Folder names run words together: JhinGutterPalace, SpiritforgedTierlist,
# 1500PackOpening, 2v2-CasBlevvsAnuCharmer. Token matching misses all of those,
# so compare squashed alphanumeric strings and look for a long shared run.
SQSTOP = set('''riftbound the and for with your you our this that from how what why
who when where every best worst first just not now new all live ep episode
turnemsideways tes video deck decks card cards
unleashed vendetta spiritforged radiance origins invasion set sets
interview interviews showdown tournament regional regionals qualifier
reaction transition costream stream streams open national finals
players player packs pack opening update rules'''.split())


def squash(s):
    return re.sub(r'[^a-z0-9]', '', low(s))


def shingles(title):
    """Word runs from the title, squashed, longest first."""
    ws = [w for w in re.split(r'[^a-z0-9]+', low(title)) if w and w not in SQSTOP]
    out = []
    for n in (4, 3, 2):
        for i in range(len(ws) - n + 1):
            s = ''.join(ws[i:i + n])
            if len(s) >= 8:
                out.append(s)
    for w in ws:
        if len(w) >= 12:        # a single word has to be really distinctive
            out.append(w)
    return out


# Resources holds the asset library. A title sharing a word with a sound-effect
# folder is not a match, so it is out of the pool entirely.
CAND = [p for p in ALL if p.count('/') <= 4 and not FINSEG.match(LEAF[p])
        and nfiles.get(p, 0) > 0 and '/Resources/' not in p + '/']
SQ = {p: squash(LEAF[p]) for p in CAND}

for y in yt:
    if y['id'] in res:
        continue
    hits = []
    for sh in shingles(y['title']):
        for p in CAND:
            if sh in SQ[p]:
                hits.append((len(sh), p, sh))
    if hits:
        hits.sort(key=lambda h: (-h[0], -nfiles.get(h[1], 0)))
        n, p, sh = hits[0]
        put(y, p, 'suggested: folder name contains "%s"' % sh,
            'Matched on a shared run of characters, not a key. CHECK THIS ONE.')

for y in yt:
    if y['id'] not in res:
        res[y['id']] = {'folder': '', 'rule': 'ABSENT: no matching folder found', 'note': ''}


def unit_of(p):
    for u in unit_sorted:
        if p == u or p.startswith(u + '/'):
            return u
    return ''


# A streamed VOD never had a final export: the published artifact IS the stream.
# Lumping those in with edited videos would invent a backlog that does not exist.
STREAMY = re.compile(
    r'co-?stream|regional open|national open|\bday ?[12]\b|\bround \d|\btop \d+\b|'
    r'grand finals|semifinals|quarterfinals|playoffs|swiss|riftlab|watch party|'
    r'warmup|LIVE\b|tournament coverage|invitational|\bexpo\b|pro-?play', re.I)


def is_stream(y):
    if y['kind'] == 'live':
        return True
    if STREAMY.search(y['title']):
        return True
    return y['duration'] >= 7200     # over two hours is a broadcast, not a cut


out = []
for y in yt:
    r = res[y['id']]
    f = r['folder']
    u = unit_of(f) if f else ''
    ff = fin_v.get(f, 0) if f else 0
    uf = fin_v.get(u, 0) if u else 0
    stream = is_stream(y)
    if not f:
        state = 'NO FOLDER on the drive'
    elif nfiles.get(f, 0) == 0:
        state = 'folder is empty'
    elif ff:
        state = 'final export present'
    elif uf:
        state = 'final export somewhere in the project, not in this folder'
    elif stream:
        state = 'stream VOD, no export expected'
    else:
        state = 'NO FINAL EXPORT (edited video)'
    out.append({**y, 'folder': f, 'rule': r['rule'], 'note': r['note'],
                'unit': u, 'target': rows.get(u, {}).get('target', ''),
                'is_stream': 'stream' if stream else 'edited',
                'files_in_folder': nfiles.get(f, 0) if f else 0,
                'finals_in_folder': ff, 'finals_in_project': uf,
                'transcripts_in_folder': fin_t.get(f, 0) if f else 0,
                'state': state})

json.dump(out, io.open('assigned.json', 'w', encoding='utf-8'))
print(Counter(o['rule'].split(':')[0] for o in out).most_common())
print()
for k, v in Counter(o['state'] for o in out).most_common():
    print('%4d  %s' % (v, k))
