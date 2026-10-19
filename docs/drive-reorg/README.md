# TES Drive reorganisation, step 1: read the ground truth

Built 13 October 2026 from two inputs:

- **`Google Shared Drive Audit - Content (10-13-2026) - Inventory.csv`** — the live Google shared drive. 42,911 rows, 39,916 files, 2,979 folders, **15.57 TB**. This is what exists.
- **`Folder-Hierarchy.txt`** — a NAS export of the same day, 30,023 entries, 1,983 folders. This is the shape to aim for. It is also roughly two months stale: its newest project is 2026-08 Promising Future and its newest event is the September LA RQ.

Nothing has been moved, renamed or deleted. These are read-only findings.

## Files in here

| File | What it is |
|---|---|
| `TES-Folder-Hierarchy-Target.txt` | The proposed tree, folders only, down to the project folder. Tagged `[NEW LAYER]`, `[NEW …]`, `[RENAME …]`, `[DUPLICATE …]`, `[EMPTY …]`. |
| `TES-Hierarchy-Map.csv` | Every one of the 260 project folders: current Drive path, proposed target path, status, file count, size, and a note for every call that was mine rather than the NAS's. |
| `TES-Final-Exports.csv` / `.txt` | 402 finished videos with their matching transcript, thumbnail and (Winning Point) MP3. |
| `TES-Projects-Missing-Final.csv` | The 132 video projects with no finished video anywhere on the Drive. |
| `*.py` | The scripts, so this is repeatable against a fresh audit instead of being a one-off. |

## The structural gap

The NAS adds two layers the Drive does not have:

1. **A year layer.** `Footage and Video Catchall/2026/<project>` and `Live Streams + Events/2026/<event>`. On the Drive, 2026 projects sit loose at the top of each tree while a `2025` folder sits beside them. 60 Catchall projects and 19 events are currently loose.
2. **A category layer under Recurring Content.** `Main Shows`, `Live Broadcast Event`, `Live Personal Streams`, `Player Interviews`, `Set Review`, `Sideways Showdown`. On the Drive all nine series sit flat.

And the top-level folder itself is spelled **`Reoccurring Content`** on the Drive against `Recurring Content` on the NAS. Reoccurring is not a word in this sense. Renaming it is one operation and fixes 20,364 rows' worth of paths.

## The outliers worth acting on

**1. 118.62 GB duplicated outright.** `Live Streams + Events/2025/2025-12 Houston Regional Qualifier` and `…/2025-12 Riftbound RQ Houston` are both 1,418 files and 118.62 GB. I checked the File IDs: zero overlap, so these are two real copies, not shortcuts. Keep the `Riftbound RQ Houston` spelling. This is the single biggest reclaim available and it needs no judgement call.

**2. The LA RQ lives in three folders.** All 946.68 GB sits in `2026-09 Las Angeles Regional Qualifier`, which misspells Los Angeles. The correctly named `2026-09 Riftbound RQ Los Angeles` is empty, and `Footage and Video Catchall/2026-09 LA Riftbound RQ ` is empty with a trailing space in its name. One folder should survive.

**3. Two episodes both called EP49.** `6-01-2026 EP49` (72.67 GB, 180 files) and `6-2-2026 EP49` (51.22 GB, 62 files). Different contents, so one is a re-record or a mislabel. This one needs you.

**4. Three episodes dated in the wrong year**, on both the Drive and the NAS: WP `1-27-2025 EP32` and `2-17-2025 EP35` sit between 2026 episodes, and BB `1-26-2025 EP10` sits between December 2025 and May 2026. All three should be 2026.

**5. 23 empty folders**, including seven long-titled Catchall folders from August (`2026-8 How to Play Riftbound in 15 Minutes (The Only Guide You Need)` and friends) that contain nothing at all. Those look like titles that got filed as folders before anything was shot.

**6. Duplicate pairs inside series.** `Ashen Teemo Decktech` beside `AshenOCE Teemo Deck Tech`; `Linsanity Diana` beside `Linsanity Diana Deck Tech`; `4-30 Vex` beside `5-22 Vex` at 25.46 and 25.41 GB; an empty `5-14 Pyke` beside `5-22 Pyke`; `Jhin Gutter Palace` in both DeckTechs and the Catchall; CN vs the World in both Sideways Showdown and Live Streams.

**7. One handle, three spellings.** Primatisism, Prismatism and Prismaticism all appear. Confirm which is right and fix all three.

**8. Episode folders use US date order, so they never sort right.** Winning Point and Battlefield Breakdown episodes are named `M-D-YYYY EPnn`, which puts `05-18-2026 EP11` above `1-26-2026 EP10` and `10-13-2025 EP7` above `8-7-2025 EP1`. Every other tree on the drive is `YYYY-MM`. Renaming these to `YYYY-MM-DD EPnn` would make all 56 episode folders sort chronologically, and it matches the `YYYY-MM-DD_SHOWCODE-IDENTIFIER` convention already written into the Notion playbook. I have left the existing names in the target hierarchy rather than assume it: it touches 56 folders and it is your call.

## Placements I made that the NAS has never seen

Everything below is in `TES-Hierarchy-Map.csv` with a note, so you can reverse any of it.

- **`Recurring Content/Main Shows/Pre-Rift`, a new series.** Pre-Rift happens four times as unrelated Catchall one-offs: `2026-07-PreRiftBlevins`, `2026-4 Unleashed Pre-Rift`, `2026-7 AnuSam-PreRift`, `2026-10 Blevins Prerift`. Four instances with a shared name is a series, not four one-offs.
- **`Recurring Content/Live Personal Streams/Casanova Channel`** absorbs seven folders currently scattered across two trees: the `2026 Casanova Channel` wrapper, `2026-04 Cas Live Streams`, `2026-10-02 Cas Livestream`, `2026-10-12_CasWeekLivestream`, `2026-09 Cas Nova Tournament`, `2026-9 CasVsFreshlobster` and `2026-8 Cas Sliced`. The weekly stream is a recurring show now, so it should not keep landing in the Catchall.
- **`Recurring Content/Main Shows/The Sixth Gig`.** The NAS filed it as a Catchall one-off. It has an EP0, which makes it a show.
- **Deck techs pulled out of the Catchall** into the DeckTechs series: `2026-8 Vendetta Deck Techs`, `2026-3 Las Vegas Deck Techs`, `2025-09 Deck Techs`.
- **Interviews pulled out of the Catchall** into Player Interviews: `2026-10 Cecilia Interview` and `2026-02 Randy Interivew and Deck Tech` (typo fixed on the way).
- **Ad reads consolidated** into `Resources/Advertiments and Reads`: `20-09 Riftatlas Ads`, `2026-3-ADReads`, `2026-9 Endgame Ad Read`, `2026-8 Vegas Singles AD`. `20-09` has no year at all, so confirm it before moving it.
- **Months zero-padded** throughout, so `2026-9 Bag Check` becomes `2026-09 Bag Check` and folder lists finally sort in date order.
- **`Footage and Video Catchall/Shorts`** becomes `2026/2026-08 Shorts Bin`, matching the existing `2025-11 SamsShortBin`.

One NAS folder has no Drive counterpart: **`Live Personal Streams/Charmer Channel`** is empty on the NAS and absent from the Drive. Either Charmer content exists somewhere unlabelled, or that folder is aspirational.

## The final-export inventory

**402 finished videos found.** A finished video means one sitting in a `FINALS` / `Finals` / `FINAL` / `Exports` / `DELIVERABLES` folder, which is how TES has filed finished cuts since the first Winning Point episode: 404 of the 411 raw matches came from exactly that convention, and 7 were inferred from a filename saying FINAL or MASTER. Version families in one folder (`V1`, `V2`, `-DRAFT`) are collapsed to one row with the newest kept and the rest listed.

Transcripts, thumbnails and MP3s are matched by filename stem, first inside the same folder, then by exact stem anywhere in the project. I deliberately stopped there. An earlier pass reached across the whole project for any loose transcript and produced confident-looking pairings that were plainly wrong, like every Invasion Release Event video pointing at one Starter Deck transcript.

| | Count |
|---|---|
| Finished videos | 402 |
| …with a matching transcript | 124 |
| …with a matching thumbnail | 162 |
| Complete archive sets (video + transcript + thumbnail, + MP3 for WP) | 85 |
| Video projects with no finished video on the Drive at all | 132 |

Winning Point on its own: 134 finished videos, 81 with an MP3, 67 with a transcript, **54 complete**.

**The transcript gap is the real blocker.** Only 124 of 402 finished videos have one. The rest have to be re-transcribed from the final MP4 before the raws can go, and that is cheap and fully automatable with whisper, which the `tes-short-creation` and `youtube-seo-audit` skills already drive.

**The 132 projects with no finished video are the harder gap**, and some are large: 946 GB of LA RQ, 537 GB of Singapore RQ, 325 GB of Vendetta F40s, 281 GB of Barcelona. Those published from somebody's machine, so the only copy of the finished cut is on YouTube. Each needs its published MP4 pulled back down before anything can be deleted.

**Nothing here is confirmed against YouTube.** The Drive inventory carries no video IDs, so "made it to YouTube" is an inference from the FINALS convention, not a fact. Matching these to real video IDs needs a channel pull, which `youtube-seo-audit` already does.

## Where the 15.57 TB actually is

| | Size | Files |
|---|---|---|
| MP4 (raw VODs, drafts and finals mixed together) | 11.80 TB | 5,917 |
| Camera and ISO originals (mxf, arw, mov, mkv) | 2.47 TB | 7,938 |
| Audio | 0.49 TB | 1,507 |
| Premiere and Audition cache and sidecars | 0.31 TB | 3,730 |
| Project files (prproj, psd, aep, xml) | 0.24 TB | 5,580 |
| Stills and graphics | 0.01 TB | 14,285 |
| Everything else | 0.25 TB | 959 |

The 402 finished videos account for **1.03 TB**. Keeping one version of each instead of all 402 families reclaims **208 GB** on its own. Stills, transcripts and MP3s are rounding errors. So the end state you described, final export plus thumbnail plus transcript plus the Winning Point MP3, is roughly **1.1 TB against 15.57 TB today**.

That number is the prize, and it is also why the order matters: the transcripts and the 132 missing finals have to be in hand before a single raw file is deleted.

## Suggested order of work

1. **Rename `Reoccurring Content` to `Recurring Content`.** One operation, no risk, fixes every path below it.
2. **Create the year and category layers** and move the 79 loose projects into them. Mechanical, driven off `TES-Hierarchy-Map.csv`.
3. **Resolve the 118 GB Houston duplicate and the three LA RQ folders.** Biggest reclaim, needs only a verify.
4. **Settle the judgement calls**: the two EP49s, the two Vexes, the three wrong years, the Primatisism spelling, and whether the seven empty August folders are dead.
5. **Re-transcribe the 278 finished videos that have no transcript.** Automatable today.
6. **Pull the published MP4s for the 132 projects with no final on the Drive.** Needs the YouTube match first.
7. **Only then** zip project files per project and start dropping raws.

Steps 1 to 4 are safe to do now. Steps 5 and 6 are what gate step 7, and step 7 is the one that cannot be undone.

---

# Step 2: the YouTube cross-reference (14 October 2026)

Inputs: `Video Table data.csv` (245 published videos) and `Streams and Live Table data.csv` (74 streams), checked against the same Drive audit. **319 published items.**

Deliverables: `TES-YouTube-vs-Drive.csv` (every item, its folder, how it was matched) and `TES-YouTube-Missing.txt` (the gap lists, grouped).

## Why this was harder than it looks

TES titles are editorial. Drive folders are named after the shoot. "GUTTER PALACE COMBO IS REAL?!?!" lives in `2026-6-JhinGutterPalace`; "We read the rules so you don't have to" lives in `2026-07 July Rules Update Vendetta`. The two naming systems share almost no words, so title-similarity scoring is not usable here. I built one, watched it confidently pair every Invasion Release Event video with a single Starter Deck transcript, and threw it out.

What shipped instead, in order of how much it can be trusted:

| Pass | Items | Trust |
|---|---|---|
| **Keyed** | 178 | A key in the title is also in a folder name: episode number, legend, player handle, city, set, event. Effectively deterministic. |
| **Date-derived** | 49 | The weekly long-form shows. Titles never say which episode they are, but each episode folder maps to one published episode, so these are assigned one-to-one by nearest shoot date before publish. **A hypothesis, not a fact.** |
| **Hand-verified** | 24 | One-offs I checked against the folder list by eye. |
| **Suggested** | 5 | A shared run of characters, flagged "CHECK THIS ONE". |
| **Absent** | 63 | No folder matched. For named series, sets and cities this is a hard negative: all 2,979 folder names were searched. |

## The answer

| | Count |
|---|---|
| Final export present in the matched folder | 74 |
| Final export elsewhere in the same project | 51 |
| Stream VOD, no export expected | 84 |
| **Edited video with a folder but no finished cut** | **42** |
| **No folder on the Drive at all** | **63** (27 edited, 36 streams) |
| Folder exists but is empty | 5 |

**69 edited videos have no finished cut on the Drive.** That is the number that gates the archive plan, and it is the YouTube-side confirmation of the 132 projects found in step 1.

A streamed VOD never had a final export: the published artifact *is* the stream. Counting those as a backlog would invent 84 items of work that do not exist, so they are separated out.

## Clear patterns in what is absent

**Every Chinese co-stream from June 2026 onward has no folder.** Tianjin (Jun 6-7), Beijing National (Jul 18-19), Wuhan (Aug 29-30), Shenyang (Sep 13). The Co-Streams tree stops dead at `2026-05 Xian`. Guangzhou and Beijing 2025 are missing too. That is 14 broadcasts, several over 10 hours, and it looks like a process that quietly stopped rather than fourteen separate oversights.

**Whole events with nothing on the Drive:** Utrecht RQ (4 items, including both day streams), Pro-Play Summit Orlando (2), **Convergence #3** (2 items, 36,122 and 22,769 views, your second and third biggest streams ever), Star Wars Unlimited (3), Riftbrawl LA and Singapore (3), Laughing Dragon Expo (1).

**Individual gaps worth noting:** Sideways Showdown EP4 is on YouTube with 4,720 views and has no folder, while EP0 to EP3 all do. Jarvan IV's First 40 has no folder although the other eight Radiance legends do. The Violetexe Vi deck tech has no folder.

## Where this list is still soft

Four of the 27 "no folder" edited videos run 50 to 71 minutes and publish on the weekly cadence: "RIFTBOUND Just Launched", "Should Aurora be Banned?", "WIN Your Spiritforged Pre-Rift", "WELCOME TO THE LEAGUE OF DRAVEN". Those are almost certainly Winning Point or Battlefield Breakdown episodes that lost the one-to-one date race to another video. They are probably not missing, just mis-assigned. Settling them means opening four folders.

The 49 date-derived pairings should be spot-checked before anything is deleted on their strength. Pick three, open the folder, confirm the cut inside is the video the row claims.
