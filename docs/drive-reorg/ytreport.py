# -*- coding: utf-8 -*-
import json, io, csv, re, os
from collections import Counter, defaultdict

a = json.load(io.open('assigned.json', encoding='utf-8'))
os.makedirs('out', exist_ok=True)

with io.open('out/TES-YouTube-vs-Drive.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(['YouTube ID', 'Title', 'Published', 'Duration (s)', 'Views', 'Type',
                'Edited or stream', 'State', 'Matched Drive folder', 'Owning project',
                'Proposed target path', 'How it was matched', 'Caveat',
                'Files in folder', 'Finals in folder', 'Finals in project',
                'Transcripts in folder'])
    for o in a:
        w.writerow([o['id'], o['title'], o['published'], o['duration'], o['views'],
                    o['kind'], o['is_stream'], o['state'], o['folder'], o['unit'],
                    o['target'], o['rule'], o['note'], o['files_in_folder'],
                    o['finals_in_folder'], o['finals_in_project'],
                    o['transcripts_in_folder']])

L = []
A = L.append
A('WHAT IS ON YOUTUBE BUT NOT ON THE DRIVE')
A('Built 13 Oct 2026 from the YouTube exports "Video Table data.csv" (245 videos)')
A('and "Streams and Live Table data.csv" (74 streams), checked against the Google')
A('shared drive audit of the same day (42,911 rows, 2,979 folders).')
A('')
A('HOW THE MATCH WAS MADE, AND WHERE IT IS WEAK')
A('  TES video titles are editorial. Drive folders are named after the shoot. The two')
A('  share almost no words, so a title-similarity match is unreliable here and I did')
A('  not ship one. Instead:')
A('    KEYED (176 items)  the title carries a key that is also in a folder name: an')
A('        episode number, a legend, a player handle, a city, a set, an event. These')
A('        are as good as deterministic.')
A('    DATED (53 items)   the weekly long-form shows. Their titles never say which')
A('        episode they are, but each episode folder maps to exactly one published')
A('        episode, so these are assigned one-to-one by nearest shoot date before the')
A('        publish date. TREAT AS A HYPOTHESIS, not a fact. Where two shows shot in')
A('        the same week, the pairing can be swapped.')
A('    ABSENT (90 items)  no folder matched. For the named series, sets and cities')
A('        this is a hard negative: I searched every one of the 2,979 folder names.')
A('')
A('  One more thing worth stating plainly: a streamed VOD never had a "final export".')
A('  The published artifact IS the stream. So a co-stream or a round VOD with no export')
A('  on the drive is not a gap in the same sense as a First 40 with no export. The two')
A('  are counted separately below.')
A('')
st = Counter(o['state'] for o in a)
A('TOTALS, 319 published items')
for k in ['final export present', 'final export somewhere in the project, not in this folder',
          'stream VOD, no export expected', 'NO FINAL EXPORT (edited video)',
          'NO FOLDER on the drive', 'folder is empty']:
    if st.get(k):
        A('  %-58s %3d' % (k, st[k]))
A('')
ed = [o for o in a if o['is_stream'] == 'edited']
sr = [o for o in a if o['is_stream'] == 'stream']
A('  Edited videos ........ %3d, of which %d have no finished cut on the drive' % (
    len(ed), sum(1 for o in ed if o['state'].startswith('NO'))))
A('  Stream VODs .......... %3d, of which %d have no folder at all' % (
    len(sr), sum(1 for o in sr if o['state'].startswith('NO FOLDER'))))
A('')


def block(title, items, why=''):
    A('')
    A('=' * 80)
    A('%s (%d)' % (title, len(items)))
    A('=' * 80)
    if why:
        A(why)
        A('')
    for o in sorted(items, key=lambda x: -x['views']):
        A('%7s views | %-11s | %5ss | %s' % (
            o['views'], o['published'] or 'NO DATE', o['duration'], o['title']))
        if o['folder']:
            A('              folder: %s' % o['folder'].replace('TES-CONTENT/', ''))
        if o['rule'].startswith('ABSENT:'):
            A('              %s' % o['rule'])


block('EDITED VIDEOS WITH NO FOLDER ON THE DRIVE',
      [o for o in ed if o['state'].startswith('NO FOLDER')],
      'The highest-priority list. These published, and the drive has no project folder\n'
      'for them at all: no raws, no export, no thumbnail. The only copy of each is the\n'
      'one on YouTube. Nothing can be archived or culled for these until they are\n'
      'pulled back down.')

block('EDITED VIDEOS WITH A FOLDER BUT NO FINISHED CUT',
      [o for o in ed if o['state'].startswith('NO FINAL')],
      'The raws and often the thumbnail are on the drive, but the exported video is not.\n'
      'These published straight off an editing machine. Pull the YouTube copy into each\n'
      'folder and these become archive-ready.')

block('STREAM VODS WITH NO FOLDER ON THE DRIVE',
      [o for o in sr if o['state'].startswith('NO FOLDER')],
      'Co-streams and broadcasts with nothing on the drive. For most of these that was\n'
      'probably deliberate: a co-stream produces no media of its own. Worth deciding as\n'
      'a policy rather than per event, because the list has a clear pattern in it.')

block('FOLDER EXISTS BUT IS EMPTY',
      [o for o in a if o['state'] == 'folder is empty'])

A('')
A('')
A('=' * 80)
A('PATTERNS IN THE ABSENT LIST')
A('=' * 80)
cities = defaultdict(list)
for o in a:
    m = re.match(r'ABSENT: no folder for (.+)$', o['rule'])
    if m:
        cities[m.group(1)].append(o)
for c, items in sorted(cities.items(), key=lambda kv: -len(kv[1])):
    A('  %-12s %d item(s): %s' % (c, len(items),
                                  ', '.join(sorted(set(i['published'] or 'no date' for i in items)))))
A('')
other = Counter(o['rule'] for o in a
                if o['rule'].startswith('ABSENT') and 'no folder for' not in o['rule'])
for k, v in other.most_common():
    A('  %s  (%d)' % (k, v))

io.open('out/TES-YouTube-Missing.txt', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('wrote', len(a), 'rows')
print('edited, no finished cut anywhere:',
      sum(1 for o in ed if o['state'].startswith('NO')))
