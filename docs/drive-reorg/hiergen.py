# -*- coding: utf-8 -*-
"""Build the proposed target folder hierarchy text file from the mapping."""
import json, io, re, os

rows = json.load(io.open('rows.json', encoding='utf-8'))
nas = set(p for p, d in json.load(io.open('nas.json', encoding='utf-8')) if d)
nasrel = set(p[len("Turn'em Sideways/"):] for p in nas if p.startswith("Turn'em Sideways/"))

DROP = ('EMPTY: delete', 'DUPLICATE: delete after verifying', 'DUPLICATE: 2 stray files')

# collect every target path, and remember which rows land there
tree = {}
for r in rows:
    if r['status'] in DROP:
        continue
    t = r['target']
    if not t:
        continue
    tree.setdefault(t, []).append(r)

# add the fixed scaffolding the NAS defines even where Drive has nothing yet
SCAFFOLD = [
    'Footage and Video Catchall/2025', 'Footage and Video Catchall/2026',
    'Live Streams + Events/2025', 'Live Streams + Events/2026',
    'Recurring Content/Live Broadcast Event/Co-Streams',
    'Recurring Content/Live Broadcast Event/Convergence',
    'Recurring Content/Live Broadcast Event/Magma Chamber',
    'Recurring Content/Live Personal Streams/Casanova Channel',
    'Recurring Content/Live Personal Streams/Charmer Channel',
    'Recurring Content/Main Shows/Battlefield Breakdown',
    'Recurring Content/Main Shows/DeckTechs',
    'Recurring Content/Main Shows/First40',
    'Recurring Content/Main Shows/Pre-Rift',
    'Recurring Content/Main Shows/The Sixth Gig',
    'Recurring Content/Main Shows/The Winning Point Podcast',
    'Recurring Content/Main Shows/The Winning Point Podcast/2025',
    'Recurring Content/Player Interviews',
    'Recurring Content/Set Review',
    'Recurring Content/Sideways Showdown',
    'Resources/Advertiments and Reads', 'Resources/Brand Assets',
    'Resources/Card Library', 'Resources/Graphics and Overlays',
    'Resources/Music', 'Resources/Photos', 'Resources/Presets',
    'Resources/QuickShow', 'Resources/Riftbound Assets',
    'Resources/Social Posts and Templates', 'Resources/Sound Effects',
    'Written Content', 'Written Content/Resources',
]

allpaths = set()
for t in list(tree) + SCAFFOLD:
    parts = t.split('/')
    for i in range(1, len(parts) + 1):
        allpaths.add('/'.join(parts[:i]))

NEWISH = ('NEW', 'RENAME', 'DUPLICATE', 'WRONG YEAR', 'MERGE', 'EMPTY')


def tagfor(p):
    if p in nasrel:
        return ''
    rs = tree.get(p, [])
    if not rs:
        return '[NEW LAYER]'
    st = rs[0]['status']
    if st.startswith('In NAS'):
        return ''
    if any(st.startswith(x) for x in NEWISH):
        return '[%s]' % st
    return ''


def sortkey(name):
    return (0, name) if re.match(r'^(20[0-9][0-9]|[0-9])', name) else (1, name.lower())


lines = []
lines.append("TES-CONTENT target folder hierarchy")
lines.append("Built %s from the Google Shared Drive audit of 13 Oct 2026 (42,911 rows)" % '13 Oct 2026')
lines.append("laid over the NAS Folder-Hierarchy export of the same day.")
lines.append("")
lines.append("Folders only, down to the project folder. What lives inside a project does not change here.")
lines.append("Tags:")
lines.append("  [NEW LAYER]  structural folder the Drive does not have yet")
lines.append("  [NEW ...]    project the NAS hierarchy has never seen")
lines.append("  [RENAME ...] same project, different name on Drive")
lines.append("  [DUPLICATE]  filed more than once")
lines.append("  [EMPTY ...]  folder with zero files")
lines.append("")
lines.append("Turn'em Sideways/")


def walk(prefix, depth):
    kids = sorted({p for p in allpaths
                   if p.startswith(prefix + '/') and p.count('/') == prefix.count('/') + 1}
                  if prefix else
                  {p for p in allpaths if '/' not in p},
                  key=lambda p: sortkey(p.split('/')[-1]))
    for k in kids:
        tag = tagfor(k)
        lines.append('    ' * depth + k.split('/')[-1] + '/' + (('   ' + tag) if tag else ''))
        walk(k, depth + 1)


walk('', 1)
os.makedirs('out', exist_ok=True)
io.open('out/TES-Folder-Hierarchy-Target.txt', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('hierarchy lines', len(lines))
print('folders', len(allpaths))
print('new layers', sum(1 for p in allpaths if p not in nasrel and not tree.get(p)))
