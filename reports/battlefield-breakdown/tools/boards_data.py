"""Print compact per-board data for the BB mockups, with canvas blob urls.

    py -I boards_data.py <bb-stats.json> <blobs.txt> <raw dir> <board>
"""
import json
import os
import sys
from collections import Counter, defaultdict

stats = json.load(open(sys.argv[1], encoding='utf-8'))
blobs = {}
for line in open(sys.argv[2], encoding='utf-8'):
    parts = line.split()
    if len(parts) == 2:
        blobs[parts[0].replace('.webp', '').replace('.jpg', '').replace('.png', '')] = '/_blob/' + parts[1]
raw = sys.argv[3]
board = sys.argv[4]
L = stats['legends']
short_to = {v['short']: v for v in L.values()}


def por(legend):
    v = L.get(legend) or short_to.get(legend)
    if not v:
        return None
    return blobs.get('leg-' + v['cardId'])


def card(cid):
    return blobs.get('card-' + cid) or blobs.get('bf-' + cid)


def out(x):
    print(json.dumps(x, ensure_ascii=False))


def short(legend):
    v = L.get(legend)
    return v['short'] if v else legend


if board == 'missing':
    need = set()
    for ev, tc in stats['topcut'].items():
        for p in tc['players'][:8]:
            need.add(p['legend'])
    for r in stats['charts']['legendShareLatest']['rows']:
        need.add(r['legend'])
    for r in stats['legendShare']['byEvent']['RQ-LAX-2026']['rows'][:14]:
        need.add(r['legend'])
    for n in sorted(need):
        if not por(n):
            v = L.get(n)
            print('MISSING', n, v and v['cardId'], v and v['artUrl'])

if board == 'top8':
    tc = stats['topcut']['SHOWDOWN-MURCIA-2026']
    out([{'rank': p['rank'], 'finish': p['finish'], 'tag': p['tag'], 'record': p['record'],
          'legend': p['legend'], 'por': por(p['legend'])} for p in tc['players']])

if board == 'deck':
    w = stats['decklists']['SHOWDOWN-MURCIA-2026']['winner']
    # How common each of the winner's cards is among Kennen lists, last 30 days.
    evs = ['SHOWDOWN-HOUSTON-2026', 'RQ-LAX-2026', 'SHOWDOWN-MURCIA-2026']
    lists = []
    for e in evs:
        doc = json.load(open(os.path.join(raw, 'events', e + '.json'), encoding='utf-8'))
        rows = doc['decks']['rows'] if isinstance(doc['decks'], dict) else doc['decks']
        for r in rows:
            if (r.get('legend') or '').startswith('Kennen'):
                lists.append(r)
    n = len(lists)

    def names(sec):
        s = set()
        for c in sec or []:
            s.add(c.get('card') or c.get('name') or c.get('cardName'))
        return s
    inc = Counter()
    for r in lists:
        main = [c for sec in r.get('sections', []) if sec['section'] == 'main' for c in sec['cards']]
        for nm in names(main):
            inc[nm] += 1
        if r.get('champion'):
            inc[r['champion']] += 1
    print('kennen lists', n)
    types = Counter()
    for c in w['main']:
        types[c['type']] += c['qty']
    out(dict(types))
    out([{'n': c['card'], 'q': c['qty'], 'e': c['energy'], 't': c['type'], 'img': card(c['cardId']),
          'pct': round(100 * inc[c['card']] / n) if n else None} for c in w['main']])
    out([{'n': c['card'], 'q': c['qty'], 'img': card(c['cardId'])} for c in w['sideboard']])
    out(w['battlefields'])
    out(w['runes'])

if board == 'event':
    ev = [e for e in stats['events'] if e['id'] == 'SHOWDOWN-MURCIA-2026'][0]
    out(ev)
    be = stats['legendShare']['byEvent']['SHOWDOWN-MURCIA-2026']
    print('legends in field', len(be['rows']))
    out(be['meta'])
    wr = stats['winrates']['byEvent']['SHOWDOWN-MURCIA-2026']
    out((wr if isinstance(wr, list) else wr.get('rows', wr))[:5])

if board == 'conv':
    be = stats['legendShare']['byEvent']['RQ-LAX-2026']
    out(be['meta'])
    out([{'s': r['short'], 'n': r['count'], 'pct': r['pct'], 'd2': r['day2'], 'd2r': r['day2Rate'],
          't32': r['top32'], 't8': r['top8'], 'c32': r['conv32'], 'best': r['bestFinish'], 'por': por(r['legend'])}
         for r in be['rows'][:12]])

if board == 'share':
    c = stats['charts']['legendShareLatest']
    out([{'s': r['short'], 'n': r['count'], 'pct': r['pct'], 't8': r['top8'], 'por': por(r['legend'])} for r in c['rows'][:14]])
    be = stats['legendShare']['byEvent']['SHOWDOWN-MURCIA-2026']
    rest = be['rows'][14:]
    print('rest legends', len(rest), 'rest count', sum(r['count'] for r in rest), 'rest pct', round(sum(r['pct'] for r in rest), 2))

if board == 'trophy':
    out([{'ev': e['event'], 'date': e['date'], 'p': e['players'], 'w': e['winner'], 'wl': e['winnerLegend'],
          'fl': e['finalistLegend'], 'por': por(e['winnerLegend'])} for e in stats['charts']['winnersVendettaSeason']])

if board == 'coreflex':
    ir = stats['cards']['legendCoreFlex']['last30']['Irelia, Blade Dancer']
    print('lists', ir['lists'])
    out([{'n': c['card'], 'pct': round(c['pct']), 'avg': c['avgCopies'], 'img': card(c['cardId'])} for c in ir['core']])
    out([{'n': c['card'], 'pct': round(c['pct']), 'avg': c['avgCopies'], 'img': card(c['cardId'])} for c in ir['flex'][:8]])
    out(ir.get('topSideboard', [])[:5])

if board == 'shift':
    w = stats['cards']['spikes']['withinLegendLast30VsPrior30']['Kennen, Heart of the Tempest']
    print('now', w['listsNow'], 'prev', w['listsPrev'])
    out([{'n': c['card'], 'now': round(c['nowPct']), 'prev': round(c['prevPct']), 'img': card(c['cardId'])} for c in w['up'][:5]])
    out([{'n': c['card'], 'now': round(c['nowPct']), 'prev': round(c['prevPct']), 'img': card(c['cardId'])} for c in w['down'][:5]])

if board == 'topcards':
    out([{'n': c['card'], 'pct': round(c['pct'], 1), 'avg': c['avgCopies'], 't': c['type'], 'img': card(c['cardId'])} for c in stats['charts']['topCardsLast30'][:10]])

if board == 'bf':
    out([{'n': c['card'], 'pct': round(c['pct'], 1), 'decks': c['decks'], 'img': card(c['cardId'])} for c in stats['charts']['battlefieldsLast30'][:8]])
    bf = stats['battlefields']
    print(list(bf.keys()))

if board == 'trend':
    c = stats['charts']['fieldShareTrendLast6']
    out({'events': c['events'], 'dates': c['dates'], 'ban': c['banMarker']})
    out([{'s': s['short'], 'v': s['values'], 'por': por(s['legend'])} for s in c['series']])

if board == 'seats':
    order = [e['id'] for e in sorted(stats['events'], key=lambda e: e['date']) if e['id'] in stats['topcut']]
    for eid in order:
        e = [x for x in stats['events'] if x['id'] == eid][0]
        tc = stats['topcut'][eid]['players'][:8]
        print(e.get('short') or e['name'], e['date'], [short(p['legend']) for p in tc])
    out([{'s': r['short'], 'seats': r['seats'], 'top4': r['top4'], 'fin': r['finals'], 'w': r['wins'], 'f': r['fieldPct'], 'por': por(r['legend'])}
         for r in stats['charts']['top8SeatsVendettaSeason'][:10]])

if board == 'matchup':
    m = stats['matchups']['last30']
    print(list(m.keys()) if isinstance(m, dict) else type(m))
    out(json.dumps(m)[:1500])

if board == 'players':
    p = stats['players']
    print(list(p.keys()))
    out(json.dumps(p.get('repeatTop8', p))[:3000])
