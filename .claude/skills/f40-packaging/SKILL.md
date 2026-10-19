---
name: f40-packaging
description: >
  Take a freshly recorded TES First 40 (F40) episode from the vMix MultiCorder
  recording to a ready-to-touch-up package in one run: confirm in Notion that
  the record is done (record session, footage on Drive, project stage and Drive
  folder), transcribe and read the decklist off the episode's own plates, build
  the Instagram carousel (tes-instagram-carousel-creation) and the YouTube
  packaging (tes-video-packaging), cut a first slice of the edit (pre-show,
  restarts, ums and dead air out; the big rounded cam, the discussed card on
  screen while Cas explains it (fly-ins on the left, full-screen program when
  Sam highlights the card), following Sam's card rules)
  as a Premiere-importable timeline with every MultiCorder angle sliced on its
  own track plus a 540p preview, deliver it all to the episode's Drive folder,
  and write the packaging onto the episode's Notion project card. Use this
  whenever someone says "F40 packaging", "package the First 40", "I just
  recorded the <legend> First 40", "first slice of the F40", "rough cut the
  F40", points at a `Radiance F40s/<date>_F40-<Legend>/VODS` folder or an
  `F:\Vmix Records\F40-<Legend>` recording, or asks for any one piece of this
  for an F40 (the Notion record check, the card update, the first slice). Not
  for gameplay streams (cas-post-stream), The Winning Point
  (winning-point-slice) or Shorts (tes-short-creation).
---

# F40 Packaging

One F40 recording in. Out: Notion confirms the record, the carousel, the
YouTube package, and a first slice Sam can open in Premiere and finish, all on
Drive and on the episode's Notion card. First 40 is hosted by Cas (on the vMix
Call) with Sam producing; never name Blevins as host.

This skill orchestrates. The craft lives in sibling skills; read each at the
step that needs it:
- `tes-instagram-carousel-creation` for the carousel (step 4).
- `tes-video-packaging` for titles, thumbnails, description, tags, chapters,
  first comment and the machinery check (step 4).

Files here:
- `references/edit-style.md`: how the shipped Radiance F40s were cut (measured
  off the Mordekaiser Premiere project), the track layout the first slice
  writes, and what it deliberately leaves for Sam. Read before step 5.
- `references/notion-records.md`: ids, the record/project/calendar rows, and
  the template for the packaging on the project card. Read before steps 1 and 7.
- `scripts/`: the first-slice pipeline (order in step 5) plus `map_times.py` and
  `check_speech.py` (whisper run cold on a stretch or on a cut's join: steps 2 and 5).

## Rules that do not bend

- **Nothing is published.** This skill never uploads to YouTube or posts to
  Instagram, and never changes a video's visibility.
- **The first slice is a first slice.** It is cut for Sam to touch up in
  Premiere, not a master. Say what it did not do (step 8).
- **Never read big files back from `G:\`.** Drive's download quota is shared
  with the editors and runs out (it did on 10-15 and again 10-16 at 3:10 PM).
  vMix records on this PC first: work from `F:\Vmix Records\F40-<Legend>\`.
  Uploading to Drive is fine. Check `%LOCALAPPDATA%\Google\DriveFS\Logs\drive_fs.txt`
  for recent `quotaExceeded` before pulling anything from Drive.
- **Copy rules:** no em dashes anywhere (copy, captions, Notion), card names
  exactly as printed, Drive links in Notion end `?usp=sharing`.
- **Notion rows are created with their data source as the parent**, then
  fetched back and checked (a row with no properties is a failed create).
- **Never `rm -rf` an output folder**; render scripts delete only what they wrote.

## Before you start

- **Which legend, and which recording.** The Drive folder is
  `G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\First40\Radiance F40s\<air date>_F40-<Legend>\`
  (`VODS/` holds the MultiCorder files and the `MultiCorder - Timeline ... .xml`).
  The local copy is `F:\Vmix Records\F40-<Legend>\` (vMix names the folder when
  recording starts). Confirm by content, not by folder name: a 30 s contact sheet
  of Output 1 (one `-ss <t> -frames:v 1` seek per tile from 5:00 to the end, tiled
  with Pillow: ffmpeg-static here has no `-pattern_type glob`, about a minute)
  shows the legend card, the MAIN / MAYBE BOARD plates and when they are up; one
  frame at 10:00 is not enough (Orianna's was the cam). Read the MultiCorder
  log (`logs/`) for the start time and length. On 10-16 the operator said "Ziggs"
  while the recording that had just finished was Orianna's; the Ziggs one was
  from 10-14. When the words and the files disagree, say which one you are doing.
- **Batch folder:** `video review/<MM-DD record date> F40 <Legend>/` with
  `work/`, `transcripts/`, `carousel/`, `First Slice/`, `DECKLIST.txt`,
  `slice.json`, `cards.json`, `PACKAGING - F40 <Legend>.md`.
- **Tools:** `py -3.14` has numpy, Pillow and torchaudio (CPU);
  `C:\Users\sammo\source\repos\sammor327\tes-media-library\.venv\Scripts\python.exe`
  has faster-whisper on the GPU. ffmpeg/ffprobe from `node_modules`
  (`ffmpeg-static/ffmpeg.exe`, `@remotion/compositor-win32-x64-msvc/ffprobe.exe`).
  `py -3` (3.9) has no numpy.
- **MultiCorder angles** (same on every F40 so far): `MultiCorder2 - Call ...`
  is Cas's cam and mic (1280x720 30p; the edit's only audio), `MultiCorder7 -
  Output 1` is the vMix program with every graphic, `MultiCorder8 - Output 2`
  is the clean 1BOX cam-on-arrows shot, Outputs 3 and 4 vary (Ziggs: 58 MB
  each, Orianna: 5.4 GB each).
- **Split recordings.** vMix restarts every file at 30 min (`RestartInterval: 30`
  in the log), so a recording over 30:00 has a `00000` (30:00) and a `00001` part
  per angle (Orianna: 30:55, the last 55 s in `00001`, holding the outro). Do not
  join them: list both parts per angle in `angles.json` (step 5), build the wav
  from both (step 2) and give `scan_angles.py` both joined by `|`. Every part
  keeps its own offset from the vMix timeline XML; vMix leaves 0-4 frames between
  parts (Orianna's Call: 4), and a keep across the split becomes two clips per
  track. The XMLs then still point at the untouched originals on F: and in VODS.

Keep a task list; long steps (scans, transcription, renders) run in the background.

## 1. Confirm the record in Notion

Find the episode's Projects row (`<time> F40 - <Legend>`) and its Record
session (`references/notion-records.md` has the queries). Then:
- Check Drive has every MultiCorder file with the same byte size as the local
  copy (`search_files` with `parentId` of `VODS/`; a size under `G:\` is not proof).
- Record session: State `Recorded`, `Footage offloaded` ticked, and a Notes line
  with the real record time and length from the MultiCorder log (plans drift:
  Ziggs was booked 15:30-17:00 and recorded 8:05-8:34 PM).
- When the linked session is not where it was recorded (a different day or
  session: Orianna was booked on the 15 Oct Cas Stream and recorded 16 Oct
  3:53 PM in the slot held for the Riven record), do not flip that row: create
  `<YYYY-MM-DD> F40 record: <Legend>` in Record Sessions (Recorded, Footage
  offloaded, the real times, Setup Studio, Talent Cas + Sam, Projects the episode),
  point the project's `Record session` at it, and add an "Update <D Mon>:" line to
  the old row's Notes. Name any other booking the slot was held for in the report.
- Project: Stage `Record` -> `Edit` (leave it if already past Record), and the
  `Drive folder` property set to the episode folder (`?usp=sharing`).
Fetch both back and check. Tell the operator in one line what was confirmed.

## 2. Transcribe and align

The wav must sit on the **vMix timeline clock**, the clock `build_xml.py` and
`render_preview.py` cut on: delay the Call audio by its `<start>` in the vMix
timeline XML (frames at 60) and, for a split recording, pad part 1 out to part
2's `<start>` before appending it. One part (Ziggs, `<start>` 0) is the plain
extract; Orianna's Call parts started at frames 4 and 108010:

```bash
ffmpeg -i "<Call 00000>.mp4" -i "<Call 00001>.mp4" -filter_complex "[0:a]aresample=16000,pan=mono|c0=0.5*c0+0.5*c1,adelay=delays=<start1/60*16000>S:all=1,apad=whole_dur=<start2/60>[a];[1:a]aresample=16000,pan=mono|c0=0.5*c0+0.5*c1[b];[a][b]concat=n=2:v=0:a=1[o]" -map "[o]" -c:a pcm_s16le work/call16k.wav
<venv python> scripts/transcribe_verbatim.py work/call16k.wav transcripts/<legend>-verbatim.json --hot "<Legend>, <legend title>"
py -3.14 scripts/envelope.py work/call16k.wav work/env_db.npy
py -3.14 scripts/align_words.py transcripts/<legend>-verbatim.json work/call16k.wav work/env_db.npy transcripts/<legend>-aligned.json
```

large-v3-turbo on the GPU takes 1-5 min for 30 min (Orianna: 4 min, with the
angle scan reading F: at the same time); MMS alignment about 5 min on CPU. Write
a plain `[MM:SS.ss] text` transcript for the agents. The recording starts with
Cas and Sam setting up (often 5+ min) and whisper invents loops over silence
there ("you, you, you"); the show starts at the cold open.

**Do not trust the verbatim pass's repeats.** Its disfluency prompt makes it loop
phrases Cas said once ("I've had lines where" x9, "be able to" x9, "Now on to the
Chosen Champions" x2), with the copies squeezed into the time of one, and it
also smooths over real stumbles ("whatever other, whatever other"). Before you
mark a restart, run every repeated phrase through
`<venv python> scripts/check_speech.py work/call16k.wav regions <s-e> ...`
(whisper run cold on just that stretch), and look at the envelope: one
continuous voiced island the length of one phrase is a loop. Pauses that
`build_cuts` reports as "left alone (sound whisper did not transcribe)" are
where the dropped stumbles hide. Whisper also hears "Bye." over digital silence
at the end: Orianna's Call audio went to -120 dB right after "...the next
episode of First 40.", so read `showEnd` off the envelope, not the words.

## 3. Decklist off the plates

The episode's own MAIN BOARD and MAYBE BOARD plates in Output 1 are the source
of truth. Find them on the 30 s contact sheet from "Before you start" (a
`fps=1/15` filter decodes the whole 5 GB file and is much slower than seeks),
grab the clean plates at full res
(`-ss <t> -frames:v 1`; pick a tile with no pop-up and no transition streak),
read every card and count, zoom the CHAMPION thumbnail
(the printing is not always the obvious one). 39 main + champion = 40, 3
battlefields, 12 runes. Write `DECKLIST.txt` (legend, champion, main, battlefields
in blind / going first / going second order from what Cas says, runes, maybe
board). Resolve every name against `H:\Riftbound\sideways-flyin\index.json`
(the Fly-In card library: one PNG per printing, `cards/<printId>.png`).

## 4. Carousel and packaging (in parallel)

These two are independent of the edit, so hand each to a background agent with
a complete brief while you cut the first slice:
- **Carousel:** `tes-instagram-carousel-creation`, deck `f40-<legend>`, modelled
  on the latest Radiance entry; inputs DECKLIST.txt, the plate grabs and the
  transcript; deliver the 7 PNGs + `CAPTION.md` to `carousel/`. Look at the PNGs
  yourself when it reports.
- **Packaging:** `tes-video-packaging`, modelled on the Radiance
  `PACKAGING - F40 <Legend>.md` files in `video review/10-11 First40s Radiance/`;
  CHAPTERS in source time plus `chapters.source.json`
  (`[{"source": s, "label": ...}]`), because the cut's clock does not exist yet.
  Leave `[PILTOVER URL]` (the DECKLIST line; Piltover saving is a separate,
  operator-signed-in step) and any unconfirmed link as placeholders.
Give both agents the whisper garbles you already know and the show's bounds,
and tell them not to touch Notion, Drive or files outside their folder.

## 5. First slice

Read `references/edit-style.md` first. Then, in the batch folder:

1. **`slice.json`** (you write it, by reading the transcript): `showStart`
   (0.35 s before the cold open's first word), `showEnd` (after the sign-off),
   `titleAfter` (end of the cold open; a 1 s title card goes there),
   `ranges` (whole stretches to drop, e.g. the wait after the cold open),
   `manual` restarts as `[approx_s, "restart", "context [cut words] context"]`
   in whisper's lowercased words, `markers` (section starts: Intro, Legend and
   Champions, Strengths and Weaknesses, Battlefields, Decklist, Maybeboard,
   Outro; Orianna's decklist intro came before the battlefields, so follow
   the episode's order), `flags` (things to check by ear), and `music` (the
   intro bed). Whisper loops a phrase it heard once with zero-length or
   squeezed timestamps on the copy: a "repeat" like that is not a restart,
   flag it (step 2 has the check). Where whisper garbled or dropped a real
   restart, `manual` patterns cannot find it and the aligner smears the words
   around it: write a range with a 4th item, `[start, end, "what was said",
   "restart"]`, its edges read off the 10 ms envelope (`work/env_db.npy`, the
   quiet frames between phrases), and test it first with `check_speech.py try`.
   Orianna's eight restarts were all ranges. Profanity in a restart goes with
   the restart; anywhere else, flag it.
2. **`cards.json`**: printId -> name + spoken aliases (whisper's spellings too,
   `notAfter` for phrases like "the list" vs "the rest of the list"). Give
   every card Cas names an alias, cards named in passing too: the next card name
   is what ends the previous card's explanation (rule 1 below).

   **Sam's card rules (2026-10-18)**, which `plan_visuals.py` applies (the
   reasoning and the constants are in `references/edit-style.md`):
   1. While Cas explains a card, the card stays on screen until he is done
      with it (the next card he names, a section marker, at most 20 s). If he
      stays on one card past 10 s and the program shows it, cut from the host
      to the full-screen program for the rest.
   2. Use the full-screen program to show cards when it shows them, always
      while Sam has a card highlighted (hovering) on the MAIN / MAYBE BOARD.
   3. Fly-ins go on the left; the right only while the left is taken.
   4. No fly-in for a card named less than 90 s ago (slice clock).
   5. A fly-in stays up 10 s (slice clock). Exceptions: the program takes
      over, a third card needs a side, the title card, a big cut, the show end.
      A fly-in the program would cut off within 5 s is skipped: the program
      shows the card.
   6. When Sam highlights the card on the decklist plate, never fly it in:
      stay on the decklist and show the highlighted card. If the plate is up
      when Cas names the card and the highlight comes later in the
      explanation, the program goes to the decklist from the card's name.
3. Run, in order:

```bash
S=.claude/skills/f40-packaging/scripts
py -3.14 $S/build_cuts.py transcripts/<l>-aligned.json work/env_db.npy slice.json work/cuts.json
<venv python> $S/check_speech.py work/call16k.wav joins work/cuts.json --kinds restart,trim  # every join must read as one sentence
py -3.14 $S/scan_angles.py work/scan.npz out1="<Output 1>" out2="<Output 2>"      # ~5-10 min, disk-bound; start it with step 2
# split recording: out1="<Output 1 00000>|<Output 1 00001>" out2="<Output 2 00000>|<Output 2 00001>"
py -3.14 $S/plan_visuals.py work/scan.npz transcripts/<l>-aligned.json work/cuts.json slice.json cards.json work/plan.json
py -3.14 $S/make_layers.py "First Slice/assets" --bg "<1BOX background png>" --legend H:/Riftbound/sideways-flyin/cards/<legend id>.png \
    --title-bg "<First40-Thumbnail BG png>" --title-top "<First40-Thumbnail Top png>" --cards <every printId in cards.json>
py -3.14 $S/build_xml.py "First Slice" work/cuts.json work/plan.json work/angles.json "First Slice/F40 <Legend> - First Slice.xml" --name "F40 <Legend> - First Slice"
py -3.14 $S/validate_xml.py "First Slice/F40 <Legend> - First Slice.xml"          # must say problems 0
py -3.14 $S/render_preview.py "First Slice" work/cuts.json work/plan.json work/angles.json "First Slice/<...>.map.json" "First Slice/F40 <Legend> - First Slice PREVIEW 540p.mp4"
py -3.14 $S/map_times.py "First Slice/<...>.map.json" chapters.source.json --out chapters.slice.json
# after copying First Slice/assets to Drive, the portable twin:
py -3.14 $S/build_xml.py "<Drive episode folder>/First Slice" work/cuts.json work/plan.json work/angles.json "First Slice/F40 <Legend> - First Slice (Drive VODS).xml" --name "F40 <Legend> - First Slice" --media-root "<Drive episode folder>/VODS"
```

   `work/angles.json` names the vMix timeline XML and the five angle files
   (roles `call`, `out1`..`out4`); for a split recording each role is a list,
   `["<... - 00000.mp4>", "<... - 00001.mp4>"]`. `build_xml` prints one more V1
   clip than keeps when a keep crosses the split; check that pair (part 1 ends
   at its file's last frame, part 2 starts at in 0). The layer sources: `Virtual - 1BOX-ALT 06
   October 2026 22-44-54.png` (also in `Downloads/`),
   `First40-Thumbnail-Leblanc-BG.png`, `First40-Thumbnail-Leblanc-Top.png` and
   the music bed are in `video review/10-14 F40 Ziggs/work/assets/` (copied from
   Drive `2026-10-13_F40-Ekko/Project Files/Copied_DeckTechs_1/`). Reuse those;
   don't pull them from Drive again.

   The preview renders ~126 pieces to `work/f40prev-*/` then overlays the cards
   in one pass. When only the card fly-ins changed (not the cuts, not the
   program), re-run with `--reuse-base work/<pieces dir>/base.mp4` (about a
   minute). The program bursts are baked into the base pieces, so a changed
   program needs the full render (K'Sante, 10-17: a reused base kept the old
   bursts). A 20 s contact sheet steps over most 6-9 s bursts: spot-check the
   program by grabbing frames inside a few `plan.program` ranges. Its
   clock runs up to ~5 s long by the end (30 fps rounding per piece); the XML is
   the timing truth.
4. **Check before you deliver.** `build_cuts` prints every cut with its words:
   read all of them. Look at `plan_visuals`' printout. Under the card rules the
   program share lands near 40-55% (dry runs 10-18: K'Sante 52%, Orianna 43%,
   against 27% for both under the old rhythm), most of it highlighted cards on
   the plate (about 250 s on each) and Sam's card spreads in the maybe board
   section (up to 65%). A share far above 60% overall means highlights or
   swaps are misread: check the `highlight` string in plan.json against the
   contact sheet (a highlight dims the board below 80% of its clean
   brightness). The printout also gives fly-ins by side (mostly L), how many
   ran under 10 s (each should end at a program start, a third card, the
   title or a big cut) and how many rules 4, 5 and 6 skipped. No fly-in may sit
   over an `h` second of plan.json's `highlight` string (rule 6). Battlefield card PNGs are
   landscape (1119x824): `build_xml` and `render_preview` read each PNG's real
   size (before 10-16 they assumed portrait). Make a contact sheet of the preview (`fps=1/20,tile=8x8`)
   and look at it: cam window framing, frame overlay edges, cards mostly on
   the left (right only beside a left card), the program up on highlighted
   cards and where graphics change, and no card riding over the title card. Then, if the operator allows desktop control of Premiere
   (request_access; ask first, it was declined once on 10-16 and allowed on
   10-17), open a NEW project saved in `First Slice/` (New Project > Browse >
   type the full `.prproj` path into File name; file dialogs refuse the
   address bar), tick Skip import mode, Create, then Ctrl+I and type the XML
   path into File name. The sequence opens with "Media pending" for ~20 s while
   Premiere indexes the MultiCorder files, and the program monitor can lag a
   click behind: re-zoom before judging a frame. On an ultrawide the Effect
   Controls numbers are unreadable in screenshots, so read Premiere's own
   interpretation instead: Ctrl+S, `gzip -dc < x.prproj > x.xml`, and run
   `scripts/prproj_motion.py x.xml` (it prints every stored Position; there is no
   need to open the sequence, and the bin search cannot isolate it because it
   matches parent-bin names). Expect V1 Position
   0.4505 : 0.45 of frame and cards keyed from -330 / 2250 to 320 / 1600 px at
   y 538. Put the project file beside the XMLs on Drive. **FCP Center is a
   fraction of the clip's own source size** (verified 10-17; `center()` in
   build_xml.py); the first Ziggs build used the sequence size and came in with
   the cam 32 px off and every card over the cam. If Premiere cannot be driven,
   say the import is unverified: `validate_xml.py` is structural only.
5. Write `First Slice/EDIT NOTES.md`: what was cut (counts by kind, length
   before/after), the flags to check by ear with slice timecodes, the track
   map, and what is left for Sam (step 8 list).

## 6. Deliver to Drive

Into the episode folder:
- `First Slice/`: both XMLs, the `.map.json`, `assets/` (frame, title, cards,
  music), the preview, `EDIT NOTES.md`, the `.prproj` if one was saved.
- `Packaging/`: `PACKAGING - F40 <Legend>.md`, `DECKLIST.txt`, `chapters.source.json`,
  `chapters.slice.json`, `carousel/` (7 PNGs + CAPTION.md), `transcripts/` (the verbatim
  .json and .txt). Before copying, replace the package's estimated chapter times with
  `chapters.slice.json` (the agent estimates them before the slice exists).
Copy `First Slice/assets/` first: the Drive twin XML points at it. `build_xml.py`
reads card sizes and the music length from the local `assets/` beside the output
XML, so building the twin never reads from G:, and it writes no second map.json.
`cmp` every copy. Get the folder and file ids with `search_files`
(`parentId = '<id>'`) once Drive has listed them, and rebuild each link as
`?usp=sharing`.

## 7. Update the Notion card

The card is the episode's Projects row. Write the packaging onto its page
(template in `references/notion-records.md`): the recommended title and
alternates, the three thumbnail concepts, the description with chapters on the
first slice's clock (marked as placeholder timing until the final export), the
tags, the first comment, the carousel caption, the open items, and Drive links
(first slice folder, preview, Packaging folder, carousel). Every paste field
goes in a ` ```text ` block. Then the carousel's Social Calendar row: State
`Idea` -> `Drafted`, Notes with the carousel folder link; leave Copy empty (the
card holds the copy so there is one place to edit). Fetch both back and check.

## 8. Report

First run `npm run remotion:cleanup`. It deletes the Remotion leftovers the
carousel render left in `%TEMP%` (frame folders, asset downloads, headless
Chrome profiles), never the repo or `work/`; while another render is still
running it only takes items over 24 hours old.

Say what is where (Drive links, the Notion card), how the slice was verified,
the numbers (raw show length -> slice length, cuts by kind, program share, fly-in
count), the flags to check by ear, and what the first slice leaves for Sam:
- legend voice line SFX at the top (none in Resources for most legends),
- whip transitions on the cam (the old nest had Motion + Directional Blur whips),
- Sideways Fly-In plugin polish (glow motion, exit styles) if wanted: the
  cards here are baked PNGs with Basic Motion keys,
- the Endgame ad read if the project shows ENDGAME under Sponsor reads,
- final chapters, subtitles (`scripts/shorts/subtitles.ts`) and Piltover, which
  all follow Sam's final export.
Then wrap up.

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
