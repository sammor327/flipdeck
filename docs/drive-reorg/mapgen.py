# -*- coding: utf-8 -*-
import json, io, re, csv, os
import units as U

dr = U.load()
ul = U.units(dr)
nas = [p for p, d in json.load(io.open('nas.json', encoding='utf-8')) if d]


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower().strip())


ZERO_RE = re.compile(r'-0(\d)')


def loose(s):
    """Normalise so 2025-8-OGS and 2025-08-OGS, EP 7 and EP7, match."""
    return norm(ZERO_RE.sub(r'-\1', s))


nasleaf = set(norm(p.split('/')[-1]) for p in nas)
nasloose = set(loose(p.split('/')[-1]) for p in nas)
sizes = json.load(io.open('sizes.json', encoding='utf-8'))

SERIES = {
    '2025-06 TheWinningPoint Podcast': ('Main Shows/The Winning Point Podcast', 'Mirrors NAS.'),
    '2025-08 BattlefieldBreakdown': ('Main Shows/Battlefield Breakdown', 'Mirrors NAS. Series folder gains the space the NAS version has.'),
    '2026-1 First40': ('Main Shows/First40', 'Mirrors NAS.'),
    '2026-3 DeckTechs': ('Main Shows/DeckTechs', 'Mirrors NAS.'),
    '2026-1 Sideways Showdown': ('Sideways Showdown', 'Mirrors NAS.'),
    '2025-12 Set Review': ('Set Review', 'Mirrors NAS.'),
    '2025-08 Co-Streams': ('Live Broadcast Event/Co-Streams', 'Mirrors NAS.'),
    '2026-3 Interviews': ('Player Interviews', 'Mirrors NAS.'),
    '2026-05 The Sixth Gig': ('Main Shows/The Sixth Gig', 'NEW placement. The NAS filed The Sixth Gig as a one-off under Catchall/2026. It has an EP0, so it is a show: filed under Main Shows.'),
}

EVENT_TO_RECUR = {
    '2026-07 Convergence #1': ('Live Broadcast Event/Convergence/2026-07 Convergence #1', 'Mirrors NAS.'),
    '2026-08 Convergence #2': ('Live Broadcast Event/Convergence/2026-08 Convergence #2', 'NEW. Second Convergence, same series folder as #1.'),
    '2026-08 Magma Chamber 2v2': ('Live Broadcast Event/Magma Chamber/2026-08 Magma Chamber 2v2', 'Mirrors NAS.'),
    '2026 Casanova Channel': ('Live Personal Streams/Casanova Channel', 'NEW placement. The two dated streams inside move up into the Casanova Channel series and this undated wrapper folder goes away.'),
    '2026-04 Cas Live Streams': ('Live Personal Streams/Casanova Channel/2026-04 Cas Live Streams', 'NEW placement. Empty on Drive: fill it or delete it.'),
}

CATCH_TO_RECUR = {
    '2026-10-02 Cas Livestream': ('Live Personal Streams/Casanova Channel/2026-10-02 Cas Livestream', 'NEW placement. A Cas personal stream, not a one-off video.'),
    '2026-10-12_CasWeekLivestream': ('Live Personal Streams/Casanova Channel/2026-10-12 Cas Week Livestream', 'NEW placement. The Tue/Wed/Thu weekly stream. Underscore removed to match every other folder.'),
    '2026-10 Cecilia Interview': ('Player Interviews/2026-10 Cecilia Interview', 'NEW placement. Interviews live in Player Interviews.'),
    '2026-02 Randy Interivew and Deck Tech': ('Player Interviews/2026-02 Randy Interview and Deck Tech', 'NEW placement and typo fix (Interivew). The NAS left this in Catchall/2026; it is an interview.'),
    '2026-09 Cas Nova Tournament': ('Live Personal Streams/Casanova Channel/2026-09 Cas Nova Tournament', 'NEW placement. Cas playing his own tournament.'),
    '2026-9 CasVsFreshlobster': ('Live Personal Streams/Casanova Channel/2026-09 Cas vs Freshlobster', 'NEW placement, month zero-padded, words separated.'),
    '2026-8 Cas Sliced': ('Live Personal Streams/Casanova Channel/2026-08 Cas Sliced', 'NEW placement, month zero-padded.'),
}

ADS = {
    '20-09 Riftatlas Ads': ('Resources/Advertiments and Reads/2026-09 RiftAtlas Ads', 'NEW placement and BROKEN DATE: the folder reads "20-09", no year. Ads belong with the other reads in Resources. Confirm the year.'),
    '2026-3-ADReads': ('Resources/Advertiments and Reads/2026-03 Ad Reads', 'NEW placement, month zero-padded.'),
    '2026-9 Endgame Ad Read': ('Resources/Advertiments and Reads/2026-09 Endgame Ad Read', 'NEW placement, month zero-padded.'),
    '2026-8 Vegas Singles AD': ('Resources/Advertiments and Reads/2026-08 Vegas Singles Ad', 'NEW placement, month zero-padded.'),
}

# Explicit per-folder decisions, keyed by the Drive path below TES-CONTENT/.
# (target path under Turn'em Sideways, status, note)
DECIDE = {
 'Live Streams + Events/2025/2025-12 Houston Regional Qualifier': (
   'Live Streams + Events/2025/2025-12 Riftbound RQ Houston', 'DUPLICATE: delete after verifying',
   'FULL DUPLICATE of 2025-12 Riftbound RQ Houston: 1,418 files, 118.62 GB, byte-for-byte the same tree but separate File IDs, so it is 118 GB of real storage. Keep the Riftbound RQ Houston spelling, verify, then delete this one. Biggest single reclaim on the drive.'),
 'Live Streams + Events/2025/2025-12 Riftbound RQ Houston': (
   'Live Streams + Events/2025/2025-12 Riftbound RQ Houston', 'KEEP (duplicate pair)',
   'Keep this spelling. Its twin, 2025-12 Houston Regional Qualifier, is the copy to delete.'),
 'Live Streams + Events/2026-09 Las Angeles Regional Qualifier': (
   'Live Streams + Events/2026/2026-09 Riftbound RQ Los Angeles', 'RENAME and merge',
   'Holds all 946 GB of the LA RQ, but the name misspells Los Angeles as "Las Angeles" and does not match the RQ convention. Rename into the empty 2026-09 Riftbound RQ Los Angeles folder.'),
 'Live Streams + Events/2026-09 Riftbound RQ Los Angeles': (
   'Live Streams + Events/2026/2026-09 Riftbound RQ Los Angeles', 'EMPTY: merge target',
   'Correct name, zero files. This is the name to keep: move the 946 GB from 2026-09 Las Angeles Regional Qualifier into it.'),
 'Footage and Video Catchall/2026-09 LA Riftbound RQ': (
   'Live Streams + Events/2026/2026-09 Riftbound RQ Los Angeles', 'EMPTY: delete',
   'Third folder for the same LA RQ, empty, and it has a trailing space in the name. Delete.'),
 'Live Streams + Events/2026-08 RQ Singapore': (
   'Live Streams + Events/2026/2026-09 Riftbound RQ Singapore', 'MERGE: confirm first',
   'Only 1.55 GB against 537 GB in 2026-09 Riftbound RQ Singapore, and dated a month earlier. Probably pre-event prep that was filed separately. Confirm, then fold into the September folder.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/6-01-2026 EP49': (
   'Recurring Content/Main Shows/The Winning Point Podcast/6-01-2026 EP49', 'DUPLICATE EPISODE NUMBER',
   'Two folders both called EP49: this one (72.67 GB, 180 files) and 6-2-2026 EP49 (51.22 GB, 62 files). Different contents, so one of them is really EP49 and the other is a re-record or a mislabel. Decide which, renumber the other.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/6-2-2026 EP49': (
   'Recurring Content/Main Shows/The Winning Point Podcast/6-2-2026 EP49', 'DUPLICATE EPISODE NUMBER',
   'See 6-01-2026 EP49. Both claim EP49.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/1-27-2025 EP32': (
   'Recurring Content/Main Shows/The Winning Point Podcast/1-27-2026 EP32', 'WRONG YEAR',
   'Dated 2025 but it sits between EP31 on 1-20-2026 and EP33 on 2-3-2026. The year is wrong. Same bug on the NAS.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/2-17-2025 EP35': (
   'Recurring Content/Main Shows/The Winning Point Podcast/2-17-2026 EP35', 'WRONG YEAR',
   'Dated 2025 but it sits between EP34 on 2-11-2026 and EP36 on 3-4-2026. Same bug on the NAS.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/5-5-2026 WP45': (
   'Recurring Content/Main Shows/The Winning Point Podcast/5-5-2026 EP45', 'RENAME',
   'The only episode called WP instead of EP.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/2025/8-7-2025': (
   'Recurring Content/Main Shows/The Winning Point Podcast/2025/8-7-2025 EP9', 'DUPLICATE: 2 stray files',
   'Undated-looking stub holding 2 files, 0.05 GB, next to the real 8-7-2025 EP9 (209 GB). Move the two files in and delete the stub.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/2025/9-8-2025 EP 14': (
   'Recurring Content/Main Shows/The Winning Point Podcast/2025/9-8-2025 EP14', 'RENAME',
   'Space between EP and the number. Same for 1-12-2026 EP 30 and BB 10-13-2025 EP 7.'),
 'Reoccurring Content/2025-06 TheWinningPoint Podcast/1-12-2026 EP 30': (
   'Recurring Content/Main Shows/The Winning Point Podcast/1-12-2026 EP30', 'RENAME',
   'Space between EP and the number.'),
 'Reoccurring Content/2025-08 BattlefieldBreakdown/1-26-2025 EP10': (
   'Recurring Content/Main Shows/Battlefield Breakdown/1-26-2026 EP10', 'WRONG YEAR',
   'Dated 2025 but it sits between EP9 on 12-8-2025 and EP11 on 05-18-2026. Same bug on the NAS.'),
 'Reoccurring Content/2025-08 BattlefieldBreakdown/10-13-2025 EP 7': (
   'Recurring Content/Main Shows/Battlefield Breakdown/10-13-2025 EP7', 'RENAME',
   'Space between EP and the number.'),
 'Reoccurring Content/2026-1 First40/5-14 Pyke': (
   'Recurring Content/Main Shows/First40/5-22 Pyke', 'EMPTY: delete',
   'Empty. The real Pyke F40 is 5-22 Pyke, 26.70 GB.'),
 'Reoccurring Content/2026-1 First40/4-30 Vex': (
   'Recurring Content/Main Shows/First40/4-30 Vex', 'DUPLICATE: confirm first',
   'Two Vex folders, 4-30 Vex (25.46 GB) and 5-22 Vex (25.41 GB), nearly the same size. Almost certainly one shoot filed twice. Confirm and keep one.'),
 'Reoccurring Content/2026-1 First40/5-22 Vex': (
   'Recurring Content/Main Shows/First40/5-22 Vex', 'DUPLICATE: confirm first',
   'See 4-30 Vex.'),
 'Reoccurring Content/2026-1 First40/F40-EKKO': (
   'Recurring Content/Main Shows/First40/F40-Ekko', 'RENAME',
   'All-caps legend name. The Radiance batch uses three different cases: F40-EKKO, F40-MORDE, F40-Ziggs. Settle on F40-<Legend>.'),
 'Reoccurring Content/2026-1 First40/F40-MORDE': (
   'Recurring Content/Main Shows/First40/F40-Mordekaiser', 'RENAME',
   'All-caps and abbreviated. Spell the legend out.'),
 "Reoccurring Content/2026-1 First40/F40-K'sante": (
   "Recurring Content/Main Shows/First40/F40-K'Sante", 'RENAME',
   "Riot spells it K'Sante with a capital S."),
 'Reoccurring Content/2026-1 First40/1-9 Renta Glasc': (
   'Recurring Content/Main Shows/First40/1-9 Renata Glasc', 'RENAME',
   'Legend is Renata Glasc, not Renta. Same typo on the NAS.'),
 'Reoccurring Content/2026-3 DeckTechs/Ashen Teemo Decktech': (
   'Recurring Content/Main Shows/DeckTechs/AshenOCE Teemo Deck Tech', 'DUPLICATE: merge',
   'Same deck tech as AshenOCE Teemo Deck Tech (2.86 GB, 8 files). This one holds a single 1.95 GB file. Merge into the AshenOCE folder.'),
 'Reoccurring Content/2026-3 DeckTechs/Linsanity Diana': (
   'Recurring Content/Main Shows/DeckTechs/Linsanity Diana Deck Tech', 'DUPLICATE: merge',
   'Split across two folders: Linsanity Diana (1.05 GB, 9 files) and Linsanity Diana Deck Tech (0.19 GB, 2 files). Merge under the Deck Tech name the rest of the series uses.'),
 'Reoccurring Content/2026-3 DeckTechs/Tee Garen Decktech': (
   'Recurring Content/Main Shows/DeckTechs/Tee Garen Deck Tech', 'RENAME',
   'Decktech as one word. Every other folder is Deck Tech.'),
 'Reoccurring Content/2026-3 DeckTechs/TheVeryBestGamer Jax Deck Tech': (
   'Recurring Content/Main Shows/DeckTechs/TheVeryBestGamer Jax Deck Tech', 'RENAME',
   'Trailing space in the folder name.'),
 'Footage and Video Catchall/2026-6-JhinGutterPalace': (
   'Recurring Content/Main Shows/DeckTechs/Jhin Gutter Palace', 'DUPLICATE: merge',
   'The same deck tech exists twice: 16.30 GB here in the Catchall and 3.21 GB under DeckTechs/Jhin Gutter Palace. It is a deck tech, so merge it into the series folder.'),
 'Reoccurring Content/2026-1 Sideways Showdown/CNvsWorld': (
   'Live Streams + Events/2026/2026-07 CNvsTheWorld', 'DUPLICATE: merge',
   'CN vs the World is filed twice: here under Sideways Showdown (2.36 GB, 177 files) and as the event 2026-07 CNvsTheWorld (1.20 GB, 11 files). Pick one home. It was an event, so the event folder.'),
 'Reoccurring Content/2026-3 Interviews/Grenton FAQ Interview': (
   'Recurring Content/Player Interviews/2026-04 Grenton FAQ Interview', 'RENAME: add date prefix',
   'The NAS already has the dated form. Every other interview carries a YYYY-MM prefix.'),
 'Reoccurring Content/2026-3 Interviews/Primatisism Interview': (
   'Recurring Content/Player Interviews/2026-05 Primatisism Interview', 'RENAME: add date prefix',
   'Dated form to match the NAS. Note the handle is spelled three ways across the drive: Primatisism here, Prismatism on the Draven deck tech, Prismaticism in the packaging notes. Confirm which is right and fix all three.'),
 'Reoccurring Content/2026-3 Interviews/SAMDSHERMAN INTERVIEW': (
   'Recurring Content/Player Interviews/2026-03 SamdSherman Interview', 'RENAME: add date prefix',
   'All caps, no date. The NAS has 2026-03 SamdSherman.'),
 'Footage and Video Catchall/2026-10 Blevins Prerift': (
   'Recurring Content/Main Shows/Pre-Rift/2026-10 Blevins Pre-Rift', 'NEW SERIES',
   'Pre-Rift happens four times as separate Catchall one-offs: 2026-07-PreRiftBlevins, 2026-4 Unleashed Pre-Rift, 2026-7 AnuSam-PreRift and this one. Four instances is a series. Proposing Main Shows/Pre-Rift.'),
 'Footage and Video Catchall/2026-07-PreRiftBlevins': (
   'Recurring Content/Main Shows/Pre-Rift/2026-07 Blevins Pre-Rift', 'NEW SERIES',
   'See 2026-10 Blevins Prerift. Fourth instance of the same format.'),
 'Footage and Video Catchall/2026-4 Unleashed Pre-Rift': (
   'Recurring Content/Main Shows/Pre-Rift/2026-04 Unleashed Pre-Rift', 'NEW SERIES',
   'See 2026-10 Blevins Prerift.'),
 'Footage and Video Catchall/2026-7 AnuSam-PreRift': (
   'Recurring Content/Main Shows/Pre-Rift/2026-07 Anu and Sam Pre-Rift', 'NEW SERIES',
   'See 2026-10 Blevins Prerift.'),
 'Footage and Video Catchall/2026-8 Vendetta Deck Techs': (
   'Recurring Content/Main Shows/DeckTechs/2026-08 Vendetta Deck Techs', 'NEW placement',
   'Three deck techs (Peter Renekton, Alanzq Mel, GhosterDriver Zed) filed in the Catchall instead of the DeckTechs series. Alanzq Mel also already has its own DeckTechs folder, so check for overlap.'),
 'Footage and Video Catchall/2026-3 Las Vegas Deck Techs': (
   'Recurring Content/Main Shows/DeckTechs/2026-03 Las Vegas Deck Techs', 'NEW placement',
   'Deck techs filed in the Catchall instead of the series folder.'),
 'Footage and Video Catchall/2025/2025-09 Deck Techs': (
   'Recurring Content/Main Shows/DeckTechs/2025-09 Deck Techs', 'NEW placement',
   'Deck techs filed in the Catchall instead of the series folder. The NAS spells it 2025-9.'),
}

YEAR_RE = re.compile(r'^(20[0-9][0-9])')
PAD_RE = re.compile(r'^(20[0-9][0-9])-([0-9])(?![0-9])')


def yearof(name):
    m = YEAR_RE.match(name)
    return m.group(1) if m else None


def monthfix(name):
    m = PAD_RE.match(name)
    if not m:
        return name
    return name[:5] + '0' + name[5:]


rows = []
for u in ul:
    parts = u.split('/')
    tree = parts[1]
    leaf = parts[-1].rstrip()
    files, bytes_ = sizes[u]
    tgt = ''
    note = ''
    if tree == 'Footage and Video Catchall':
        if parts[2] == 'Shorts':
            tgt = 'Footage and Video Catchall/2026/2026-08 Shorts Bin/' + leaf
            note = 'NEW placement. The loose top-level Shorts folder becomes a dated Shorts Bin project, matching 2025-11 SamsShortBin.'
        elif leaf in CATCH_TO_RECUR:
            tgt = 'Recurring Content/' + CATCH_TO_RECUR[leaf][0]
            note = CATCH_TO_RECUR[leaf][1]
        elif leaf in ADS:
            tgt, note = ADS[leaf]
        else:
            fixed = monthfix(leaf)
            y = yearof(fixed) or '2026'
            tgt = 'Footage and Video Catchall/%s/%s' % (y, fixed)
            if fixed != leaf:
                note = 'Month zero-padded so the folder list sorts in date order.'
            if leaf != parts[-1]:
                note = (note + ' Trailing space in the folder name removed.').strip()
    elif tree == 'Live Streams + Events':
        if leaf in EVENT_TO_RECUR:
            tgt = 'Recurring Content/' + EVENT_TO_RECUR[leaf][0]
            note = EVENT_TO_RECUR[leaf][1]
        else:
            fixed = monthfix(leaf)
            y = yearof(fixed) or '2026'
            tgt = 'Live Streams + Events/%s/%s' % (y, fixed)
            if fixed != leaf:
                note = 'Month zero-padded.'
    elif tree == 'Reoccurring Content':
        series = parts[2]
        if series in SERIES:
            cat, snote = SERIES[series]
            tgt = 'Recurring Content/%s/%s' % (cat, '/'.join(parts[3:]))
            note = snote
        else:
            tgt = 'Recurring Content/UNMAPPED/' + '/'.join(parts[2:])
            note = 'No NAS category covers this series. Needs a decision.'
    elif tree == 'Written Content':
        tgt = 'Written Content/' + leaf
        note = 'Mirrors NAS.'

    key = u[len('TES-CONTENT/'):].rstrip()
    override = DECIDE.get(key)

    if norm(leaf) in nasleaf:
        status = 'In NAS hierarchy'
    elif loose(leaf) in nasloose:
        status = 'In NAS hierarchy, spelled differently'
        note = (note + ' Drive and NAS spell this folder differently (zero-padding or spacing). Pick the padded form.').strip()
    else:
        status = 'NEW (not on NAS)'
    if files == 0 and not override:
        status = 'EMPTY FOLDER'
        note = (note + ' Zero files. Either it never got used or the content lives elsewhere: delete or fill.').strip()
    if override:
        tgt, status, note = override
    rows.append({'drive': u, 'target': tgt, 'status': status,
                 'files': files, 'gb': round(bytes_ / 1e9, 2), 'note': note})

os.makedirs('out', exist_ok=True)
with io.open('out/TES-Hierarchy-Map.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(['Current Drive path', 'Proposed target path', 'Status', 'Files', 'Size (GB)', 'Note'])
    for r in rows:
        w.writerow([r['drive'], r['target'], r['status'], r['files'], r['gb'], r['note']])

json.dump(rows, io.open('rows.json', 'w', encoding='utf-8'))
print('map rows', len(rows))
print('new', sum(1 for r in rows if r['status'].startswith('NEW')))
print('empty', sum(1 for r in rows if r['status'] == 'EMPTY FOLDER'))
print('unmapped', sum(1 for r in rows if 'UNMAPPED' in r['target']))
