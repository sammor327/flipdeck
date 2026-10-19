---
name: cas-post-stream
description: >
  Run Cas's post-stream flow for his own YouTube channel (CasanovaCasts) end
  to end, in two runs. Run 1: slice the stream recording (vod-slicing),
  confirm with the operator which slice becomes the one long-form video,
  package it (tes-video-packaging), cut and render the Shorts
  (tes-short-creation), build the YouTube upload folder on Drive, put the
  long-form and every Short on the Notion Social Calendar, and create one
  Notion approval task per video for Jenny carrying its packaging and its
  Drive link, then start an hourly scheduled check that notifies the operator
  as Jenny approves, and writes her approved copy back into PACKAGING.md on
  Drive once everything is approved. Run 2, in two tracks that never wait for
  each other (approved Shorts, and the long-form once approved): prompt the
  operator to upload them to Cas's channel, then use Claude in Chrome to set
  each video's approved title, description, tags and thumbnail, schedule them
  after one OK, and mark them Scheduled on the calendar. Use this whenever
  someone says "Cas post stream", "post-stream", "do Wednesday's stream",
  "the 10-28 stream", "Cas's channel upload", points at a
  `video review/MM-DD Streams/<date>/` recording or a "2026 Casanova Channel"
  Drive folder, or says Cas's shorts are approved or uploaded. Not for
  TES-channel Shorts (tes-short-upload) or The Winning Point
  (winning-point-slice).
---

# Cas Post Stream

One stream in. Out: one long-form for Cas's channel plus its Shorts, staged
in Notion for Jenny to approve, then uploaded and scheduled. This is steps 5
to 11 of the Notion playbook "Stream to Cas's channel: weekly flow"
(`3f5b14ba-a589-8188-ac80-fbd23a1c3ec5`). If owners or day offsets below
disagree with that page's table, the page wins; tell the operator.

This skill orchestrates. The craft lives in sibling skills; read each one
at the step that needs it, not up front:
- `vod-slicing`, and its `references/player-driven-streams.md` (Cas's
  streams are player-driven: the audio decides the cut points).
- `tes-video-packaging` for the long-form package.
- `tes-short-creation` for cutting, captions, layouts, music and the
  titles file.
- `tes-short-upload` Section 3 and its Known gotchas for the Studio clicks.
  Its rules about which rows and which channel do NOT apply here; this
  skill's rules do.

Files in this folder:
- `references/notion-records.md`: database ids, people, property values,
  SQL, and the page templates for calendar rows and approval tasks. Read it
  before step 7.
- `references/studio-run.md`: run 2 in Claude in Chrome on Cas's channel.
  Read it before run 2 step 4.
- `references/approval-watch.md`: the hourly approval watcher run 1 starts
  (state file, scheduled-task prompt template). Read it before run 1 step 10.
- `scripts/drop_plan.py`: the air date and the Shorts' drop dates, with the
  weekday checked.
- `scripts/merge_chunks.py`: merges parallel whisper chunks (and re-runs of
  looped stretches) into one stream-time transcript.

## Two runs, and why

- **Run 1 ends at Notion.** Jenny approves the packaging there (she owns the
  social calendar and posting). Nothing touches YouTube in run 1.
- **An hourly watcher reports the approvals.** Run 1 ends by starting a
  scheduled task that reads Jenny's approval tasks every hour and pushes the
  operator a notification when one changes, saying which run 2 track it
  unlocks. Once everything is approved it writes her approved copy into
  `PACKAGING.md` on Drive. It never starts run 2.
- **Run 2 starts when the operator says the tasks are approved** ("Cas post
  stream: upload 10-28"). It has two tracks, the Shorts and the long-form,
  and each goes ahead on its own approvals: neither waits for the other
  (Sam, 2026-10-16). It only touches videos whose approval task is Done, and
  it posts exactly the copy on the task page, because Jenny may have edited
  it. Run 2 can run more than once for a stream: each time it does whatever
  is approved and not yet scheduled.
- **`POST-STREAM.json` in the batch folder carries the state between runs.**
  Run 2 is usually a fresh session, so write the file as you go in run 1
  (schema in `references/notion-records.md`) and never rely on memory of the
  conversation.

## Rules that do not bend

- **Publishing is a person's call.** Never change a video's visibility and
  never schedule without the one OK in run 2. Never touch a video in Studio
  before its approval task is Done; that includes the long-form, which run 2
  edits and schedules once Jenny approves it (Sam, 2026-10-16; the playbook's
  step 9 still names Jenny for the upload and schedule, so say so if its
  table hasn't been updated). Reading Studio is fine.
- **Cas's channel only.** Check the channel name in Studio before every
  edit. Studio opens on RiftAtlas by default.
- **One long-form per stream, picked by the operator.** Cas's-channel slices
  are gameplay only, never a First 40 recorded on stream (First 40 airs on
  TES). A set review stream is the exception: it gets the full cut plus
  domain cuts (the 10-13 Radiance set review pattern); ask which one goes on
  the calendar.
- **Weekdays only, at most two Cas Shorts a day**, counting rows already on
  the calendar. The long-form airs on stream day + 2; a weekend rolls to
  Monday. Get every date from `drop_plan.py`: Notion has shown wrong weekday
  labels before.
- **Copy rules:** no em dashes, exactly three hashtags per Short, one
  ALL-CAPS word per title, "Riftbound" or the set name in a title's first 60
  characters. Check before writing to Notion and again before posting.
- **Drive links in Notion end `?usp=sharing`**:
  `https://drive.google.com/file/d/<id>/view?usp=sharing` for files,
  `https://drive.google.com/drive/folders/<id>?usp=sharing` for folders.
- **Every Notion row is created with its data source as the parent**, then
  fetched back and checked. A row with no properties is a failed create.
- **Placeholders never reach YouTube** (`[... VIDEO]`, `[PILTOVER URL]`,
  `[CONFIRM ...]`). Run 2 stops on any it finds and asks, with one
  exception: a Short's long-form link line, which it fills from the
  long-form's URL or, if there is none yet, drops until there is (run 2
  steps 2 and 8), so the Shorts never wait for the long-form.

## Before you start

- **Which stream:** get the date. Then find:
  - The recording: `video review/<MM-DD> Streams/<YYYY-MM-DD>/`, where
    `<MM-DD>` is the week's first stream day (for example
    `video review/10-13 Streams/2026-10-14/2026-10-14.mp4`). If it isn't
    there, look in the stream's Drive folder (next bullet): on 10-15 the
    recording was only on Drive, as `<YYYY-MM-DD>.mp4`. Copy it into the local
    folder. Before copying, check `%LOCALAPPDATA%\Google\DriveFS\Logs\drive_fs.txt`
    for recent `quotaExceeded` lines; a file Drive for desktop already has
    cached copies in seconds (5.2 GB in 8 s on 10-16) and costs no quota. That
    is playbook step 4: set its task Done with the local path. Only if the
    recording is in neither place, stop and ask the operator.
  - The Drive folder: `G:\Shared drives\TES-CONTENT\Recurring Content\Live
    Personal Streams\2026 Casanova Channel\<YYYY-MM-DD> Weekly
    Streams\<YYYY-MM-DD>\`. The weekly folder is named for the week's first
    stream day. Create the stream's folder if it is missing.
  - In Notion: the stream's Projects rows (`<date>_STREAM`,
    `<air>_CAS-<label>`, `<air>_CAS-SHORTS (<D Mon> stream)`) and its
    Standard stream flow tasks (`<Ddd DD Mon> stream: ...`). The queries are
    in `references/notion-records.md`.
- **Batch folder:** `video review/<MM-DD> <Label>/` (the 14 Oct stream used
  `video review/10-14 Ziggs Playtest/`, the 15 Oct one
  `video review/10-15 Orianna Playtest/`): `Match Slices/`, `matches.json`,
  `MANIFEST.md`, `PACKAGING.md`, `DECKLIST.txt`, `transcripts/`, `Shorts/`
  (`make_configs.py`, `props/`, `aligned/`, `cards/`, `thumbs/`, `music/`,
  `exports/`, `exports/no-music/`, `YouTube upload/`,
  `TITLES-AND-DESCRIPTIONS.txt`), and `POST-STREAM.json`. Pick the label once
  you know what the stream was.
- **Re-runs:** if `POST-STREAM.json` exists, read it and pick up where it
  stopped. Search Notion before creating anything.
- **Disk space:** `df -h /c`. Allow about 20 GB per 5 hours of stream, plus
  renders.
- **Python:** the vod-slicing scripts need Pillow and numpy, which only
  `py -3.14` has; plain `python` (3.11) fails on `import PIL`.
- **Browsers:** Epidemic Sound and Piltover Archive go through Claude in
  Chrome (the operator's own Chrome, already signed in), not the built-in
  browser pane, which is signed in to neither (Sam, 2026-10-16).
- Keep a task list. Long steps (transcription, renders) run in the
  background.

## Run 1: build and stage

### 1. Slice

Follow `vod-slicing` for a player-driven stream. `MANIFEST.md` lists each
slice with what it is (deck build, or match vs whom, with both legends), the
result, its length, and whether it is complete or partial. Check every cut's
first and last frames.

**Transcribe once, in chunks, with `-mc 0`.** A 2.5-hour stream through
`transcribe.ts` is one long serial pass. Instead cut 1300 s chunks of 16 kHz
mono and run `.whisper/main.exe -m ggml-small.en.bin -f <chunk>.wav -t 4 -mc 0
-oj -ojf -osrt` on all of them in parallel (7 x 4 threads on this 32-thread
PC), then merge them with
`scripts/merge_chunks.py <chunk dir> --rerun c3b=<start>:c3` (it applies each
chunk's offset and lets a re-run replace a looped stretch). `-mc 0` stops
whisper carrying text from one window to the next: without it, 3 of 7
chunks on 10-15 fell into loops on silence or stream music
("I don't know what you're saying" for 15 minutes, "[ sub by skc2 ]", 90 s
of "alright") and had to be re-run. Run nothing else CPU-heavy at the same
time: a concurrent ffmpeg frame scan slowed every chunk to a third of its
speed. Run the frame scan (`scan_vod.py --step 10`) before or after.

**Whisper's chunk times are for finding things, never for cutting.** After a
loop, a chunk's timestamps run early by up to 40 s; the first cut of the 10-15
long-form ended 37 s early, mid-verdict, because of it. Place every slice
boundary, every chapter and every Short edge from
`py -3.14 scripts/shorts/force-align.py <video> <start> <end> <out>` on a
window around the moment (it re-transcribes the window and aligns each word to
about 20 ms), then snap to measured silence with `find_silence.py`. Keep
force-align windows ending inside speech: a window that ends in silence gets
hallucinated words ("Thanks for watching", "sub by ...").

**Reading the RiftAtlas client:** the opponent's legend sits top left
(x150-265, y150-290 at 1080p) and changes per match, so a contact sheet of
that crop every 60 s maps the matches. The game log's turn headers carry the
opponent's name. Results come from the client's own boxes: "Confirm Game N
Winner" (with the running score) and "Match Complete, Cas 2 · X 0"; crop them
from the scan frames. The lobby between matches shows the full deck page:
read the list there before and after the packaged match.

### 2. Confirm the long-form with the operator

Ask with AskUserQuestion, one option per candidate slice, complete matches
first. Each label says the slice ("03 vs Qontra, Kennen, 2-0"); each
description gives its length, the peak moment, and whether it would hold a
viewer. Put your pick first, marked "(Recommended)": the clearest arc
(comeback, close game, a spicy verdict) beats the longest slice. Do not go
on until they answer. Record the choice in `POST-STREAM.json`.

If the operator already named the match ("Cas wants the game against Zed"),
still ask, but about the cut: the whole match, or one game of it, each with
its length and peaks. Put the other blocking asks in the same AskUserQuestion
call so the operator answers once: saving the list on Piltover (step 3), and
anything that needs a sign-in. Name the matches by what the client shows
("03 vs Reehen, Zed, 2-0"), never by whisper's spelling.

Then the air date: `python .claude/skills/cas-post-stream/scripts/drop_plan.py air <stream date>`.
Compare it with the Air date on the stream's `_CAS` Projects row. If they
differ, the Projects row wins (the playbook makes it the source of truth),
and say so to the operator.

### 3. Package the long-form

Run `tes-video-packaging` on the chosen slice's stretch of the transcript
and write `PACKAGING.md`. It is a Cas's-channel upload: the full stream stays
members-only on TES. For a gameplay slice, apply the skill's decklist rule
(the list saved unlisted on Piltover Archive, linked on the DECKLIST line).
Leave every unknown as `[CONFIRM ...]`; the approval task lists them.

- **Piltover through Claude in Chrome.** Import > Text tab (select it by
  element ref: a coordinate click that lands after the dialog animates closes
  it and adds a card from the gallery behind), paste `DECKLIST.txt`'s list,
  Import, then Export > Text must match it line for line. Save Deck: Name,
  Description, Unlisted. Check the saved page's card image alt texts against
  the list. Keep the deck code and URL in `DECKLIST.txt`.
- **Chapters:** at least 10 s apart (YouTube drops the set otherwise), times
  from force-aligned words or client screens, not whisper's chunk times.
- **Tags:** YouTube caps the tag field at 500 characters, counting the quotes
  it adds around multi-word tags. A tag line that names every card runs to
  700; keep the legends, the signature cards and the cards the video is about,
  measure it, and list what was cut under the paste block.
- **Silence is in the slice.** The mic gate closes while Cas plays a long
  turn without talking (89 s on 10-15, at the winning turn) and whisper fills
  that with invented text. Find long silences with `find_silence.py` and say
  in the Notes where they are; a trim is the operator's call.

### 4. Shorts

Run `tes-short-creation`. The playbook asks for 1 to 3; cut more when the
stream has them (the 14 Oct stream gave 5, 15 Oct gave 5). Use the RiftAtlas
gameplay layout (cam over board): the plate, masks and `filter.txt` in
`video review/10-13 Streams/2026-10-14/Shorts/_layout/` fit any RiftAtlas
stream with Cas's cam bottom right, unchanged. For a set review use the cam,
stars and card layout. Final masters go in `Shorts/exports/` and the
music-free ones in `Shorts/exports/no-music/`.

- **Configs from a script.** Write one `make_configs.py` in `Shorts/` that
  emits every `props/<id>.json` (10-15's is the template), so a seam fix is
  one edit and a re-run.
- **Edges from force-aligned words.** Force-align a window per Short, put
  `startSec` a hair before the first word's aligned start (build-short drops a
  word that starts before `startSec`, and the aligner can start words up to
  0.4 s late), and check every `cutRanges` gap with an RMS pass (loudest
  0.2 s window above -45 dB = speech inside): on 10-15, 5 of 23 planned gap
  cuts clipped a word edge.
- **Gate stills without a render:** `npx remotion still src/remotion/index.ts
  CardShort <out.png> --props=<props.json> --frame=1` for the title card, and a
  mid frame. Then render all of them as one sequential background job (about
  2 minutes each).
- **Caption word gap:** the active caption word scales up and used to eat the
  space after it ("INTERESTEDIN"). Since 2026-10-16 `CaptionBlock` defaults
  `wordGapEm` to 0.15 for single-line pages, so new renders have the gap. The
  five 10-15 Shorts were rendered before the fix and keep the defect (Sam:
  code fix only).
- **Music never holds up the Shorts** (Sam, 2026-10-16). Get the beds in
  Claude in Chrome: Download on the track page, then Download in the dialog.
  The first file saves to `Downloads/ES_<title> - <artist>.mp3`; after that
  Chrome blocks further automatic downloads from the site until the operator
  allows them in its address bar, and a script `.click()` never counts as a
  user gesture. Check `Downloads/` first: earlier beds are often already
  there. Whatever isn't in hand when the renders are verified ships without
  music; say which in the titles file and the tasks. Mix with
  `scripts/shorts/mix-podcast-audio.ts <props> <export> <bed> <any whoosh>`.

Write `Shorts/TITLES-AND-DESCRIPTIONS.txt` in the house format, with one
addition for Cas: a `TAGS:` line per Short. Build it from the long-form's
tag line, keeping only names the Short says or shows (8 to 15 tags). Set
the drop order with the strongest Shorts first.

### 5. Deliver to Drive and build the upload folder

Copy to the stream's Drive folder: `Match Slices/` (at least the chosen
slice), `MANIFEST.md`, `PACKAGING.md`, `transcripts/`, and `Shorts/` (with
`exports/`, `exports/no-music/` and the titles file).

Then build the collection: `Shorts/YouTube upload/`, locally and on Drive.
It holds only the final masters (with music where there is a bed), renamed
`NN <slug>.mp4` in drop order (`01 beating-kennen-2-0.mp4`) and nothing else, so the operator can
select everything and drag it into Studio. Studio uses the filename as the
draft's title, which is how run 2 matches drafts to Shorts.

- `cmp` every copy against its local file.
- Wait for Drive for desktop to finish uploading. A file's size under `G:\`
  is not proof: `search_files` returning it with the right `fileSize` is.
  Copy the big files first (slices, about 5 GB): Drive took well over 20
  minutes to list them on 10-16, so start the copy as soon as the slices are
  final and do the Shorts and Notion text meanwhile.
- Get the ids: walk down from the weekly folder by title, then
  `search_files` with `parentId = '<folder id>'`. Search returns links ending
  `?usp=drivesdk`; rebuild each one in the `?usp=sharing` form.
- Drive's daily download quota is shared with the editors, and it ran out
  on 10-15. Uploading is fine. Do not read big files back from `G:\`.

### 6. Drop plan

Count the CasanovaCasts Shorts already on the Social Calendar from the air
date onward (SQL in `references/notion-records.md`), then:

```bash
python .claude/skills/cas-post-stream/scripts/drop_plan.py slots --start <air date> --count <N> --taken 2026-10-20:2,2026-10-21:1
```

It prints each Short's date with its weekday. Post time is 12:00 PM Central
unless the operator says otherwise. Write the dates into `POST-STREAM.json`.

### 7. Social Calendar

Create the rows (templates in `references/notion-records.md`), all with
Channel `CasanovaCasts`, Platform `YouTube`, State `Drafted`, Owner Jenny:

- The long-form: Type `Launch`, Post date = the air date, Project = the
  `_CAS` row.
- One row per Short: Type `Short`, Post date = its slot, Project = the
  `_CAS-SHORTS` row, Notes = its Drive link, its related video and its
  task id.

### 8. Approval tasks

Create one task for the long-form and one per Short (templates in the
reference). Assigned to Jenny, Owner Jenny, Status `Not started`, Checklist
source `Standard stream flow`. Each page carries the packaging:

- **Long-form:** the recommended title and the alternates, the three
  thumbnail concepts, the description (chapters included), the tags, the
  first comment, the open `[CONFIRM ...]` items, and Drive links to the
  slice, `PACKAGING.md` and the stream folder.
- **Each Short:** title, alternate, thumbnail text (the first frame), the
  description, tags, music, length, post date, and its Drive file link.

Write each task's id into its calendar row's Notes, and mention the
calendar row on the task page. Fetch every row back and check its
properties before moving on.

### 9. Update the stream-flow tasks

Set this stream's step 5, 6 and 7 tasks (slice, package, Shorts) to Done,
each with a one-line note giving paths and Drive links, as TASK-60 to
TASK-62 did; also step 4 (recording onto the machine) if run 1 copied the
recording down. Tick `Is done` along with Status `Done` (done tasks drop out
of the Default view only with the tick). In the step 8 task (Devin's
Cas's-channel thumbnail), point the Notes at the long-form approval task for
the concepts. Leave steps 9 to 12 alone.

### 10. Start the approval watcher

Follow `references/approval-watch.md`: check the approval tasks now and tell
the operator where they stand, write `approval-watch.json` in the batch folder
with those statuses, and create the hourly scheduled task
`cas-approvals-<stream date>` from the prompt template there. Record its
taskId under `approvalWatch` in `POST-STREAM.json`. It reads Notion and
notifies per track (which upload each approval unlocks); once everything is
approved it writes Jenny's approved copy into `PACKAGING.md` locally and on
Drive. It never starts run 2.

### 11. Report and hand off

First run `npm run remotion:cleanup` (tes-short-creation rule 8). It deletes
Remotion's leftovers in `%TEMP%` from the Shorts renders and the `remotion
still` gates, never the repo or the batch folder; while another render is
still running it only takes items over 24 hours old.

Say what is where (Drive links, calendar rows, task links), what was
verified and how, what was not (pacing needs a full watch), and which
placeholders are still open. Say that the watcher will notify the operator
as Jenny approves, and end with what starts run 2: once Jenny has set the
tasks to Done, say "Cas post stream: upload <date>".

## Run 2: upload and schedule

Two tracks, each gated only by its own approvals (Sam, 2026-10-16):

- **Shorts track:** every Short whose approval task is Done and that isn't
  scheduled yet. Approved Shorts never wait for the long-form, and a Short
  Jenny hasn't approved never holds up the others.
- **Long-form track:** the long-form, once its approval task is Done and it
  isn't scheduled yet. It never waits for the Shorts.

"Cas post stream: upload <date>" runs whichever tracks have something
approved; "... upload <date> shorts" or "... long-form" runs just one.
`POST-STREAM.json` records what each track has done, so a later run picks up
the rest.

### 1. Load the batch

Read `POST-STREAM.json`, then fetch every approval task again. Status
`Done` means approved. Work out each track: the approved Shorts not yet
scheduled, and the long-form if it is approved and has no `youtubeUrl`.
Tell the operator what each track will do this run and what is still
waiting on Jenny; anything not approved keeps its calendar row `Drafted`.

The approval watcher keeps running while anything is still waiting on
Jenny, because it is what tells the operator to come back. Once every
approval task is Done: if `packagingSynced` in `approval-watch.json` is still
null, write the approved copy into `PACKAGING.md` and its Drive copy
yourself (`references/approval-watch.md`, watcher step 6 a to d); then delete
the watcher (`delete_scheduled_task`, taskId from `approvalWatch` in
`POST-STREAM.json`) and note both in `POST-STREAM.json`.

### 2. Final copy check

Take the title, description and tags from each approved task page, not from
the local files. Check them against the copy rules and look for
placeholders.

A Short's description has a link line to the long-form ("Full match:
[... VIDEO]"). If the long-form has a URL (scheduled or live: `longForm.youtubeUrl`,
the Link on its calendar row, or the `_CAS` Projects row), put it in. If it
has none yet, don't wait: post the Short with that line removed, skip the
related video, and set `relatedPending: true` on the Short in
`POST-STREAM.json`. The long-form track adds them back (step 8).

Set each approved video's calendar row State to `Approved`.

### 3. The operator uploads

Send the operator what to upload to Cas's channel (CasanovaCasts) in YouTube
Studio, as private drafts with their filename titles:

- **Shorts track:** the Drive link to `Shorts/YouTube upload/`, its local
  path, and the exact filenames (approved Shorts only).
- **Long-form track:** the slice (`longForm.slice`, Drive link from
  `longForm.driveFileId`), and Devin's thumbnail file if the step 8 task has
  one (if it doesn't, the long-form goes ahead and the thumbnail is reported
  as open).

Then ask with AskUserQuestion whether they are uploaded; do not go on until
they say yes.

### 4. Find the drafts and get the one OK

Load the `chrome-browser` skill, then follow `references/studio-run.md`:
switch to Cas's channel and match each draft to its video by its filename
title (Content > Shorts for the Shorts, Content > Videos for the long-form).
This part is read-only. Then show one table for everything this run will
schedule (NN or "long-form", title, date, time, related video or "added once
the long-form is scheduled") and ask once with AskUserQuestion: "Schedule
these on Cas's channel as listed?" Only a yes goes on. The long-form's time
comes from its calendar row or Projects row if either has one; otherwise
offer 12:00 PM CT and say it's a default.

### 5. Set the details and schedule

Follow `references/studio-run.md`: for each Short, in the details dialog,
description, title, audience, tags, related video if the long-form is
published, and the schedule; then on the full edit page the thumbnail,
which is the Short's frame 0 uploaded as a file (Studio's frame picker
doesn't offer it); for the long-form, its own section there (title,
description with chapters, thumbnail, tags, audience, schedule).

### 6. Verify

Reload Content. Each video should read Scheduled with its date. Open each
edit page and check the description starts with its first word, the tags
are present, and the thumbnail is right (the title card for a Short, Devin's
file for the long-form). Check that no draft outside the batch was touched.

### 7. Mark them Scheduled

- Social Calendar: State `Scheduled`, Link = `https://youtube.com/shorts/<id>`
  for a Short, `https://youtu.be/<id>` for the long-form.
- Approval task: append "Scheduled <Ddd DD Mon>, <time> CT: <url>" to its
  Notes.
- `POST-STREAM.json`: each video's YouTube id and state.
- Shorts track: the stream's step 11 task ("post the Shorts"): list the URLs
  in its Notes and set it to `In progress`. Pinned comments wait until each
  Short is public, so it is not Done yet.
- Long-form track: the `_CAS` Projects row's YouTube URL and Publish state
  `Scheduled`; the step 9 task (upload and schedule) to Done with the URL;
  and the URL in the Piltover deck's Video field (Claude in Chrome). The
  first comment and its pin wait for the step 10 task, when the video is
  public.

### 8. Fill in the Shorts' long-form link

When the long-form gets its URL (this run or a later one), every Short with
`relatedPending: true` gets its link line back: on its edit page, restore
the description exactly as its approval page has it, with the placeholder
replaced by the URL, and Save. Touch nothing else: not the schedule, not the
visibility. Clear `relatedPending`. The related-video picker still only
lists published videos, so that stays with the step 11 task.

### 9. Report

List each video with title, date and time, and URL; anything skipped and
why (not approved yet, related video not published, a step that failed);
what is still waiting on Jenny and that the watcher will say when it's
approved; and the open items. Then wrap up.

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.

## Render QA (community MCP: video-vision)
After a render, the `video-vision` MCP (local backend only, never switch it to a cloud backend: the footage is unreleased) can check the output: `video_info`, then `video_analyze` (scene changes, silence, freeze, loudness), then `video_detail` on suspect cuts. Use it for caption/crop/black-frame checks on the final file. It supplements, not replaces, the existing verification steps.
