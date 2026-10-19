"""Meta-breakdown stats from Rift Registry event exports.

Usage: py -I analyze.py <raw_dir> <out_json>
Reads raw/events/*.json, raw/cards.json, raw/players.json, raw/legends_index.json,
raw/cards_aliases.local.json. Read-only against the source data.
"""
import sys, os, json, math, re, collections, datetime

sys.stdout.reconfigure(encoding='utf-8')
RAW, OUT = sys.argv[1], sys.argv[2]
TODAY = datetime.date(2026, 10, 17)
SITE = 'https://riftregistry.com'

# ---------------------------------------------------------------- lookups
cards = json.load(open(os.path.join(RAW, 'cards.json'), encoding='utf-8'))
CARD = {c['cardName']: c for c in cards}
CARD_LC = {c['cardName'].lower(): c for c in cards}
ali = json.load(open(os.path.join(RAW, 'cards_aliases.local.json'), encoding='utf-8'))
ALIAS = dict(ali.get('aliases') or {})
ALIAS.update(ali.get('renames') or {})
ALIAS.update({'Trapping Ground': 'Trapping Grounds'})
UNRESOLVED = collections.Counter()


def canon(name):
    if name in CARD:
        return name
    if name in ALIAS and ALIAS[name] in CARD:
        return ALIAS[name]
    c = CARD_LC.get(name.lower())
    if c:
        return c['cardName']
    UNRESOLVED[name] += 1
    return name


def cinfo(name):
    return CARD.get(name)


players_json = json.load(open(os.path.join(RAW, 'players.json'), encoding='utf-8'))
PLAYER = {p['playerId']: p for p in players_json}
leg_idx = json.load(open(os.path.join(RAW, 'legends_index.json'), encoding='utf-8'))['legends']


def slug(name):
    s = name.lower().replace("'", '').replace('’', '')
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return s


def legend_art(name):
    s = slug(name.replace(' (Overnumbered)', ''))
    if s in leg_idx:
        return f"{SITE}/data/legends/{leg_idx[s]['file']}"
    return None


def card_urls(c):
    if not c:
        return None, None
    return f"{SITE}{c['imageUrl']}" if c.get('imageUrl') else None, c.get('imageUrlFull')


def headshot(pid):
    p = PLAYER.get(pid)
    if not p or not p.get('hasHeadshot'):
        return None
    return p.get('headshotSquare')


def wilson(w, n, z=1.96):
    if n == 0:
        return None, None
    p = w / n
    den = 1 + z * z / n
    c = (p + z * z / (2 * n)) / den
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return round(c - h, 4), round(c + h, 4)


def pct(a, b, nd=2):
    return round(100.0 * a / b, nd) if b else None


# ---------------------------------------------------------------- event meta
EVENT_META = {
    'RQ-LAX-2026': ('RQ Los Angeles', 'Los Angeles', 'US', 'rq'),
    'RQ-SIN-2026': ('RQ Singapore', 'Singapore', 'SG', 'rq'),
    'RQ-BAR-2026': ('RQ Barcelona', 'Barcelona', 'ES', 'rq'),
    'SHOWDOWN-MURCIA-2026': ('Showdown Murcia', 'Murcia', 'ES', 'showdown'),
    'SHOWDOWN-HOUSTON-2026': ('Showdown Houston', 'Houston', 'US', 'showdown'),
    'SHOWDOWN-BALTIMORE': ('Showdown Baltimore (SCG CON)', 'Baltimore', 'US', 'showdown'),
    'SHOWDOWN-LUCCA-2026': ('Showdown Lucca', 'Lucca', 'IT', 'showdown'),
    'SHOWDOWN-MILWAUKEE': ('Showdown Milwaukee', 'Milwaukee', 'US', 'showdown'),
    'SHOWDOWN-GENG': ('Gen.G LA Showdown', 'Los Angeles', 'US', 'showdown'),
    'SHOWDOWN-GERMANY': ('Showdown Germany', None, 'DE', 'showdown'),
    'SHOWDOWN-AUCKLAND': ('Showdown Auckland', 'Auckland', 'NZ', 'showdown'),
    'OTT-SHOWDOWN': ('Showdown Ottawa (F2F)', 'Ottawa', 'CA', 'showdown'),
    'LARQ-PREGIONAL': ('LA Pre-Regional Challenge (side event)', 'Los Angeles', 'US', 'side'),
    'LARQ-SUPERSATURDAY': ('LA Regional Rebound (side event)', 'Los Angeles', 'US', 'side'),
}

ev_dir = os.path.join(RAW, 'events')
ALL = {}
for fn in sorted(os.listdir(ev_dir)):
    d = json.load(open(os.path.join(ev_dir, fn), encoding='utf-8'))
    ALL[d['event']['id']] = d


def analyze_rounds(d):
    rd = d.get('rounds') or {}
    pr = rd.get('pairings_per_round') or []
    byes = rd.get('byes_per_round') or []
    counts = [len(p['matches']) for p in pr]

    def parts(m):
        if 'winner' in m:
            return m['winner']['player_id'], m['loser']['player_id']
        return m['player_a']['player_id'], m['player_b']['player_id']

    # elimination rounds: walk back from the final
    elim = []
    if counts and counts[-1] == 1 and pr[-1]['matches'][0].get('result') == 'win':
        elim = [len(pr) - 1]
        i = len(pr) - 2
        while i >= 0:
            nxt = set(x for m in pr[i + 1]['matches'] for x in parts(m))
            ms = pr[i]['matches']
            if counts[i] == 2 * counts[i + 1] and all(m.get('result') == 'win' for m in ms) \
                    and set(m['winner']['player_id'] for m in ms) == nxt:
                elim.insert(0, i)
                i -= 1
            else:
                break
        if len(elim) < 2:  # a lone 1-match round is not a top cut
            elim = []
    swiss_n = len(pr) - len(elim)
    top_size = 2 * counts[elim[0]] if elim else 0
    # day-2 cut: first swiss round (>=2) where matches drop below 55% of the previous round
    day2 = None
    for r in range(2, swiss_n):
        if counts[r - 1] > 0 and counts[r] < 0.55 * counts[r - 1]:
            day2 = r  # 0-based index
            break
    day2_players = set()
    if day2 is not None:
        for r in range(day2, swiss_n):
            for m in pr[r]['matches']:
                day2_players.update(parts(m))
            if r < len(byes):
                day2_players.update(byes[r].get('player_ids') or [])
    placement = {}
    if elim:
        fin = pr[elim[-1]]['matches'][0]
        placement[fin['winner']['player_id']] = 1
        placement[fin['loser']['player_id']] = 2
        size = 4
        for r in reversed(elim[:-1]):
            for m in pr[r]['matches']:
                placement[m['loser']['player_id']] = size
            size *= 2
    return dict(pr=pr, counts=counts, elim=elim, swiss_n=swiss_n, top_size=top_size,
                day2=day2, day2_players=day2_players, placement=placement, parts=parts,
                byes=[len(b.get('player_ids') or []) for b in byes])


FINISH = {1: 'Winner', 2: 'Finalist', 4: 'Top 4', 8: 'Top 8', 16: 'Top 16', 32: 'Top 32'}


# ---------------------------------------------------------------- per-event digest
def digest(eid):
    d = ALL[eid]
    e = d['event']
    res = [r for r in d['results']['rows']]
    decks = (d.get('decks') or {}).get('rows') or []
    R = analyze_rounds(d)
    deck_by_pid = {}
    for x in decks:
        if x.get('legend'):
            deck_by_pid[x['player_id']] = x
    res_by_pid = {r['player_id']: r for r in res}
    legend_of = {}
    for r in res:
        if r.get('legend'):
            legend_of[r['player_id']] = canon(r['legend'])
    for pid, x in deck_by_pid.items():
        legend_of.setdefault(pid, canon(x['legend']))
    # parsed decks
    parsed = []
    for pid, x in deck_by_pid.items():
        main, side, runes = collections.Counter(), collections.Counter(), collections.Counter()
        for s in x.get('sections') or []:
            tgt = {'main': main, 'sideboard': side, 'rune_pool': runes}.get(s['section'])
            if tgt is None:
                continue
            for c in s['cards']:
                tgt[canon(c['card'])] += c['qty']
        champ = canon(x['champion']) if x.get('champion') else None
        if champ:
            main[champ] += 1
        bfs = [canon(b) for b in (x.get('battlefields') or [])]
        if not bfs:
            for s in x.get('sections') or []:
                if s['section'] == 'battlefields':
                    bfs = [canon(c['card']) for c in s['cards']]
        r = res_by_pid.get(pid, {})
        parsed.append(dict(pid=pid, legend=canon(x['legend']), champion=champ, main=main, side=side,
                           runes=runes, bfs=bfs, rank=r.get('rank'), record=r.get('record'),
                           deck_name=x.get('deck_name')))
    return dict(id=eid, e=e, res=res, res_by_pid=res_by_pid, R=R, legend_of=legend_of, decks=parsed)


VENDETTA = sorted([k for k, v in ALL.items() if v['event'].get('set_format') == 'Vendetta'
                   and v['event'].get('status') == 'Completed'], key=lambda k: ALL[k]['event']['start_date'])
D = {eid: digest(eid) for eid in VENDETTA}

# ---------------------------------------------------------------- metric builders


def legend_share(digs):
    """Field share, top-cut seats, day-2 + rank-based conversion over a list of digests."""
    field = collections.Counter()
    top = {8: collections.Counter(), 16: collections.Counter(), 32: collections.Counter()}
    topN = {8: 0, 16: 0, 32: 0}
    day2 = collections.Counter()
    day2N = 0
    day2_field = collections.Counter()
    wins = collections.Counter()
    finals = collections.Counter()
    best = {}
    for g in digs:
        for x in g['decks']:
            field[x['legend']] += 1
        if g['R']['top_size']:
            for n in (8, 16, 32):
                for r in g['res']:
                    rk = r.get('rank')
                    if rk is not None and rk <= n and g['legend_of'].get(r['player_id']):
                        top[n][g['legend_of'][r['player_id']]] += 1
                        topN[n] += 1
            for pid, place in g['R']['placement'].items():
                lg = g['legend_of'].get(pid)
                if place == 1 and lg:
                    wins[lg] += 1
                if place <= 2 and lg:
                    finals[lg] += 1
                if lg:
                    best[lg] = min(best.get(lg, 99), place)
        if g['R']['day2'] is not None:
            for x in g['decks']:
                day2_field[x['legend']] += 1
            for pid in g['R']['day2_players']:
                lg = g['legend_of'].get(pid)
                if lg:
                    day2[lg] += 1
                    day2N += 1
    F = sum(field.values())
    F2 = sum(day2_field.values())
    rows = []
    for lg, n in field.most_common():
        fp = n / F
        row = dict(legend=lg, short=SHORT.get(lg, lg), count=n, pct=round(100 * fp, 2))
        for k in (8, 16, 32):
            if topN[k]:
                row[f'top{k}'] = top[k][lg]
                row[f'top{k}Pct'] = pct(top[k][lg], topN[k])
                row[f'conv{k}'] = round((top[k][lg] / topN[k]) / fp, 2) if fp else None
        if day2N:
            f2 = day2_field[lg] / F2 if F2 else 0
            row['day2'] = day2[lg]
            row['day2Pct'] = pct(day2[lg], day2N)
            row['day2Rate'] = pct(day2[lg], day2_field[lg])  # share of that legend's pilots who made day 2
            row['convDay2'] = round((day2[lg] / day2N) / f2, 2) if f2 else None
        row['wins'] = wins[lg]
        row['finals'] = finals[lg]
        row['bestFinish'] = FINISH.get(best.get(lg)) if lg in best else None
        rows.append(row)
    meta = dict(decks=F, topSeats={f'top{k}': topN[k] for k in topN}, day2Decks=day2N)
    return rows, meta


def winrates(digs, swiss_only=True):
    W = collections.defaultdict(lambda: [0, 0, 0])
    M = collections.defaultdict(lambda: [0, 0, 0])
    mirrors = 0
    unknown = 0
    for g in digs:
        R = g['R']
        rng = range(R['swiss_n']) if swiss_only else range(len(R['pr']))
        lo = g['legend_of']
        for r in rng:
            for m in R['pr'][r]['matches']:
                a, b = R['parts'](m)
                la, lb = lo.get(a), lo.get(b)
                if not la or not lb:
                    unknown += 1
                    continue
                if la == lb:
                    mirrors += 1
                    continue
                if m.get('result') == 'win':
                    W[la][0] += 1; W[lb][1] += 1
                    M[(la, lb)][0] += 1; M[(lb, la)][1] += 1
                else:
                    W[la][2] += 1; W[lb][2] += 1
                    M[(la, lb)][2] += 1; M[(lb, la)][2] += 1
    rows = []
    for lg, (w, l, dd) in W.items():
        n = w + l + dd
        lo_, hi_ = wilson(w, w + l)
        rows.append(dict(legend=lg, short=SHORT.get(lg, lg), w=w, l=l, d=dd, matches=n,
                         winRate=pct(w, w + l), winRateInclDraws=pct(w, n), ci95=[pct(lo_, 1) if lo_ is not None else None, pct(hi_, 1) if hi_ is not None else None]))
    rows.sort(key=lambda r: -r['matches'])
    return rows, M, dict(mirrorsExcluded=mirrors, unknownLegendExcluded=unknown)


def matrix(M, legends):
    cells = []
    for a in legends:
        row = []
        for b in legends:
            if a == b:
                row.append(None)
                continue
            w, l, dd = M.get((a, b), [0, 0, 0])
            row.append(dict(w=w, l=l, d=dd, n=w + l + dd, wr=pct(w, w + l, 1)))
        cells.append(row)
    return dict(legends=legends, short=[SHORT.get(x, x) for x in legends], rowVsCol='cell = row legend win% vs column legend (draws excluded from %; n includes draws)', cells=cells)


def card_row(name):
    c = cinfo(name)
    th, full = card_urls(c)
    return dict(card=name, cardId=c['cardId'] if c else None, type=c['type'] if c else None,
                energy=c['energy'] if c else None, domains=c['domains'] if c else None, imageUrl=th, imageUrlFull=full)


def card_table(decks):
    N = len(decks)
    mainD, sideD, anyD = collections.Counter(), collections.Counter(), collections.Counter()
    mainC, sideC = collections.Counter(), collections.Counter()
    for x in decks:
        for k, q in x['main'].items():
            mainD[k] += 1; mainC[k] += q
        for k, q in x['side'].items():
            sideD[k] += 1; sideC[k] += q
        for k in set(x['main']) | set(x['side']):
            anyD[k] += 1
    rows = []
    for k in anyD:
        r = card_row(k)
        r.update(decksMain=mainD[k], inclusionMainPct=pct(mainD[k], N), avgCopiesMain=round(mainC[k] / mainD[k], 2) if mainD[k] else None,
                 totalCopiesMain=mainC[k], decksSide=sideD[k], inclusionSidePct=pct(sideD[k], N),
                 avgCopiesSide=round(sideC[k] / sideD[k], 2) if sideD[k] else None, totalCopiesSide=sideC[k],
                 decksAny=anyD[k], inclusionAnyPct=pct(anyD[k], N))
        rows.append(r)
    rows.sort(key=lambda r: (-r['decksMain'], -r['decksAny']))
    return rows, N


def legend_cards(decks, legends, min_lists=10):
    by = collections.defaultdict(list)
    for x in decks:
        by[x['legend']].append(x)
    out = {}
    for lg in legends:
        L = by.get(lg) or []
        if len(L) < min_lists:
            continue
        rows, N = card_table(L)
        core = [dict(card=r['card'], cardId=r['cardId'], pct=r['inclusionMainPct'], avgCopies=r['avgCopiesMain'], imageUrl=r['imageUrl']) for r in rows if r['inclusionMainPct'] >= 80]
        flex = [dict(card=r['card'], cardId=r['cardId'], pct=r['inclusionMainPct'], avgCopies=r['avgCopiesMain'], imageUrl=r['imageUrl']) for r in rows if 10 <= r['inclusionMainPct'] <= 50]
        side = sorted(rows, key=lambda r: -r['decksSide'])[:10]
        side = [dict(card=r['card'], cardId=r['cardId'], sidePct=r['inclusionSidePct'], avgCopiesSide=r['avgCopiesSide']) for r in side if r['decksSide']]
        champs = collections.Counter(x['champion'] for x in L)
        out[lg] = dict(legend=lg, short=SHORT.get(lg, lg), lists=N, core=core, flex=flex, topSideboard=side,
                       champion=[dict(card=k, cardId=(cinfo(k) or {}).get('cardId'), count=v, pct=pct(v, N)) for k, v in champs.most_common()])
    return out


def battlefields(decks, legends):
    N = len(decks)
    ov = collections.Counter()
    per = collections.defaultdict(collections.Counter)
    pn = collections.Counter()
    trio = collections.defaultdict(collections.Counter)
    for x in decks:
        pn[x['legend']] += 1
        for b in set(x['bfs']):
            ov[b] += 1
            per[x['legend']][b] += 1
        trio[x['legend']][' / '.join(sorted(x['bfs']))] += 1
    overall = []
    for b, n in ov.most_common():
        r = card_row(b)
        r.update(decks=n, pct=pct(n, N))
        overall.append(r)
    perL = {}
    for lg in legends:
        if pn[lg] < 10:
            continue
        perL[lg] = dict(lists=pn[lg], top=[dict(battlefield=b, cardId=(cinfo(b) or {}).get('cardId'), decks=n, pct=pct(n, pn[lg])) for b, n in per[lg].most_common(6)],
                        commonTrios=[dict(trio=t, decks=n, pct=pct(n, pn[lg])) for t, n in trio[lg].most_common(3)])
    return dict(decks=N, overall=overall, perLegend=perL)


def runes(decks, legends):
    by = collections.defaultdict(list)
    for x in decks:
        by[x['legend']].append(x)
    out = {}
    for lg in legends:
        L = by.get(lg) or []
        if len(L) < 10:
            continue
        tot = collections.Counter()
        splits = collections.Counter()
        for x in L:
            tot.update(x['runes'])
            splits[' / '.join(f"{q} {k.replace(' Rune', '')}" for k, q in sorted(x['runes'].items(), key=lambda kv: (-kv[1], kv[0])))] += 1
        out[lg] = dict(lists=len(L), avg={k: round(v / len(L), 2) for k, v in tot.most_common()},
                       commonSplits=[dict(split=s, decks=n, pct=pct(n, len(L))) for s, n in splits.most_common(4)])
    return out


def ctype(name):
    c = cinfo(name)
    t = (c or {}).get('type') or ''
    if 'Unit' in t:
        return 'units'
    if 'Spell' in t:
        return 'spells'
    if 'Gear' in t:
        return 'gear'
    return 'other'


def deck_stats(decks, legends):
    by = collections.defaultdict(list)
    for x in decks:
        by[x['legend']].append(x)
    out = {}
    for lg in legends:
        L = by.get(lg) or []
        if len(L) < 10:
            continue
        t = collections.Counter()
        sig = 0
        curve = collections.Counter()
        en_sum = en_n = 0
        for x in L:
            for k, q in x['main'].items():
                t[ctype(k)] += q
                c = cinfo(k)
                if c and 'Signature' in (c.get('type') or ''):
                    sig += q
                e = (c or {}).get('energy')
                if e is not None:
                    curve[min(e, 7)] += q
                    en_sum += e * q
                    en_n += q
        n = len(L)
        out[lg] = dict(lists=n, avgMainSize=round(sum(sum(x['main'].values()) for x in L) / n, 2),
                       units=round(t['units'] / n, 2), spells=round(t['spells'] / n, 2), gear=round(t['gear'] / n, 2),
                       other=round(t['other'] / n, 2), signatureCards=round(sig / n, 2),
                       curve={('7+' if k == 7 else str(k)): round(curve[k] / n, 2) for k in range(8)},
                       avgEnergy=round(en_sum / en_n, 2) if en_n else None)
    return out


def spikes(now_decks, prev_decks, min_now=5, top=15):
    a, Na = card_table(now_decks)
    b, Nb = card_table(prev_decks)
    bm = {r['card']: r for r in b}
    am = {r['card']: r for r in a}
    rows = []
    for name in set(am) | set(bm):
        ra, rb = am.get(name), bm.get(name)
        pa = ra['inclusionMainPct'] if ra else 0.0
        pb = rb['inclusionMainPct'] if rb else 0.0
        da = ra['decksMain'] if ra else 0
        db = rb['decksMain'] if rb else 0
        info = card_row(name)
        rows.append(dict(card=name, cardId=info['cardId'], type=info['type'], imageUrl=info['imageUrl'],
                         nowPct=pa, prevPct=pb, deltaPP=round(pa - pb, 2), nowDecks=da, prevDecks=db,
                         ratio=round(pa / pb, 2) if pb else None))
    risers = sorted([r for r in rows if r['nowDecks'] >= min_now], key=lambda r: -r['deltaPP'])[:top]
    fallers = sorted([r for r in rows if r['prevDecks'] >= min_now], key=lambda r: r['deltaPP'])[:top]
    new = sorted([r for r in rows if r['prevDecks'] == 0 and r['nowDecks'] >= min_now], key=lambda r: -r['nowDecks'])[:top]
    return dict(nowDecks=Na, prevDecks=Nb, risers=risers, fallers=fallers, new=new)


def within_legend_spikes(now_decks, prev_decks, legends, min_lists=30, min_delta=15):
    out = {}
    for lg in legends:
        A = [x for x in now_decks if x['legend'] == lg]
        B = [x for x in prev_decks if x['legend'] == lg]
        if len(A) < min_lists or len(B) < min_lists:
            continue
        s = spikes(A, B, min_now=3, top=40)
        out[lg] = dict(listsNow=len(A), listsPrev=len(B),
                       up=[r for r in s['risers'] if r['deltaPP'] >= min_delta][:8],
                       down=[r for r in s['fallers'] if r['deltaPP'] <= -min_delta][:8])
    return out


def top_cut_players(g):
    R = g['R']
    rows = []
    limit = max(R['top_size'], 8) if R['top_size'] else 8
    for r in sorted([r for r in g['res'] if r.get('rank') is not None], key=lambda r: r['rank'])[:limit]:
        pid = r['player_id']
        place = R['placement'].get(pid)
        rows.append(dict(rank=r['rank'], finish=FINISH.get(place) if place else (f"{r['record']} (no top cut)" if not R['top_size'] else None),
                         playerId=pid, tag=r.get('tag'), name=r.get('player_name'), record=r.get('record'),
                         legend=g['legend_of'].get(pid), short=SHORT.get(g['legend_of'].get(pid)), deckName=r.get('deck_name'),
                         headshot=headshot(pid)))
    return rows


def decklist(g, pid):
    x = next((x for x in g['decks'] if x['pid'] == pid), None)
    if not x:
        return None
    r = g['res_by_pid'].get(pid, {})

    def lst(cn):
        return [dict(card=k, cardId=(cinfo(k) or {}).get('cardId'), qty=q, type=(cinfo(k) or {}).get('type'),
                     energy=(cinfo(k) or {}).get('energy')) for k, q in sorted(cn.items(), key=lambda kv: (((cinfo(kv[0]) or {}).get('energy') or 0), kv[0]))]
    return dict(playerId=pid, tag=r.get('tag'), name=r.get('player_name'), record=r.get('record'), rank=r.get('rank'),
                legend=x['legend'], champion=x['champion'], deckName=x['deck_name'], battlefields=x['bfs'],
                runes=[dict(card=k, qty=q) for k, q in x['runes'].most_common()], main=lst(x['main']), sideboard=lst(x['side']),
                mainCount=sum(x['main'].values()), sideCount=sum(x['side'].values()))


# ---------------------------------------------------------------- legend name shortening
all_legends = collections.Counter()
for g in D.values():
    for x in g['decks']:
        all_legends[x['legend']] += 1
champ_names = collections.Counter(l.split(',')[0] for l in all_legends)
SHORT = {}
for l in all_legends:
    head = l.split(',')[0]
    SHORT[l] = head if champ_names[head] == 1 else f"{head} ({l.split(', ', 1)[1]})"

LEGENDS = {}
for l in all_legends:
    c = cinfo(l)
    th, full = card_urls(c)
    LEGENDS[l] = dict(legend=l, short=SHORT[l], cardId=c['cardId'] if c else None, domains=c['domains'] if c else None,
                      cardImageUrl=th, cardImageUrlFull=full, artUrl=legend_art(l))

# ---------------------------------------------------------------- windows
def d_of(eid):
    return datetime.date.fromisoformat(ALL[eid]['event']['start_date'])


TOPCUT = [e for e in VENDETTA if D[e]['R']['top_size']]
SIDE = [e for e in VENDETTA if not D[e]['R']['top_size']]
last30_from = TODAY - datetime.timedelta(days=30)
prior30_from = TODAY - datetime.timedelta(days=60)
LAST30 = [e for e in TOPCUT if d_of(e) >= last30_from]
LAST30_SIDE = [e for e in VENDETTA if d_of(e) >= last30_from]
PRIOR30 = [e for e in TOPCUT if prior30_from <= d_of(e) < last30_from]
FEATURED = sorted(TOPCUT, key=d_of, reverse=True)[:3]
TREND = sorted(TOPCUT, key=d_of)[-6:]
SINCE_SEP = [e for e in VENDETTA if d_of(e) >= datetime.date(2026, 9, 1)]


def decks_of(ids):
    return [x for e in ids for x in D[e]['decks']]


# ---------------------------------------------------------------- coverage (all event files)
coverage = []
for eid, d in sorted(ALL.items(), key=lambda kv: kv[1]['event']['start_date'], reverse=True):
    e = d['event']
    res = (d.get('results') or {}).get('rows') or []
    decks = (d.get('decks') or {}).get('rows') or []
    R = analyze_rounds(d) if d.get('rounds') else None
    coverage.append(dict(
        id=eid, name=e.get('name'), date=e.get('start_date'), setFormat=e.get('set_format'), status=e.get('status'),
        tier=(e.get('provenance') or {}).get('tier'), players=e.get('total_players'), standingsRows=len(res),
        decklists=len(decks), decklistPct=pct(len(decks), len(res)) if res else None,
        decklistSections=sorted(set(s['section'] for x in decks for s in x.get('sections') or [])),
        roundsTotal=(d.get('rounds') or {}).get('total_rounds'), swissRounds=R['swiss_n'] if R else None,
        topCut=R['top_size'] if R else None, day2StartRound=(R['day2'] + 1) if R and R['day2'] is not None else None,
        pairingsRecorded=sum(R['counts']) if R else 0, matchesPerRound=R['counts'] if R else [],
        round1ByesRecorded=R['byes'][0] if R and R['byes'] else None,
        hasPairings=bool(R and sum(R['counts'])), generated=(d.get('_format') or {}).get('generated'),
        source=(d.get('_format') or {}).get('source')))

# ---------------------------------------------------------------- events list
events = []
for eid in VENDETTA:
    g = D[eid]
    e = g['e']
    short, city, country, kind = EVENT_META.get(eid, (e.get('name'), e.get('city'), e.get('country'), 'other'))
    R = g['R']
    win = next((p for p, v in R['placement'].items() if v == 1), None)
    fin = next((p for p, v in R['placement'].items() if v == 2), None)

    def pinfo(pid):
        if pid is None:
            return None
        r = g['res_by_pid'].get(pid, {})
        lg = g['legend_of'].get(pid)
        return dict(playerId=pid, tag=r.get('tag'), name=r.get('player_name'), record=r.get('record'), legend=lg,
                    short=SHORT.get(lg), headshot=headshot(pid), legendArt=LEGENDS.get(lg, {}).get('artUrl'))
    events.append(dict(id=eid, name=e.get('name'), short=short, date=e.get('start_date'), endDate=e.get('end_date'),
                       city=city, country=country, kind=kind, tier=(e.get('provenance') or {}).get('tier'),
                       setFormat=e.get('set_format'), players=e.get('total_players'), decklists=len(g['decks']),
                       prizePool=e.get('prize_pool'),
                       swissRounds=R['swiss_n'], topCut=R['top_size'], day2Players=len(R['day2_players']) or None,
                       winner=pinfo(win), finalist=pinfo(fin),
                       inLast30=eid in LAST30_SIDE, featured=eid in FEATURED))

# ---------------------------------------------------------------- per-event blocks
legendShareBy, topcutBy, winBy, cardsBy, bfBy, runesBy, statsBy, legendCardsBy, spikesBy, decklistsBy, matchupsBy = ({} for _ in range(11))
prev_topcut = {TOPCUT[i]: TOPCUT[i - 1] for i in range(1, len(TOPCUT))}
for eid in VENDETTA:
    g = D[eid]
    ls, lmeta = legend_share([g])
    legendShareBy[eid] = dict(meta=lmeta, rows=ls)
    topcutBy[eid] = dict(size=g['R']['top_size'], players=top_cut_players(g),
                         legendCounts=[dict(legend=r['legend'], short=r['short'], top8=r.get('top8', 0)) for r in ls if r.get('top8')])
    wr, M, wmeta = winrates([g])
    winBy[eid] = dict(meta=wmeta, rows=wr)
    top_legs = [r['legend'] for r in ls[:10]]
    if eid in FEATURED or eid in SINCE_SEP:
        matchupsBy[eid] = matrix(M, [r['legend'] for r in ls[:8]])
    ct, N = card_table(g['decks'])
    cardsBy[eid] = dict(decks=N, top25=ct[:25], table=[r for r in ct if r['inclusionAnyPct'] >= 1.0][:150],
                        sideboardTop15=sorted(ct, key=lambda r: -r['decksSide'])[:15])
    bfBy[eid] = battlefields(g['decks'], top_legs)
    runesBy[eid] = runes(g['decks'], top_legs)
    statsBy[eid] = deck_stats(g['decks'], top_legs)
    legendCardsBy[eid] = legend_cards(g['decks'], top_legs)
    if eid in prev_topcut and eid in TOPCUT:
        s = spikes(g['decks'], D[prev_topcut[eid]]['decks'])
        s['vsEvent'] = prev_topcut[eid]
        spikesBy[eid] = s
    win = next((p for p, v in g['R']['placement'].items() if v == 1), None)
    fin = next((p for p, v in g['R']['placement'].items() if v == 2), None)
    if win:
        decklistsBy[eid] = dict(winner=decklist(g, win), finalist=decklist(g, fin))

# ---------------------------------------------------------------- aggregates
agg = {}
for key, ids in (('last30', LAST30), ('prior30', PRIOR30)):
    digs = [D[e] for e in ids]
    ls, lmeta = legend_share(digs)
    wr, M, wmeta = winrates(digs)
    decks = decks_of(ids)
    top_legs = [r['legend'] for r in ls[:10]]
    ct, N = card_table(decks)
    agg[key] = dict(events=ids, legendShare=dict(meta=lmeta, rows=ls), winrates=dict(meta=wmeta, rows=wr),
                    matchups=matrix(M, [r['legend'] for r in ls[:10]]),
                    cards=dict(decks=N, top25=ct[:25], table=[r for r in ct if r['inclusionAnyPct'] >= 1.0][:200],
                               sideboardTop15=sorted(ct, key=lambda r: -r['decksSide'])[:15]),
                    legendCards=legend_cards(decks, top_legs), battlefields=battlefields(decks, top_legs),
                    runes=runes(decks, top_legs), deckStats=deck_stats(decks, top_legs))
ls_side, lmeta_side = legend_share([D[e] for e in LAST30_SIDE])
agg['last30InclSideEvents'] = dict(events=LAST30_SIDE, legendShare=dict(meta=lmeta_side, rows=ls_side))
agg['last30']['spikesVsPrior30'] = spikes(decks_of(LAST30), decks_of(PRIOR30), min_now=10, top=20)
top_legs30 = [r['legend'] for r in agg['last30']['legendShare']['rows'][:10]]
agg['last30']['withinLegendShiftsVsPrior30'] = within_legend_spikes(decks_of(LAST30), decks_of(PRIOR30), top_legs30)
# vendetta season aggregate (all top-cut Vendetta events)
season_ls, season_meta = legend_share([D[e] for e in TOPCUT])
season_wr, season_M, season_wmeta = winrates([D[e] for e in TOPCUT])
agg['vendettaSeason'] = dict(events=TOPCUT, legendShare=dict(meta=season_meta, rows=season_ls),
                             winrates=dict(meta=season_wmeta, rows=season_wr),
                             matchups=matrix(season_M, [r['legend'] for r in season_ls[:12]]))

# ---------------------------------------------------------------- trends
def trend_block(ids):
    per = {e: {r['legend']: r for r in legend_share([D[e]])[0]} for e in ids}
    tot_field = collections.Counter()
    for e in ids:
        for lg, r in per[e].items():
            tot_field[lg] += r['count']
    seats = collections.Counter(); wins = collections.Counter(); finals = collections.Counter(); top4 = collections.Counter()
    for e in ids:
        g = D[e]
        for pid, place in g['R']['placement'].items():
            lg = g['legend_of'].get(pid)
            if not lg:
                continue
            if place <= 8:
                seats[lg] += 1
            if place <= 4:
                top4[lg] += 1
            if place <= 2:
                finals[lg] += 1
            if place == 1:
                wins[lg] += 1
    total_seats = sum(seats.values())
    legs = [l for l, _ in tot_field.most_common(12)]
    for l in seats:
        if l not in legs:
            legs.append(l)
    series = []
    F = sum(tot_field.values())
    for l in legs:
        series.append(dict(legend=l, short=SHORT.get(l, l), artUrl=LEGENDS.get(l, {}).get('artUrl'),
                           fieldPct=[per[e].get(l, {}).get('pct', 0.0) for e in ids],
                           fieldCount=[per[e].get(l, {}).get('count', 0) for e in ids],
                           top8PerEvent=[sum(1 for pid, pl in D[e]['R']['placement'].items() if pl <= 8 and D[e]['legend_of'].get(pid) == l) for e in ids],
                           top8Seats=seats[l], top4=top4[l], finals=finals[l], wins=wins[l],
                           windowFieldPct=pct(tot_field[l], F), top8SeatPct=pct(seats[l], total_seats),
                           seatConversion=round((seats[l] / total_seats) / (tot_field[l] / F), 2) if tot_field[l] and total_seats else None))
    return dict(events=ids, eventShort=[EVENT_META.get(e, (e,))[0] for e in ids], dates=[ALL[e]['event']['start_date'] for e in ids],
                totalTop8Seats=total_seats, series=series)


trends = dict(last6=trend_block(TREND), vendettaSeason=trend_block(TOPCUT))

# ---------------------------------------------------------------- players
def repeaters(ids, cutoff_rank=None):
    hits = collections.defaultdict(list)
    for e in ids:
        g = D[e]
        if cutoff_rank is None:
            for pid, place in g['R']['placement'].items():
                if place <= 8:
                    r = g['res_by_pid'].get(pid, {})
                    hits[pid].append(dict(event=e, short=EVENT_META.get(e, (e,))[0], finish=FINISH[place], rank=r.get('rank'),
                                          record=r.get('record'), legend=g['legend_of'].get(pid)))
        else:
            for r in g['res']:
                if r.get('rank') is not None and r['rank'] <= cutoff_rank:
                    hits[r['player_id']].append(dict(event=e, short=EVENT_META.get(e, (e,))[0], rank=r['rank'], record=r.get('record'),
                                                     legend=g['legend_of'].get(r['player_id'])))
    out = []
    for pid, h in hits.items():
        if len(h) < 2:
            continue
        p = PLAYER.get(pid, {})
        last = None
        for e in ids:
            if pid in D[e]['res_by_pid']:
                last = D[e]['res_by_pid'][pid]
        out.append(dict(playerId=pid, tag=(last or {}).get('tag'), name=(last or {}).get('player_name'),
                        headshot=headshot(pid), count=len(h), events=h))
    out.sort(key=lambda r: (-r['count'], min(x.get('rank') or 99 for x in r['events'])))
    return out


players = dict(
    repeatTop8VendettaSeason=repeaters(TOPCUT),
    repeatTop32VendettaSeason=repeaters(TOPCUT, cutoff_rank=32)[:40],
    repeatTop8Last6=repeaters(TREND),
    topCutByEvent={e: topcutBy[e]['players'] for e in VENDETTA},
)


# ---------------------------------------------------------------- chart-ready arrays
def art(l):
    return LEGENDS.get(l, {}).get('artUrl')


latest = FEATURED[0]
charts = dict(
    note='Small, flat arrays for mockups. Full detail lives in the sections below.',
    legendShareLatest=dict(event=latest, rows=[dict(legend=r['legend'], short=r['short'], count=r['count'], pct=r['pct'], top8=r.get('top8'), artUrl=art(r['legend'])) for r in legendShareBy[latest]['rows'][:12]]),
    legendShareLast30=[dict(legend=r['legend'], short=r['short'], count=r['count'], pct=r['pct'], top8=r.get('top8'), top32=r.get('top32'), conv32=r.get('conv32'), artUrl=art(r['legend'])) for r in agg['last30']['legendShare']['rows'][:12]],
    fieldShareTrendLast6=dict(events=trends['last6']['eventShort'], dates=trends['last6']['dates'],
                              banMarker=dict(after='SHOWDOWN-LUCCA-2026', label='Stacked Deck + Ekko, Recurrent banned (effective 2026-09-18)'),
                              series=[dict(short=r['short'], legend=r['legend'], values=r['fieldPct'], artUrl=r['artUrl']) for r in trends['last6']['series'][:8]]),
    top8SeatsLast6=[dict(short=r['short'], legend=r['legend'], seats=r['top8Seats'], of=trends['last6']['totalTop8Seats'], finals=r['finals'], wins=r['wins'], artUrl=r['artUrl']) for r in sorted(trends['last6']['series'], key=lambda r: -r['top8Seats']) if r['top8Seats']],
    top8SeatsVendettaSeason=[dict(short=r['short'], legend=r['legend'], seats=r['top8Seats'], of=trends['vendettaSeason']['totalTop8Seats'], top4=r['top4'], finals=r['finals'], wins=r['wins'], fieldPct=r['windowFieldPct'], artUrl=r['artUrl']) for r in sorted(trends['vendettaSeason']['series'], key=lambda r: -r['top8Seats']) if r['top8Seats']],
    swissWinRateLast30=[dict(short=r['short'], legend=r['legend'], winRate=r['winRate'], matches=r['matches'], ci95=r['ci95'], artUrl=art(r['legend'])) for r in sorted([r for r in agg['last30']['winrates']['rows'] if r['matches'] >= 300], key=lambda r: -r['winRate'])],
    topCardsLast30=[dict(card=r['card'], cardId=r['cardId'], type=r['type'], pct=r['inclusionMainPct'], avgCopies=r['avgCopiesMain'], imageUrl=r['imageUrl'], imageUrlFull=r['imageUrlFull']) for r in agg['last30']['cards']['top25']],
    battlefieldsLast30=[dict(card=r['card'], cardId=r['cardId'], pct=r['pct'], decks=r['decks'], imageUrl=r['imageUrl'], imageUrlFull=r['imageUrlFull']) for r in agg['last30']['battlefields']['overall'][:12]],
    winnersVendettaSeason=[dict(event=e['short'], date=e['date'], winner=(e['winner'] or {}).get('tag'), winnerLegend=(e['winner'] or {}).get('short'), finalistLegend=(e['finalist'] or {}).get('short'), players=e['players']) for e in events if e['winner']],
)

# ---------------------------------------------------------------- output
out = dict(
    meta=dict(generated=datetime.datetime.now().isoformat(timespec='seconds'), today=str(TODAY),
              source='Rift Registry static JSON (https://riftregistry.com/data/events/), live pull 2026-10-17; identical to local Working Files/data event files',
              liveIndexGenerated=json.load(open(os.path.join(RAW, '_index.json'), encoding='utf-8'))['_format']['generated'],
              attribution='Data: Rift Registry (riftregistry.com)',
              definitions=dict(
                  fieldShare='decks registered with that legend / all registered decklists at the event',
                  topCut='single-elimination bracket detected from pairings (RQs and most Showdowns: top 8; Houston: top 16). top16/top32 = final standings rank <= N',
                  conversion='(legend share of top-N seats) / (legend share of field); 1.0 = par',
                  day2='players appearing in any Swiss round after the day-2 cut (rounds with <55% of prior round matches); day2Rate = % of that legend\'s pilots who made day 2',
                  winRate='Swiss rounds only, mirror matches and matches vs players without a registered list excluded; winRate = W/(W+L) (draws excluded), winRateInclDraws = W/(W+L+D); ci95 = Wilson interval on W/(W+L)',
                  cardInclusion='main deck counted as the 39 listed cards + the chosen champion (40); inclusionMainPct = % of decklists with >=1 copy in main; avgCopiesMain = mean copies among decks that play it',
                  coreFlex='core = in >=80% of that legend\'s lists (main); flex = in 10-50%',
                  spikes='deltaPP = change in main-deck inclusion % (percentage points) vs the comparison sample; new = 0 lists in the comparison sample'),
              windows=dict(last30=dict(**{"from": str(last30_from)}, to=str(TODAY), events=LAST30, sideEventsAlsoInRange=[e for e in LAST30_SIDE if e not in LAST30]),
                           prior30=dict(**{"from": str(prior30_from)}, to=str(last30_from - datetime.timedelta(days=1)), events=PRIOR30),
                           trendLast6=TREND, vendettaSeasonTopCutEvents=TOPCUT, featured=FEATURED),
              unresolvedCardNames=dict(UNRESOLVED)),
    charts=charts,
    coverage=coverage,
    events=events,
    featured=FEATURED,
    legends=LEGENDS,
    legendShare=dict(byEvent=legendShareBy, last30=agg['last30']['legendShare'], last30InclSideEvents=agg['last30InclSideEvents']['legendShare'],
                     prior30=agg['prior30']['legendShare'], vendettaSeason=agg['vendettaSeason']['legendShare']),
    topcut=topcutBy,
    conversion=dict(note='same rows as legendShare; sorted by conv8 with >= 1% field share',
                    byEvent={e: sorted([dict(legend=r['legend'], short=r['short'], fieldPct=r['pct'], top8=r.get('top8'), conv8=r.get('conv8'), top32=r.get('top32'), conv32=r.get('conv32'), day2Rate=r.get('day2Rate'), convDay2=r.get('convDay2')) for r in legendShareBy[e]['rows'] if r['pct'] >= 1.0 and r.get('conv8') is not None], key=lambda r: -(r['conv32'] or 0)) for e in TOPCUT},
                    last30=sorted([dict(legend=r['legend'], short=r['short'], fieldPct=r['pct'], top8=r.get('top8'), conv8=r.get('conv8'), top32=r.get('top32'), conv32=r.get('conv32'), day2Rate=r.get('day2Rate'), convDay2=r.get('convDay2')) for r in agg['last30']['legendShare']['rows'] if r['pct'] >= 1.0], key=lambda r: -(r['conv32'] or 0))),
    winrates=dict(byEvent=winBy, last30=agg['last30']['winrates'], prior30=agg['prior30']['winrates'], vendettaSeason=agg['vendettaSeason']['winrates']),
    matchups=dict(available=True, note='Legend-vs-legend from Swiss pairings (winner/loser per match, no game scores). Small cells are noisy: check n.',
                  last30=agg['last30']['matchups'], prior30=agg['prior30']['matchups'], vendettaSeason=agg['vendettaSeason']['matchups'], byEvent=matchupsBy),
    cards=dict(byEvent=cardsBy, last30=agg['last30']['cards'], prior30=agg['prior30']['cards'],
               legendCoreFlex=dict(byEvent=legendCardsBy, last30=agg['last30']['legendCards']),
               spikes=dict(byEventVsPreviousEvent=spikesBy, last30VsPrior30=agg['last30']['spikesVsPrior30'],
                           withinLegendLast30VsPrior30=agg['last30']['withinLegendShiftsVsPrior30'])),
    battlefields=dict(byEvent=bfBy, last30=agg['last30']['battlefields']),
    runes=dict(byEvent=runesBy, last30=agg['last30']['runes']),
    deckStats=dict(byEvent=statsBy, last30=agg['last30']['deckStats']),
    trends=trends,
    players=players,
    decklists=decklistsBy,
)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print('wrote', OUT, os.path.getsize(OUT))
print('VENDETTA', VENDETTA)
print('TOPCUT', TOPCUT)
print('LAST30', LAST30, 'PRIOR30', PRIOR30, 'FEATURED', FEATURED, 'TREND', TREND)
print('unresolved', UNRESOLVED.most_common())
