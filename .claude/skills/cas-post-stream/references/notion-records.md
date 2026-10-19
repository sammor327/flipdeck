# Notion records for Cas Post Stream

Everything run 1 writes to Notion and run 2 reads back. All three databases
live in TES Content HQ. Checked against the live schemas on 2026-10-16.

## Ids

| What | Id |
|---|---|
| Social Calendar data source | `7e8d80c9-1ba7-4be8-9e60-944aecd6bbf5` |
| Tasks data source | `fccce6e4-abf8-4f09-b978-35acd2c51f61` |
| Projects data source | `2c19b930-4147-496f-80ec-a35b2a450ad0` |
| People data source | `9835f0fc-8afa-421c-9764-03ec1edb6632` |
| Playbook "Stream to Cas's channel: weekly flow" | `3f5b14ba-a589-8188-ac80-fbd23a1c3ec5` |

People rows (for Owner relations):

| Person | People page |
|---|---|
| Jenny Song (approves, posts) | `https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240` |
| Sam Morris | `https://app.notion.com/p/3f4b14baa58981bab47cfdc94cb9d0ae` |
| Cas Mulder | `https://app.notion.com/p/3f4b14baa58981e4bbcad6a8cf99b018` |
| Devin Wakefield (thumbnails) | `https://app.notion.com/p/3f4b14baa5898156a2d0cf9c06862393` |

Notion users (for "Assigned to"): Jenny is `3f8d872b-594c-8167-94f3-00024c1322b8`
(jenny@sammorrisenterprises.com; the second account, jenny@turnemsideways.gg,
is not the one used on tasks). Sam is `251d872b-594c-81e8-91bd-0002291030b2`.
Cas has no Notion login, so he can only appear as an Owner.

## Creating rows

- Always pass the data source as the parent:
  `{"type": "data_source_id", "data_source_id": "<id from the table>"}`.
  Without it the page lands outside the database and every property is
  silently dropped (it happened on 2026-10-15). Fetch each new row back and
  check its properties and Task ID before moving on.
- Relations take an array of page URLs; "Assigned to" takes an array of user
  ids; dates are `date:<Property>:start` plus `date:<Property>:is_datetime`.
- Tasks has an `Is done` checkbox next to Status. Closing a task means both:
  `{"Status": "Done", "Is done": "__YES__"}` (the Default view hides only
  ticked rows; TASK-59 and TASK-60 were left unticked).
- The seeded step 7 task's Notes say "stream layout: cam, stars, card": that
  is the set-review layout. A gameplay stream uses cam over board; say so in
  the Done note.
- SQL returns page URLs without `/p/` (`https://app.notion.com/<id>`). Both
  forms work as relation values.
- Page bodies use Notion Markdown. Put every field that gets pasted into
  YouTube in a ` ```text ` code block: code blocks are literal (titles have
  `|` and placeholders have `[ ]`, which plain text would need escaped),
  Notion gives them a copy button, and run 2 reads them back exactly.

## Finding the stream's rows

Projects: find the stream row, then its children.

```sql
SELECT Name, url FROM "collection://2c19b930-4147-496f-80ec-a35b2a450ad0" WHERE Name = ?
-- params: ["2026-10-14_STREAM"]

SELECT Name, url, "date:Air date:start" AS air, Format FROM "collection://2c19b930-4147-496f-80ec-a35b2a450ad0"
WHERE "Parent project" LIKE '%' || ? || '%'
-- params: ["<stream row id, 32 hex, no dashes>"]
```

The children are `<air>_CAS-<label>` (Format Long-form, the long-form) and
`<air>_CAS-SHORTS (<D Mon> stream)` (Format Short). If either is missing,
ask before creating one.

Stream-flow tasks (steps 4 to 12, named `<Ddd DD Mon> stream: ...`):

```sql
SELECT "Task ID", Task, Status, url FROM "collection://fccce6e4-abf8-4f09-b978-35acd2c51f61"
WHERE Task LIKE ? ORDER BY "Task ID"
-- params: ["Wed 14 Oct stream:%"]
```

Re-run check, before creating anything:

```sql
SELECT Name, State, url FROM "collection://7e8d80c9-1ba7-4be8-9e60-944aecd6bbf5" WHERE Name LIKE ?
-- params: ["Cas <Label> %"]
SELECT "Task ID", Task, Status, url FROM "collection://fccce6e4-abf8-4f09-b978-35acd2c51f61" WHERE Task LIKE ?
-- params: ["<Ddd DD Mon> stream: approve%"]
```

## Shorts already on the calendar (for the drop plan)

```sql
SELECT "date:Post date:start" AS d, COUNT(*) AS n FROM "collection://7e8d80c9-1ba7-4be8-9e60-944aecd6bbf5"
WHERE Channel = 'CasanovaCasts' AND Type = 'Short' AND "date:Post date:start" >= ?
GROUP BY d ORDER BY d
-- params: ["<air date>"]
```

Pass the result to `drop_plan.py slots --taken d:n,d:n`.

## Social Calendar rows

Long-form (one per stream):

```json
{
  "Name": "Cas <Label> long-form (<Ddd DD Mon> stream)",
  "Channel": "CasanovaCasts",
  "Platform": "YouTube",
  "Type": "Launch",
  "State": "Drafted",
  "date:Post date:start": "<air date>",
  "date:Post date:is_datetime": 0,
  "Owner": ["https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240"],
  "Project": ["<_CAS row url>"],
  "Paid partnership": "__NO__",
  "Notes": "Channel: Cas's channel (<what the slice is>). Drive: <slice file link>. Packaging: <PACKAGING.md link>. Task TASK-<n>."
}
```

One per Short (this matches the rows already there, such as
"Cas Ziggs Short 1/5: Beating Kennen 2-0"):

```json
{
  "Name": "Cas <Label> Short <n>/<N>: <short label>",
  "Channel": "CasanovaCasts",
  "Platform": "YouTube",
  "Type": "Short",
  "State": "Drafted",
  "date:Post date:start": "<slot date>",
  "date:Post date:is_datetime": 0,
  "Owner": ["https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240"],
  "Project": ["<_CAS-SHORTS row url>"],
  "Paid partnership": "__NO__",
  "Notes": "Channel: Cas's channel (<what the batch is>). Drive: https://drive.google.com/file/d/<id>/view?usp=sharing. Related video: <long-form, or its [PLACEHOLDER]>. Task TASK-<n>."
}
```

Leave Copy and First comment empty: the approval task holds the copy, and
two copies drift apart once Jenny edits one. Create the calendar rows first,
then the tasks (which mention them), then write each Task ID back into its
row's Notes.

State moves Drafted (run 1) to Approved (run 2, task Done) to Scheduled
(run 2, after Studio). Posted belongs to whoever checks it went live.

## Approval tasks

Due date for every approval task: the weekday before the air date
(`drop_plan.py before <air date>`). Run 2 uploads all the Shorts at once,
and the first one drops on the air date.

Long-form properties:

```json
{
  "Task": "<Ddd DD Mon> stream: approve long-form packaging",
  "Status": "Not started",
  "Area": "Writing",
  "Priority": "High",
  "Checklist source": "Standard stream flow",
  "Assigned to": ["3f8d872b-594c-8167-94f3-00024c1322b8"],
  "Owner": ["https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240"],
  "Project": ["<_CAS row url>"],
  "date:Due:start": "<weekday before air date>",
  "date:Due:is_datetime": 0,
  "Notes": "Approve the packaging on this page, then set Status to Done. Uploads to Cas's channel for <Ddd DD Mon>."
}
```

Long-form page body:

````markdown
<callout icon="✅" color="blue_bg">
	Read the packaging below and edit it on this page if anything is off. When it is right, set Status to Done. The upload uses exactly what this page says.
</callout>
## Video
- Slice: [<slice file name>](https://drive.google.com/file/d/<id>/view?usp=sharing)
- What it is: <match, legends, result>, <length>
- Air date: <mention-date start="<air date>"/> on Cas's channel
- Social Calendar: <mention-page url="<calendar row url>"/>
- Thumbnail (Devin): <mention-page url="<step 8 task url>"/>
## Title
```text
<recommended title>
```
### Alternates
- <title 2>
- <title 3>
- <title 4>
- <title 5>
## Thumbnail concepts
1. **<concept name>**: <composition>. Prop: <prop>. Thumb text: "<text or none>". Pairs with <which title>.
2. ...
3. ...
## Description
```text
<paste-ready description, chapters included>
```
## Tags
```text
<comma-separated tag line>
```
## First comment
```text
<pinned comment>
```
## Open before upload
- [ ] <each [CONFIRM ...] or placeholder still in the copy>
## Drive
- Stream folder: https://drive.google.com/drive/folders/<id>?usp=sharing
- PACKAGING.md: https://drive.google.com/file/d/<id>/view?usp=sharing
````

Short properties:

```json
{
  "Task": "<Ddd DD Mon> stream: approve Short <n>/<N> (<short label>)",
  "Status": "Not started",
  "Area": "Social",
  "Priority": "High",
  "Checklist source": "Standard stream flow",
  "Assigned to": ["3f8d872b-594c-8167-94f3-00024c1322b8"],
  "Owner": ["https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240"],
  "Project": ["<_CAS-SHORTS row url>"],
  "date:Due:start": "<weekday before air date>",
  "date:Due:is_datetime": 0,
  "Notes": "Approve the copy on this page, then set Status to Done. Posts <Ddd DD Mon>. Drive: https://drive.google.com/file/d/<id>/view?usp=sharing"
}
```

Short page body:

````markdown
<callout icon="✅" color="blue_bg">
	Watch the Short from the Drive link, then check the copy below and edit it on this page if anything is off. When it is right, set Status to Done. The upload uses exactly what this page says.
</callout>
## Short
- File: [<NN slug>.mp4](https://drive.google.com/file/d/<id>/view?usp=sharing)
- Length: <s> s
- Posts: <mention-date start="<slot date>" startTime="12:00" timeZone="America/Chicago"/>
- Music: <track (artist)>
- Related video: the long-form, <mention-page url="<long-form task url>"/>
- Social Calendar: <mention-page url="<calendar row url>"/>
## Title
```text
<title>
```
## Alternate title
```text
<alt>
```
## Thumbnail (first frame)
```text
<thumb text>
```
This title card is burned into the Short's first frames; Studio's thumbnail is set to that frame. Changing it means a re-render, so leave a comment instead of editing this block.
## Description
```text
<description, last line the three hashtags>
```
## Tags
```text
<comma-separated tags>
```
````

## Run 2 updates

- Calendar row once its task is Done: `{"State": "Approved"}`.
- After Studio: `{"State": "Scheduled", "Link": "https://youtube.com/shorts/<id>"}`.
- Task Notes: append `Scheduled <Ddd DD Mon>, 12:00 PM CT: https://youtube.com/shorts/<id>`.
- Stream's step 11 task ("post the Shorts"): Notes list the Short URLs and
  dates; Status `In progress` (pinned comments and related videos are done
  after each Short is public).

Read the copy back from the task page's code blocks. If Jenny typed outside
them, or deleted a block, ask rather than guess.

## POST-STREAM.json

In the batch folder. Write it as run 1 goes; run 2 depends on it.

```json
{
  "stream": "2026-10-14",
  "streamLabel": "Wed 14 Oct",
  "label": "Ziggs",
  "batch": "video review/10-14 Ziggs Playtest",
  "recording": "video review/10-13 Streams/2026-10-14/2026-10-14.mp4",
  "drive": {
    "streamFolder": {"path": "G:/Shared drives/TES-CONTENT/Recurring Content/Live Personal Streams/2026 Casanova Channel/2026-10-13 Weekly Streams/2026-10-14", "id": "..."},
    "uploadFolder": {"path": ".../Shorts/YouTube upload", "id": "..."}
  },
  "projects": {"stream": "<url>", "cas": "<url>", "casShorts": "<url>"},
  "longForm": {
    "slice": "Match Slices/03 ... .mp4",
    "driveFileId": "...",
    "airDate": "2026-10-16",
    "calendarRow": "<url>",
    "task": "<url>",
    "taskId": "TASK-...",
    "youtubeUrl": null
  },
  "shorts": [
    {
      "n": 1,
      "id": "z01",
      "file": "01 beating-kennen-2-0.mp4",
      "seconds": 37,
      "postDate": "2026-10-30",
      "driveFileId": "...",
      "calendarRow": "<url>",
      "task": "<url>",
      "taskId": "TASK-...",
      "youtubeId": null,
      "state": "Drafted",
      "relatedPending": null
    }
  ],
  "run2": {
    "shorts": {"state": "not started | scheduled <date>"},
    "longForm": {"approved": false, "state": "not started | scheduled <date>"}
  },
  "approvalWatch": {"taskId": "cas-approvals-2026-10-14", "stateFile": "approval-watch.json", "deleted": null},
  "_notes": "relatedPending: true when a Short was scheduled before the long-form had a URL; run 2 step 8 restores its link line. run2 records each track on its own; neither waits for the other.",
  "studio": {"channelId": null}
}
```
