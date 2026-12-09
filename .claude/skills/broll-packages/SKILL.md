---
name: broll-packages
description: >
  Build rendered b-roll packages for players from the B-Roll Player Dossier (a Google Doc): one 1920x1080 file
  per player, with a slate before every moment, generous handles on both sides of each moment, a clips folder,
  a timecoded log CSV and a flags sheet. Covers Trophy and champion moments, Soundbites, Interviews and
  Personality and features, and adds interviews from the Rift Registry footage index that the dossier missed.
  Leaves out Turn'em Sideways (TES) footage and anything marked DO NOT AIR, and flags BLUR / CAUTION moments,
  footage that needs permission, and any source below 1080p. Use whenever someone asks for b-roll, a b-roll
  package, a sizzle or highlight pull, or "all the footage of <player>" from the dossier, even without saying
  "skill". Also use to rerun, resume or extend packages already made this way.
---

# broll-packages

Two scripts do the work, and both are resumable:

1. `scripts/build_spec.py` reads the dossier and the registry and writes one spec per player. A spec is JSON plus
   an EDL CSV. It holds every moment, its handles and its markers, what was left out and why, and the flags.
   It runs anywhere, in seconds.
2. `scripts/render_packages.py` downloads only the stretch of each YouTube video that a spec needs, in the best
   1080p format. Then it makes the slates, encodes the clips, joins everything into one package per player
   and writes the log and flags. It needs a machine that can download from YouTube. Read "Where to render".

## Output, per player

```
<out>/<Tag> - B-Roll Package/
  <Tag> - B-Roll Package (1080p).mp4   head slate, then (slate, clip) for each moment, then an end slate; with chapters
  <Tag> - Package Log.csv              for each moment: package TCs (slate, clip in, MOMENT in, moment out, clip out),
                                       source URL and times, picture, owner, check, air, notes
  <Tag> - Flags.md                     everything an editor must know before cutting, plus what was left out and why
  clips/NN - CATEGORY - <video> <time> - <description>.mp4   each moment on its own, with its handles
  slates/                              the slate PNGs
```

Each slate shows:
- the category, the description and the source link;
- the moment's in and out points on the source, and the handles;
- owner and check code, and the picture size and fps the source came in at;
- a red or orange band for: BLUR, CAUTION, Player/3P permission, UNVERIFIED range, below 1080p, or MISSING footage.

## Rules (these come from the person who asked; keep them)

- **Categories:** use Trophy and champion moments, Soundbites, Interviews, and Personality and features, in that order.
  - Never use the "Turn'em Sideways footage" or "Game links (reference only)" tables.
  - Never use a row with the TES star or a Frame.io link.
- **DO NOT AIR:** anything that contains a DO NOT AIR person is left out. That holds even when the marker sits on another player's row, or appears only in the registry.
  - The dossier has missed markers before. `build_spec.py` checks every range against the whole dossier and the registry, and flags any marker that is missing from a player's own row.
  - A handle is shortened so it stops short of a DO NOT AIR range, and the slate and log say so.
- **BLUR and CAUTION** moments stay in the package, with a warning on the slate.
  - **Player and 3P footage** stays in, flagged "get permission before air".
- **Handles:** default 20 s before and 20 s after every moment, clamped to the length of the VOD. More handle is better than less: never trim handles to save time or disk.
- **Soundbites:** the dossier gives only a start time, so each soundbite is that start plus 20 s (`--soundbite`), plus handles.
- **1080p:** the format order is 1080p first, then higher, then the best available.
  - Every downloaded section is probed.
  - Anything under 1080 lines is flagged in Flags.md, on its slate and in the log, and scaled up so the package stays 1920x1080.
  - Never call a package 1080p without reading the 1080p check line in Flags.md.
- **Long-form:** anything over 30 min (a coaching session, a full VOD review, a guest stream) is listed in Flags.md and not rendered. `--include-longform` renders it too.
  - Exception: a trophy row that is a whole VOD with no located timestamp. That row gets the last 12 min of the VOD (`--trophy-tail`), flagged UNVERIFIED.
- **YouTube:**
  - Never bypass YouTube's protections: no PO-token plugins, no proxies to dodge limits.
  - Never read, print or copy the browser's cookie store.
  - Before downloads use someone's signed-in browser, ask them once. Tell them roughly how much will be downloaded (the dry run prints it).

## Steps

1. **Get the dossier text.** Search Google Drive for the dossier with the Drive connector, then fetch it with `read_file_content`. Save the returned text as-is (UTF-8) to `dossier.md` in the scratchpad.
   - The parser expects exactly that output: markdown with backslash escapes. See `references/dossier-format.md`.
   - Keep the dossier text and the specs out of public repositories. They name players and a person who must not be aired.
2. **Get the registry data** (optional but recommended). From a Rift Registry checkout, use:
   - `Working Files/data/footage.json`, which adds interviews on file that the dossier did not pick;
   - `.claude/skills/rift-vod-clips/scripts/data/streams.json`, which gives VOD lengths and titles.
   Without these, the handles at the end of a VOD are not clamped and the registry cross-check does not run. Say so in the report.
3. **Build the specs:**
   ```
   python scripts/build_spec.py --dossier dossier.md --player <tag or handle> [--player ...] --out specs \
       --footage "<riftregistry>/Working Files/data/footage.json" \
       --streams "<riftregistry>/.claude/skills/rift-vod-clips/scripts/data/streams.json"
   ```
   Read the summary line for each player and the `flags` in each spec. Pass any new kind of flag on to the person.
   - If a player cannot be found, or a category comes back empty when the dossier clearly has rows, the dossier format has probably changed. Fix the parser (see `references/dossier-format.md`); do not hand-edit specs.
4. **Plan the render:** run `python scripts/render_packages.py --spec specs/<A>.json [--spec ...] --out <dir> --dry-run`.
   - It lists every section and estimates disk use. As a guide, three players took about 3.5 h of footage with handles, which needs roughly 70 GB of download cache plus 100 GB of output.
5. **Render** on a machine that can reach YouTube (see "Where to render"):
   ```
   python scripts/render_packages.py --spec specs/<A>.json --spec specs/<B>.json --out "<dir>" \
       --cookies-from-browser firefox --js-runtimes node
   ```
   - Downloads run one at a time, with pauses between them.
   - A bot check or a locked cookie database stops the downloads (exit code 2). Every package is still built, with MISSING slates where footage is absent, and Flags.md says what happened. Wait, refresh the browser session (or close the browser if the cookie database was locked), then rerun the same command. Finished sections and clips are reused.
   - Other options:
     - `--codec prores` gives ProRes 422 HQ `.mov` (about 10x the disk).
     - `--fps 60` forces a frame rate. The default is the highest source fps, snapped to a standard rate.
     - `--source-dir` cuts from full VODs already on disk.
     - `--fast-cuts` copies sections instead of cutting them frame-accurately. It needs less disk, but cuts snap to keyframes. Moments with a shortened handle are always cut accurately.
6. **Check before reporting.** Open Flags.md and read its 1080p line. Spot-check one moment: seek the package to that moment's "package MOMENT in TC" from the log; the picture must be the source at "source moment in".
7. **Report.** Give the path to each package, its runtime and moment count by category, and every flag. Put these flags first:
   - DO NOT AIR exclusions, especially markers that were missing from a player's own row (the dossier should be fixed);
   - BLUR / CAUTION;
   - below 1080p;
   - permission needed;
   - UNVERIFIED;
   - long-form items not rendered.

## Where to render

A cloud Claude Code session cannot download from YouTube. The proxy blocks the video hosts, and YouTube's bot check
blocks anonymous downloads in any case. Vyra can import YouTube links at 1080p, but only whole VODs, and it charges
by the hour of footage. That is not practical when a package needs minutes from dozens of multi-hour VODs.

So: build the specs anywhere, and render on the person's own computer with their signed-in browser, after asking.
Either attach their computer to the session, or give them the exact command.

Needs on that computer:
- Python 3.9+;
- `ffmpeg` and `ffprobe` on PATH;
- `python -m pip install -U "yt-dlp[default]" pillow`;
- Node (for `--js-runtimes node`).

On Windows, Firefox cookies work and Chrome cookies do not. More traps: `references/pitfalls.md`.

## References

- `references/dossier-format.md`: what the parser reads, the markers, check codes and owners, how registry rows are added and deduplicated, and what to change when the dossier changes.
- `references/pitfalls.md`: YouTube and yt-dlp, frame-accurate cuts, keeping picture and log in sync, disk, Windows.
