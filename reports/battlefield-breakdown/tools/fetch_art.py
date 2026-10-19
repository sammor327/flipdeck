"""Collect the legend and card images the BB mockups use from bb-stats.json
and download them into an output folder.

    py -I fetch_art.py <bb-stats.json> <outdir>
"""
import json
import os
import sys
import urllib.request

stats_path, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
d = json.load(open(stats_path, encoding='utf-8'))

want = {}  # filename -> url


def add(name, url):
    if url:
        want[name] = url


cf = d['cards']['legendCoreFlex']['last30']
legends = d['legends']

# Every legend in the share / trend / seats charts: portrait + card thumb.
names = set()
for key in ('legendShareLatest', 'legendShareLast30', 'top8SeatsVendettaSeason', 'swissWinRateLast30'):
    v = d['charts'][key]
    rows = v['rows'] if isinstance(v, dict) else v
    for r in rows[:16]:
        names.add(r['legend'])
for s in d['charts']['fieldShareTrendLast6']['series']:
    names.add(s['legend'])
for n in names:
    L = legends.get(n)
    if not L:
        continue
    add(f"leg-{L['cardId']}.webp", L.get('artUrl'))
    add(f"legcard-{L['cardId']}.webp", L.get('cardImageUrl'))

# Murcia winner's list, battlefields included.
w = d['decklists']['SHOWDOWN-MURCIA-2026']['winner']
for c in w['main'] + w['sideboard']:
    add(f"card-{c['cardId']}.webp", f"https://riftregistry.com/data/cards/thumb/{c['cardId']}.webp")

# Irelia core and flex, Kennen shifts, top cards, battlefields.
for c in cf['Irelia, Blade Dancer']['core'] + cf['Irelia, Blade Dancer']['flex'][:8]:
    add(f"card-{c['cardId']}.webp", c['imageUrl'])
within = d['cards']['spikes']['withinLegendLast30VsPrior30']['Kennen, Heart of the Tempest']
for c in within['up'][:5] + within['down'][:5]:
    add(f"card-{c['cardId']}.webp", c['imageUrl'])
for c in d['charts']['topCardsLast30'][:12]:
    add(f"card-{c['cardId']}.webp", c['imageUrl'])
for c in d['charts']['battlefieldsLast30'][:8]:
    add(f"card-{c['cardId']}.webp", c['imageUrl'])

# Battlefield names in decklists are names, not ids: resolve through cards.json.
cards_json = os.path.join(os.path.dirname(stats_path), 'raw', 'cards.json')
by_name = {}
if os.path.exists(cards_json):
    raw = json.load(open(cards_json, encoding='utf-8'))
    rows = raw if isinstance(raw, list) else raw.get('cards', raw.get('rows', []))
    for c in rows:
        nm = c.get('cardName') or c.get('name') or c.get('card')
        cid = c.get('id') or c.get('cardId')
        if nm and cid:
            by_name.setdefault(nm, cid)
for bf in w['battlefields'] + ["Emperor's Dais", 'Seat of Power', 'Star Spring']:
    cid = by_name.get(bf)
    if cid:
        add(f"card-{cid}.webp", f"https://riftregistry.com/data/cards/thumb/{cid}.webp")
    else:
        print('no id for battlefield', bf)

headers = {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    'referer': 'https://riftregistry.com/',
}
ok = bad = 0
for name, url in sorted(want.items()):
    path = os.path.join(out, name)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        ok += 1
        continue
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        open(path, 'wb').write(data)
        ok += 1
    except Exception as e:  # report and keep going
        bad += 1
        print('FAIL', name, url, e)
print('downloaded', ok, 'failed', bad)
json.dump(want, open(os.path.join(out, '_manifest.json'), 'w'), indent=1)
