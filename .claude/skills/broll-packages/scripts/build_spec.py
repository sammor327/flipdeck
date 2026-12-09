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
                    help='a trophy row that is a whole long VOD with no located timestamp: take its last N seconds')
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
            dur = durations.get(vid)
            if length > args.longform_cap and not args.include_longform:
                if m['category'] == 'trophy' and m['moment_in'] == 0:
                    end = m['moment_out']
                    m['moment_in'] = max(0, end - args.trophy_tail)
                    m['notes'].append(f'UNVERIFIED: trophy timestamp not located in the dossier; this is the last '
                                      f'{int(args.trophy_tail // 60)} min of the {hms(end)} VOD. Check the picture.')
                    flags.append(f'UNVERIFIED trophy range: {m["description"][:90]} -> last '
                                 f'{int(args.trophy_tail // 60)} min of {vid}.')
                else:
                    excluded.append({**m, 'reason': f'long-form ({hms(length)}); listed, not rendered. '
                                                    f'Rerun with --include-longform to render it whole.'})
                    flags.append(f'NOT RENDERED (long-form {hms(length)}): {m["description"][:100]} '
                                 f'https://youtu.be/{vid}')
                    continue
            c_in = max(0.0, m['moment_in'] - args.pre)
            c_out = m['moment_out'] + args.post
            if dur:
                c_out = min(c_out, dur)
            if m.get('full_video'):  # the row runs to the end of the video: no back handle exists
                c_out = m['moment_out']
            # never let a handle run into a DO NOT AIR range
            for (dv, ds, dt, why) in dna_ranges:
                if dv != vid:
                    continue
                if ds < m['moment_in'] and dt > c_in:
                    c_in = max(c_in, dt + 1)
                    m['notes'].append(f'front handle shortened to {int(m["moment_in"] - c_in)} s to stay clear of a '
                                      f'{dna_names} clip ending {hms(dt)}')
                if dt > m['moment_out'] and ds < c_out:
                    c_out = min(c_out, ds - 1)
                    m['notes'].append(f'back handle shortened to {int(c_out - m["moment_out"])} s to stay clear of a '
                                      f'{dna_names} clip starting {hms(ds)}')
            m['clip_in'], m['clip_out'] = c_in, c_out
            m['url'] = f'https://youtu.be/{vid}?t={int(m["moment_in"])}'
            if m['owner'] in ('Player', '3P'):
                m['notes'].append(f'{m["owner"]} footage: needs permission before air')
            if m['check'] == 'L':
                m['notes'].append('Check L: from a title only, verify the picture before use')
            kept.append(m)

        prio = {k: i for i, (k, _, _) in enumerate(CATS)}
        kept.sort(key=lambda m: prio[m['category']])  # stable: keeps dossier order, then registry by date
        for i, m in enumerate(kept, 1):
            m['n'] = i
            m['air'] = 'BLUR' if 'BLUR' in m['markers'] else ('CAUTION' if 'CAUTION' in m['markers'] else 'OK')
        spec = {
            'player': {'tag': p['tag'], 'name': p['name'], 'rank': p['rank'], 'registry_id': p['registry_id'],
                       'card': p['card'], 'dossier_counts': {k: list(v) for k, v in p['counts'].items()}},
            'settings': {'pre': args.pre, 'post': args.post, 'soundbite': args.soundbite,
                         'longform_cap': args.longform_cap, 'include_longform': args.include_longform,
                         'registry': bool(footage), 'source_title': doc_title, 'restricted': dna_names},
            'moments': kept, 'excluded': excluded, 'flags': flags,
        }
        slug = re.sub(r'[^A-Za-z0-9]+', '-', p['tag']).strip('-')
        (outdir / f'{slug}.json').write_text(json.dumps(spec, indent=1, ensure_ascii=False), encoding='utf-8')
        with open(outdir / f'{slug}_edl.csv', 'w', newline='', encoding='utf-8-sig') as f:
            w = csv.writer(f)
            w.writerow(['#', 'category', 'description', 'source url (moment in)', 'moment in', 'moment out',
                        'clip in (with handle)', 'clip out (with handle)', 'clip length', 'owner', 'check', 'air',
                        'from', 'notes'])
            for m in kept:
                w.writerow([m['n'], m['category_label'], m['description'], m['url'], hms(m['moment_in']),
                            hms(m['moment_out']), hms(m['clip_in']), hms(m['clip_out']),
                            hms(m['clip_out'] - m['clip_in']), m['owner'], m['check'], m['air'], m['source'],
                            ' | '.join(m['notes'])])
        tot = sum(m['clip_out'] - m['clip_in'] for m in kept)
        by = {k: sum(1 for m in kept if m['category'] == k) for k, _, _ in CATS}
        summary.append((p['tag'], len(kept), by, tot, len(excluded), len({m['video'] for m in kept})))
    for tag, n, by, tot, nex, nv in summary:
        print(f'{tag}: {n} moments {by}, footage {hms(tot)}, {nex} excluded, {nv} source videos')


if __name__ == '__main__':
    sys.exit(main())
