#!/usr/bin/env python3
"""Build a b-roll package spec (one JSON per player) from the Player Dossier.

Input is the dossier as plain text, the way the Google Drive connector's read_file_content returns it
(markdown with escaped characters). Optionally the Rift Registry footage index adds every interview on file
that the dossier did not pick, and the clips skill's streams.json clamps handles to the end of each VOD.

What goes in (in this order): Trophy and champion moments, Soundbites, Interviews, Personality and features.
What stays out, always: Turn'em Sideways (TES) footage and anything marked with the TES star or hosted on
Frame.io, the "Turn'em Sideways footage" and "Game links" tables, and anything that contains a player marked
[DO NOT AIR] in the dossier (checked against the registry too, because the dossier can miss a marker).

Usage:
  python build_spec.py --dossier dossier.md --player PlayerA --player PlayerB --out specs/ \
      [--footage "<riftregistry>/Working Files/data/footage.json"] \
      [--streams "<riftregistry>/.claude/skills/rift-vod-clips/scripts/data/streams.json"] \
      [--pre 20 --post 20 --soundbite 20 --longform-cap 1800 --trophy-tail 720 --include-longform]
"""
import argparse
import csv
import json
import re
import sys
from pathlib import Path

CATS = [
    ('trophy', 'Trophy and champion moments', 'TROPHY & CHAMPION'),
    ('soundbite', 'Soundbites', 'SOUNDBITE'),
    ('interview', 'Interviews', 'INTERVIEW'),
    ('feature', 'Personality and features', 'PERSONALITY & FEATURE'),
]
CAT_BY_HEADING = {h.lower(): k for k, h, _ in CATS}
CAT_LABEL = {k: lab for k, _, lab in CATS}
SKIP_HEADINGS = ("turn'em sideways footage", 'game links (reference only)')
REG_KIND_CAT = {
    'floor_interview': 'interview', 'post_match_interview': 'interview', 'desk_interview': 'interview',
    'stage_or_booth_segment': 'interview', 'deck_tech': 'feature', 'other': 'feature',
}
REG_KIND_LABEL = {
    'floor_interview': 'Floor interview', 'post_match_interview': 'Post-match interview',
    'desk_interview': 'Desk interview', 'stage_or_booth_segment': 'Stage / booth segment',
    'deck_tech': 'Deck tech', 'other': 'Segment',
}
MARKERS = ('DO NOT AIR', 'BLUR', 'CAUTION')
MATCH_TOL = 5  # seconds: a registry row and a dossier row are the same clip when their starts are this close


def unescape(s):
    """Undo the Google Docs markdown escaping (two passes: some cells are escaped twice)."""
    for _ in range(3):
        s2 = re.sub(r'\\(.)', r'\1', s)
        if s2 == s:
            break
        s = s2
    return s


def tsec(s):
    """'1:29:00' / '35:09' / '0:00' -> seconds."""
    parts = [int(p) for p in s.strip().split(':')]
    v = 0
    for p in parts:
        v = v * 60 + p
    return v


def hms(sec):
    sec = int(round(sec))
    return f'{sec // 3600}:{sec % 3600 // 60:02d}:{sec % 60:02d}'


def split_row(line):
    cells = line.strip().strip('|').split(' | ')
    return [c.strip() for c in cells]


def parse_link(cell):
    """Return (video_id, t_seconds, is_frameio) from a 'Watch from' cell."""
    u = unescape(cell)
    if 'frame.io' in u.lower():
        return None, None, True
    m = re.search(r'youtu(?:\.be/|be\.com/watch\?v=)([A-Za-z0-9_-]{11})(?:[?&]t=(\d+))?', u)
    if not m:
        return None, None, False
    return m.group(1), int(m.group(2)) if m.group(2) else 0, False


def clean_desc(raw):
    """Strip TES star and marker tags from a description; return (text, markers, tes_star, note)."""
    u = unescape(raw).strip()
    markers = [mk for mk in MARKERS if f'[{mk}]' in u]
    tes_star = bool(re.match(r'^\*{3,}', u))  # bold '*' = TES footage
    note = ''
    m = re.search(r'\*((?:DO NOT AIR|BLUR|CAUTION)\b[^*]*)\*\s*$', u)  # italic marker note at the end
    if m:
        note = m.group(1).strip()
        u = u[:m.start()].strip()
    for mk in MARKERS:
        u = u.replace(f'[{mk}]', '')
    u = re.sub(r'^\**\s*', '', u).strip()
    u = re.sub(r'\*+', '', u).strip()
    return u, markers, tes_star, note


def parse_dossier(text):
    lines = text.splitlines()
    players, order = {}, []
    id2tag = {}
    # top table: rank | player | tag | registry id
    for ln in lines[:200]:
        if ln.startswith('|') and 'riftregistry.com/players/' in ln:
            c = split_row(unescape(ln))
            m = re.search(r'riftregistry\.com/players/[a-z0-9-]*?-(\d+)\)', unescape(ln))
            tagm = re.findall(r'\[([^\]]+)\]\(', unescape(ln))
            if m and len(tagm) >= 2:
                id2tag[int(m.group(1))] = tagm[1]
    cur, cat, skip = None, None, False
    all_rows = []  # every clip row anywhere in the doc, for marker cross-checks
    for i, ln in enumerate(lines):
        mh = re.match(r'^# \*\*\\#(\d+) (.+?) \(([^)]+)\)(.*)\*\*\s*$', ln)
        if mh:
            rank, tag, name, rest = int(mh.group(1)), unescape(mh.group(2)).strip(), mh.group(3), unescape(mh.group(4))
            cur = {'rank': rank, 'tag': tag, 'name': name, 'do_not_air': 'DO NOT AIR' in rest, 'card': {},
                   'rows': [], 'counts': {}}
            players[tag.lower()] = cur
            order.append(cur)
            cat, skip = None, False
            continue
        if ln.startswith('# '):
            cur, cat, skip = None, None, False
            continue
        mc = re.match(r'^## \*\*(.+?)\*\*\s*$', ln)
        if mc:
            h = unescape(mc.group(1)).strip().lower()
            cat = CAT_BY_HEADING.get(h)
            skip = h in SKIP_HEADINGS or cat is None
            continue
        if cur is not None and cat is not None and not skip:
            mcount = re.match(r'^(\d+) picks out of (\d+) ', ln)
            if mcount:
                cur['counts'][cat] = (int(mcount.group(1)), int(mcount.group(2)))
        if not ln.startswith('|'):
            continue
        cells = split_row(ln)
        u0 = unescape(cells[0]) if cells else ''
        if not cells or set(''.join(cells)) <= set(':- ') or u0.startswith('**Moment') or u0.startswith('**Quote') \
                or u0.startswith('**Game') or u0.startswith('**Photo') or u0.strip() == '':
            # player card rows live in 2-column tables
            if cur is not None and cat is None and len(cells) == 2 and u0.startswith('**'):
                cur['card'][u0.strip('* ')] = unescape(cells[1])
            continue
        if cur is not None and cat is None and len(cells) == 2:
            cur['card'][u0.strip('* ')] = unescape(cells[1])
            continue
        vid, t, frameio = parse_link(cells[1]) if len(cells) > 1 else (None, None, False)
        full_video = len(cells) > 1 and unescape(cells[1]).startswith('[Start]')
        desc, markers, tes_star, note = clean_desc(cells[0])
        row = {'line': i + 1, 'player': cur['tag'] if cur else None, 'cat': cat if not skip else None,
               'desc': desc, 'markers': markers, 'note': note, 'tes_star': tes_star, 'frameio': frameio,
               'video': vid, 't': t, 'full_video': full_video}
        if cat == 'soundbite' and len(cells) >= 4:
            row.update({'quote': desc, 'context': unescape(cells[2]), 'owner': cells[3].strip(), 'check': 'T'})
        elif len(cells) >= 5:
            io = re.match(r'^\s*([\d:]+)\s+to\s+([\d:]+)\s*$', unescape(cells[2]))
            row.update({'in': tsec(io.group(1)) if io else None, 'out': tsec(io.group(2)) if io else None,
                        'check': cells[3].strip(), 'owner': cells[4].strip()})
        elif len(cells) == 4:  # TES footage table: moment | where | length | owner
            row.update({'owner': cells[3].strip()})
        all_rows.append(row)
        if cur is not None and cat is not None and not skip:
            cur['rows'].append(row)
    for p in order:
        prof = p['card'].get('Profile', '')
        m = re.search(r'players/[a-z0-9-]*?-(\d+)\)', prof)
        p['registry_id'] = int(m.group(1)) if m else None
    return order, players, all_rows, id2tag


def find_player(players, handle):
    h = handle.lower()
    hits = [p for k, p in players.items() if h == k or k.endswith(' ' + h) or h in k]
    if len(hits) != 1:
        raise SystemExit(f'player "{handle}": {len(hits)} matches in the dossier ({[p["tag"] for p in hits]})')
    return hits[0]


def overlap(a0, a1, b0, b1):
    return max(0, min(a1, b1) - max(a0, b0))


GAME_END = re.compile(r'(final|deciding) game|game ends|wins the (event|title|tournament)', re.I)
PRIO = {k: i for i, (k, _, _) in enumerate(CATS)}


def rank(moments):
    """Order in which moments get footage: dossier picks by category (verified before permission-needed or
    title-only), then registry interviews by confidence, newest first."""
    weak = lambda m: m['owner'] in ('Player', '3P') or m['check'] == 'L'
    dossier = sorted((m for m in moments if not m['source'].startswith('registry')),
                     key=lambda m: (PRIO[m['category']], weak(m)))
    reg = sorted((m for m in moments if m['source'].startswith('registry')),
                 key=lambda m: m.get('date', ''), reverse=True)
    reg.sort(key=lambda m: ({'high': 0, 'medium': 1, 'low': 2}.get(m.get('registry_confidence'), 1), weak(m)))
    return dossier + reg


def fit_budget(kept, args, durations, dna_ranges, dna_names):
    """Pick and trim moments so the package's footage (handles included) fits args.budget minutes.

    Pass 1 gives every moment, in rank order, its core: a soundbite whole, the last core_game seconds of a
    match-winning game, the first core_trophy seconds of a ceremony, the first core seconds of an interview or
    feature. A core that would break the budget is left out. Pass 2 grows the cores back toward their full ranges,
    in the same order, until the budget is used. Moments whose footage overlaps (handles included) share one clip,
    so no second of footage is counted or rendered twice. Returns (clips, left_out).
    """
    ranked = rank(kept)
    budget = args.budget * 60

    def core(m):
        s, e = m['moment_in'], m['moment_out']
        if not budget or m['category'] == 'soundbite':
            return s, e, 1
        if m['category'] == 'trophy' and GAME_END.search(m['description']):
            return (s if e - s <= args.core_game + 15 else e - args.core_game), e, -1  # grows toward the game's start
        cap = args.core_trophy if m['category'] == 'trophy' else args.core
        return s, (e if e - s <= cap + 15 else s + cap), 1  # no point trimming a few seconds off

    def pad(m, s, e):
        vid = m['video']
        c_in, c_out = max(0.0, s - args.pre), e + args.post
        if durations.get(vid):
            c_out = min(c_out, durations[vid])
        if m.get('full_video') and e >= m['moment_out']:  # the row runs to the end of the video
            c_out = e
        for (dv, ds, dt, why) in dna_ranges:  # a handle never runs into footage that must not air
            if dv == vid and ds < s and dt > c_in:
                c_in = max(c_in, dt + 1)
            if dv == vid and dt > e and ds < c_out:
                c_out = min(c_out, ds - 1)
        return c_in, c_out

    def build(sel):
        by_vid = {}
        for i, (s, e) in sel.items():
            m = ranked[i]
            by_vid.setdefault(m['video'], []).append((*pad(m, s, e), s, e, i))
        out = []
        for vid, lst in by_vid.items():
            cur = None
            for ci, co, s, e, i in sorted(lst):
                if cur and ci <= cur['clip_out'] + 0.5:
                    cur['clip_out'] = max(cur['clip_out'], co)
                    cur['parts'].append((i, s, e))
                else:
                    cur = {'video': vid, 'clip_in': ci, 'clip_out': co, 'parts': [(i, s, e)]}
                    out.append(cur)
        return out

    def length(sel):
        return sum(c['clip_out'] - c['clip_in'] for c in build(sel))

    def weak(m):
        return m['owner'] in ('Player', '3P') or m['check'] == 'L'

    sel, cut = {}, []
    for i, m in enumerate(ranked):
        s, e, grow = core(m)
        if not budget or length({**sel, i: (s, e)}) <= budget:
            sel = {**sel, i: (s, e)}
            continue
        # shorten the core (never a soundbite) down to --min-core before leaving the moment out
        at = lambda x: {**sel, i: (e - x, e) if grow < 0 else (s, s + x)}
        lo, hi = int(args.min_core), int(e - s) - 1
        if m['category'] == 'soundbite' or hi < lo or length(at(lo)) > budget:
            cut.append(m)
            continue
        while lo < hi:
            mid = (lo + hi + 1) // 2
            lo, hi = (mid, hi) if length(at(mid)) <= budget else (lo, mid - 1)
        sel = at(lo)
    if budget:
        # grow in rank order, except that permission-needed and title-only moments grow last
        for i in sorted(sel, key=lambda i: (ranked[i]['source'].startswith('registry') if not weak(ranked[i])
                                            else 2, i)):
            m = ranked[i]
            s, e = sel[i]
            grow = core(m)[2]
            room = int((s - m['moment_in']) if grow < 0 else (m['moment_out'] - e))
            room = min(room, int(args.max_moment - (e - s)))
            if room <= 0:
                continue
            at = lambda x: {**sel, i: (s - x, e) if grow < 0 else (s, e + x)}
            if length(at(room)) <= budget:
                sel = at(room)
                continue
            lo, hi = 0, room
            while lo < hi:
                mid = (lo + hi + 1) // 2
                lo, hi = (mid, hi) if length(at(mid)) <= budget else (lo, mid - 1)
            if lo >= 15:  # a few seconds more of one clip is not worth a ragged cut
                sel = at(lo)

    clips = []
    for c in build(sel):
        items = []
        for i, s, e in sorted(c['parts'], key=lambda x: x[1]):
            m = ranked[i]
            trimmed = (s, e) != (m['moment_in'], m['moment_out'])
            notes = list(m['notes'])
            if trimmed:
                notes.append(f'trimmed to {hms(e - s)} of {hms(m["moment_out"] - m["moment_in"])} on file '
                             f'(full range {hms(m["moment_in"])}-{hms(m["moment_out"])})')
            items.append({'rank': i, 'category': m['category'], 'category_label': m['category_label'],
                          'description': m['description'], 'in': s, 'out': e, 'full_in': m['moment_in'],
                          'full_out': m['moment_out'], 'trimmed': trimmed, 'owner': m['owner'], 'check': m['check'],
                          'source': m['source'], 'air': m['air'], 'markers': m['markers'], 'notes': notes,
                          'dossier_line': m.get('dossier_line'), 'url': f'https://youtu.be/{m["video"]}?t={int(s)}'})
        # the clip is named after its longest moment (the interview a soundbite sits in, the ceremony after a win)
        head = max(items, key=lambda it: (it['out'] - it['in'], -it['rank']))
        top = ranked[head['rank']]
        m_in, m_out = min(it['in'] for it in items), max(it['out'] for it in items)
        notes = []
        if m_in - c['clip_in'] < args.pre - 0.5 and c['clip_in'] > 0:
            notes.append(f'front handle shortened to {int(m_in - c["clip_in"])} s to stay clear of a {dna_names} clip')
        dur = durations.get(c['video'])
        if c['clip_out'] - m_out < args.post - 0.5 and not (dur and c['clip_out'] >= dur - 0.5) \
                and not any(ranked[it['rank']].get('full_video') for it in items):
            notes.append(f'back handle shortened to {int(c["clip_out"] - m_out)} s to stay clear of a {dna_names} clip')
        for it in items:
            notes += [n for n in it['notes'] if n not in notes]
        owners = [it['owner'] for it in items if it['owner'] in ('Player', '3P')]
        airs = {it['air'] for it in items}
        clips.append({
            'video': c['video'], 'clip_in': c['clip_in'], 'clip_out': c['clip_out'],
            'moment_in': m_in, 'moment_out': m_out, 'url': f'https://youtu.be/{c["video"]}?t={int(m_in)}',
            'category': top['category'], 'category_label': top['category_label'], 'description': top['description'],
            'source': top['source'], 'owner': owners[0] if owners else top['owner'], 'check': top['check'],
            'air': 'BLUR' if 'BLUR' in airs else ('CAUTION' if 'CAUTION' in airs else 'OK'),
            'markers': sorted({mk for it in items for mk in it['markers']}), 'notes': notes, 'items': items,
            'order': (PRIO[top['category']], head['rank'])})
    clips.sort(key=lambda c: c['order'])
    for n, c in enumerate(clips, 1):
        c['n'] = n
    return clips, cut


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--dossier', required=True)
    ap.add_argument('--player', action='append', required=True, help='tag or handle, repeatable')
    ap.add_argument('--out', required=True)
    ap.add_argument('--footage', help='Rift Registry Working Files/data/footage.json (adds interviews on file)')
    ap.add_argument('--streams', help='rift-vod-clips data/streams.json (VOD durations, clamps handles)')
    ap.add_argument('--pre', type=float, default=20, help='handle before each moment, seconds')
    ap.add_argument('--post', type=float, default=20, help='handle after each moment, seconds')
    ap.add_argument('--soundbite', type=float, default=20, help='length of a soundbite moment (dossier gives only its start)')
    ap.add_argument('--longform-cap', type=float, default=1800, help='moments longer than this are listed, not rendered')
    ap.add_argument('--include-longform', action='store_true', help='render long-form moments too')
    ap.add_argument('--trophy-tail', type=float, default=720,
                    help='with --budget 0 only: a trophy row that is a whole long VOD with no located timestamp '
                         'gets its last N seconds')
    ap.add_argument('--budget', type=float, default=20,
                    help='minutes of footage per package, handles included (0: no limit, everything at full length)')
    ap.add_argument('--core', type=float, default=60,
                    help='seconds of an interview or feature that are kept first; more is added if the budget allows')
    ap.add_argument('--core-trophy', type=float, default=150, help='seconds of a trophy ceremony kept first')
    ap.add_argument('--core-game', type=float, default=45, help='last seconds of a match-winning game kept first')
    ap.add_argument('--min-core', type=float, default=30,
                    help='a core that does not fit is shortened down to this before the moment is left out')
    ap.add_argument('--max-moment', type=float, default=300,
                    help='with a budget, no single moment grows past this many seconds (its full range stays in the log)')
    args = ap.parse_args()

    text = Path(args.dossier).read_text(encoding='utf-8')
    order, players, all_rows, id2tag = parse_dossier(text)
    first = next((ln for ln in text.splitlines() if ln.startswith('# ')), '# Player dossier')
    doc_title = re.sub(r'[*\\]', '', first[2:]).strip()
    durations, titles = {}, {}
    if args.streams:
        for s in json.loads(Path(args.streams).read_text(encoding='utf-8')):
            durations[s['id']] = s.get('duration')
            titles[s['id']] = s.get('title', '')
    footage = json.loads(Path(args.footage).read_text(encoding='utf-8')) if args.footage else None

    # Players whose own section is DO NOT AIR, and every clip range that contains them.
    dna_players = [p for p in order if p['do_not_air']]
    dna_ids = {p['registry_id'] for p in dna_players if p['registry_id']}
    dna_names = ', '.join(p['name'] for p in dna_players) or 'none'
    dna_ranges = []  # (video, s, t, why)
    if footage:
        for r in footage['interviews']:
            oth = {o if isinstance(o, int) else o.get('p') for o in r.get('others', [])}
            hit = ({r['p']} | oth) & dna_ids
            if hit:
                dna_ranges.append((r['v'], r['s'], r['t'], f'registry segment with {id2tag.get(min(hit), hit)}'))
    for r in all_rows:
        if 'DO NOT AIR' in r['markers'] and r.get('video') and r.get('in') is not None:
            dna_ranges.append((r['video'], r['in'], r['out'], f'dossier line {r["line"]} marked DO NOT AIR'))

    def marked_elsewhere(vid, start):
        """Markers any dossier row carries for the same clip (same video, start within MATCH_TOL)."""
        out, notes = set(), []
        for r in all_rows:
            if r.get('video') == vid and r.get('t') is not None and abs(r['t'] - start) <= MATCH_TOL and r['markers']:
                out |= set(r['markers'])
                notes.append(f'dossier line {r["line"]} ({r["player"] or "appendix"}): [{"/".join(r["markers"])}]')
        return out, notes

    def describe_elsewhere(vid, start):
        for r in all_rows:
            if r.get('video') == vid and r.get('t') is not None and abs(r['t'] - start) <= MATCH_TOL and r['desc'] \
                    and not r['tes_star']:
                return r['desc'], r['line'], r.get('check'), r.get('owner')
        return None, None, None, None

    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)
    summary = []
    for handle in args.player:
        p = find_player(players, handle)
        moments, excluded, flags = [], [], []
        note = re.sub(r'^\s*production note:\s*', '', p['card'].get('Flags', '') or '', flags=re.I).strip()
        if note and note.lower() not in ('none', 'n/a', '-'):
            flags.append(f'Dossier production note: {note}')

        def add(m):
            moments.append(m)

        # 1. Dossier rows, in dossier order within each category
        for r in p['rows']:
            cat = r['cat']
            base = {'category': cat, 'category_label': CAT_LABEL[cat], 'source': 'dossier pick',
                    'dossier_line': r['line'], 'owner': r.get('owner', ''), 'check': r.get('check', ''),
                    'markers': list(r['markers']), 'notes': [r['note']] if r['note'] else []}
            if cat == 'soundbite':
                base['description'] = f'"{r["quote"].strip(chr(34))}" ({r["context"]})'
            else:
                base['description'] = r['desc']
            if r['tes_star'] or base['owner'].upper() == 'TES' or r['frameio']:
                excluded.append({**base, 'reason': "Turn'em Sideways footage (excluded by request)",
                                 'video': r['video'], 'link_t': r['t']})
                continue
            if not r['video']:
                excluded.append({**base, 'reason': 'no YouTube link in the dossier row'})
                continue
            if cat == 'soundbite':
                m_in, m_out = r['t'], r['t'] + args.soundbite
            else:
                m_in, m_out = r.get('in'), r.get('out')
                if m_in is None:
                    m_in, m_out = r['t'], r['t'] + 60
            base.update({'video': r['video'], 'moment_in': m_in, 'moment_out': m_out,
                         'full_video': r.get('full_video', False)})
            add(base)

        # 2. Registry interviews on file that the dossier did not pick
        if footage and p['registry_id']:
            pid = p['registry_id']
            seen = set()
            extra = []
            for r in footage['interviews']:
                oth = [o if isinstance(o, int) else o.get('p') for o in r.get('others', [])]
                if r['p'] != pid and pid not in oth:
                    continue
                key = (r['v'], r['s'], r['t'])
                if key in seen:
                    continue
                seen.add(key)
                dup = False
                for m in moments:
                    # a soundbite inside a longer interview does not make the interview a duplicate
                    if m.get('video') == r['v'] and m['category'] != 'soundbite':
                        ov = overlap(m['moment_in'], m['moment_out'], r['s'], r['t'])
                        if ov >= 0.5 * (r['t'] - r['s']) or abs(m['moment_in'] - r['s']) <= MATCH_TOL:
                            dup = True
                            break
                if dup:
                    continue
                with_ids = sorted({r['p'], *oth} - {pid})
                with_txt = ', '.join(id2tag.get(i, f'player {i}') for i in with_ids)
                d, dline, dcheck, downer = describe_elsewhere(r['v'], r['s'])
                stream = titles.get(r['v'], '').replace('Riftbound ', '') or r['e']
                desc = d or f'{stream} ({r["d"]}): {REG_KIND_LABEL.get(r["k"], r["k"])}'
                if with_txt and not d:
                    desc += f' (with {with_txt})'
                extra.append({'category': REG_KIND_CAT.get(r['k'], 'interview'),
                              'source': 'registry (on file, not a dossier pick)',
                              'dossier_line': dline, 'owner': downer or 'Riot',
                              'check': dcheck or {'high': 'R', 'medium': 'R?', 'low': 'R??'}.get(r['c'], 'R'),
                              'registry_confidence': r['c'], 'markers': [], 'notes': [],
                              'description': desc, 'video': r['v'], 'moment_in': r['s'], 'moment_out': r['t'],
                              'event': r['e'], 'date': r['d'], 'kind': r['k']})
            extra.sort(key=lambda m: (m['date'], m['moment_in']))
            for m in extra:
                m['category_label'] = CAT_LABEL[m['category']]
                add(m)

        # 3. Air checks, long-form rule, handles
        kept = []
        for m in moments:
            vid = m['video']
            mk, notes = marked_elsewhere(vid, m['moment_in'])
            new = mk - set(m['markers'])
            if new:
                m['markers'] = sorted(set(m['markers']) | mk)
                m['notes'] += [f'marker missing from this player\'s dossier row; found on {n}' for n in notes]
            for (dv, ds, dt, why) in dna_ranges:
                if dv == vid and overlap(m['moment_in'], m['moment_out'], ds, dt) > 0:
                    if 'DO NOT AIR' not in m['markers']:
                        m['markers'].append('DO NOT AIR')
                        m['notes'].append(f'overlaps a {dna_names} clip ({why}, {hms(ds)}-{hms(dt)})')
            if 'DO NOT AIR' in m['markers']:
                excluded.append({**m, 'reason': f'DO NOT AIR: contains {dna_names}'})
                flags.append(f'EXCLUDED (DO NOT AIR, contains {dna_names}): {m["description"][:110]} '
                             f'[{vid} {hms(m["moment_in"])}]. ' + ' '.join(m['notes']))
                continue
            length = m['moment_out'] - m['moment_in']
            if length > args.longform_cap and not args.include_longform:
                if m['category'] == 'trophy' and m['moment_in'] == 0 and args.budget:
                    excluded.append({**m, 'reason': 'trophy moment not located in the dossier (the row is the whole '
                                                    f'{hms(length)} VOD); give its timestamp to include it'})
                    flags.append(f'NOT LOCATED: {m["description"][:100].rstrip(". ")}. The dossier row is the whole {hms(length)} '
                                 f'VOD with no timestamp, so it is left out: https://youtu.be/{vid}')
                    continue
                if m['category'] == 'trophy' and m['moment_in'] == 0:
                    end = m['moment_out']
                    m['moment_in'] = max(0, end - args.trophy_tail)
                    m['notes'].append(f'UNVERIFIED: trophy timestamp not located in the dossier; this is the last '
                                      f'{int(args.trophy_tail // 60)} min of the {hms(end)} VOD. Check the picture.')
                    flags.append(f'UNVERIFIED trophy range: {m["description"][:90]} -> last '
                                 f'{int(args.trophy_tail // 60)} min of {vid}.')
                else:
                    excluded.append({**m, 'reason': f'long-form ({hms(length)}); listed, not rendered. '
                                                    f'Rerun with --include-longform to render it.'})
                    flags.append(f'NOT RENDERED (long-form {hms(length)}): {m["description"][:100]} '
                                 f'https://youtu.be/{vid}')
                    continue
            if m['owner'] in ('Player', '3P'):
                m['notes'].append(f'{m["owner"]} footage: needs permission before air')
            if m['check'] == 'L':
                m['notes'].append('Check L: from a title only, verify the picture before use')
            m['air'] = 'BLUR' if 'BLUR' in m['markers'] else ('CAUTION' if 'CAUTION' in m['markers'] else 'OK')
            kept.append(m)

        # 4. Fit the budget and build clips (moments that share footage become one clip)
        clips, cut = fit_budget(kept, args, durations, dna_ranges, dna_names)
        for m in cut:
            excluded.append({**m, 'reason': f'left out for length ({args.budget:g}-min budget); on file at '
                                            f'https://youtu.be/{m["video"]}?t={int(m["moment_in"])}'})
        n_items = sum(len(c['items']) for c in clips)
        n_trim = sum(1 for c in clips for it in c['items'] if it['trimmed'])
        tot = sum(c['clip_out'] - c['clip_in'] for c in clips)
        if args.budget:
            flags.append(f'LENGTH: {hms(tot)} of footage (budget {args.budget:g} min, handles included): {n_items} '
                         f'moments in {len(clips)} clips; {n_trim} trimmed (full ranges in the log); {len(cut)} left '
                         f'out for length (listed under "Left out", with links).')
        spec = {
            'player': {'tag': p['tag'], 'name': p['name'], 'rank': p['rank'], 'registry_id': p['registry_id'],
                       'card': p['card'], 'dossier_counts': {k: list(v) for k, v in p['counts'].items()}},
            'settings': {'pre': args.pre, 'post': args.post, 'soundbite': args.soundbite,
                         'longform_cap': args.longform_cap, 'include_longform': args.include_longform,
                         'budget': args.budget, 'core': args.core, 'core_trophy': args.core_trophy,
                         'core_game': args.core_game, 'footage': tot,
                         'registry': bool(footage), 'source_title': doc_title, 'restricted': dna_names},
            'moments': clips, 'excluded': excluded, 'flags': flags,
        }
        slug = re.sub(r'[^A-Za-z0-9]+', '-', p['tag']).strip('-')
        (outdir / f'{slug}.json').write_text(json.dumps(spec, indent=1, ensure_ascii=False), encoding='utf-8')
        with open(outdir / f'{slug}_edl.csv', 'w', newline='', encoding='utf-8-sig') as f:
            w = csv.writer(f)
            w.writerow(['clip', 'category', 'description', 'source url (moment in)', 'moment in', 'moment out',
                        'full range on file', 'clip in (with handle)', 'clip out (with handle)', 'clip length',
                        'owner', 'check', 'air', 'from', 'notes'])
            for c in clips:
                for it in c['items']:
                    w.writerow([c['n'], it['category_label'], it['description'], it['url'], hms(it['in']),
                                hms(it['out']), f'{hms(it["full_in"])}-{hms(it["full_out"])}', hms(c['clip_in']),
                                hms(c['clip_out']), hms(c['clip_out'] - c['clip_in']), it['owner'], it['check'],
                                it['air'], it['source'], ' | '.join(it['notes'])])
        by = {k: sum(1 for c in clips for it in c['items'] if it['category'] == k) for k, _, _ in CATS}
        summary.append((p['tag'], n_items, len(clips), by, tot, len(excluded), len({c['video'] for c in clips})))
    for tag, n, nc, by, tot, nex, nv in summary:
        print(f'{tag}: {n} moments in {nc} clips {by}, footage {hms(tot)}, {nex} left out, {nv} source videos')


if __name__ == '__main__':
    sys.exit(main())
