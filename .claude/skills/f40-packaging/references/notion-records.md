# Notion records for F40 Packaging

Everything lives in TES Content HQ. Checked against the live schemas on
2026-10-16 (the Ziggs run).

## Ids

| What | Id |
|---|---|
| Projects data source | `2c19b930-4147-496f-80ec-a35b2a450ad0` |
| Record Sessions data source | `02cbc637-8912-4bba-a464-4b6784766d52` |
| Social Calendar data source | `7e8d80c9-1ba7-4be8-9e60-944aecd6bbf5` |
| Tasks data source | `fccce6e4-abf8-4f09-b978-35acd2c51f61` |

People (Owner relations): Sam `https://app.notion.com/p/3f4b14baa58981bab47cfdc94cb9d0ae`,
Cas `https://app.notion.com/p/3f4b14baa58981e4bbcad6a8cf99b018`, Jenny
`https://app.notion.com/p/3f4b14baa58981dbb4e0da441890c240`, Devin (thumbnails)
`https://app.notion.com/p/3f4b14baa5898156a2d0cf9c06862393`.

## Finding the episode

```sql
SELECT Name, Stage, "date:Air date:start" AS air, "Drive folder", url
FROM "collection://2c19b930-4147-496f-80ec-a35b2a450ad0" WHERE Name LIKE ?
-- params: ["%F40 - Ziggs%"]
```

The row is named `<post time> F40 - <Legend>` ("1:00 F40 - Ziggs", "3:00 PM F40 -
Riven"). Fetch it: `Record session` links the Record Sessions row (for an F40
recorded on a stream it is the stream's session, e.g. "2026-10-14 Cas Stream"),
`Social posts` links the carousel's Social Calendar row ("F40 Ziggs carousel",
Type Carousel, Platform Instagram, 1pm CT on the air date), `Sponsor reads`
links the sponsor (ENDGAME on Ziggs). Its `Tasks` relation can point at deleted
outline tasks ("1. Intro" ... were deleted on 10-15): fetch before trusting it.
The Tasks data source's relation columns cannot be filtered in SQL ("you must
view ... to query this column"); fetch linked pages directly instead.

Projects `Stage` options seen: Record, Edit, Review. The four shipped Radiance
F40s sit at Review.

## Step 1 writes

Record session (`update_properties`):

```json
{"State": "Recorded", "Footage offloaded": "__YES__",
 "Notes": "<keep the existing notes> F40 <Legend> record confirmed <D Mon>: vMix MultiCorder <D Mon> <start>-<end> CT (<length>, <n> angles: Call cam, Outputs 1-4), on Drive in <air>_F40-<Legend>/VODS (sizes match the local copy in F:\\Vmix Records\\F40-<Legend>)."}
```

Project: `{"Stage": "Edit"}` only if it is still `Record`, and
`{"Drive folder": "https://drive.google.com/drive/folders/<id>?usp=sharing"}`.

When the linked session is the wrong one (Orianna, 16 Oct: the project pointed
at "2026-10-15 Cas Stream", the record happened the next afternoon in the slot
held for "2026-10-16 F40 record: Riven"), create the real row instead, parent
`data_source_id` `02cbc637-8912-4bba-a464-4b6784766d52`:

```json
{"Name": "<YYYY-MM-DD> F40 record: <Legend>", "State": "Recorded", "Footage offloaded": "__YES__",
 "Setup": "Studio", "date:Date:start": "<ISO start, -05:00>", "date:Date:end": "<ISO end>", "date:Date:is_datetime": 1,
 "Projects": ["<project url>"], "Talent": ["<Cas url>", "<Sam url>"], "Notes": "<the record line above>"}
```

then set the project's `Record session` to just that row (the relation is
two-way, so the old row drops the project) and append "Update <D Mon>: F40
<Legend> was not recorded on this stream. It was recorded ... and has its own
row ..." to the old row's Notes. Write paths with forward slashes in Notes:
Notion eats the backslashes in `F:\Vmix Records\...`.

## Step 7: the packaging on the project card

The project page body is blank until this skill writes it. `insert_content`
with this layout (the Ziggs card is the worked example), every paste field in a
` ```text ` block (Notion shows them as "plain text" code blocks with a copy
button; titles carry `|` that plain text would escape):

````markdown
<callout icon="🎬" color="blue_bg">
	F40 Packaging, run <D Mon>: the record is confirmed, a first slice of the edit is on Drive, and the carousel and YouTube packaging are below. This page is the one place the copy lives: edit it here. Chapter times are on the first slice's clock and get re-timed on the final export.
</callout>
## Status
- **Record:** confirmed. <MultiCorder date, time, length>, <n> angles in VODS with sizes matching the local copy. Record session: <mention-page url="<record session url>"/>
- **First slice:** <slice length> (the show runs <raw show length>). <what was cut>. <program share>, <fly-in count>. <Premiere import verified, or not yet opened>.
	- [First Slice folder](<folder link>)
	- [Preview, 540p](<file link>)
	- [Timeline XML, local media on F:](<file link>) and [Timeline XML, Drive VODS media](<file link>)
	- [EDIT NOTES](<file link>)
- **Carousel:** 7 slides plus caption, posts <Ddd D Mon> 1pm CT. [Carousel folder](<link>). Social Calendar: <mention-page url="<carousel row url>"/>
- **YouTube package:** [PACKAGING - F40 <Legend>.md](<link>), [Packaging folder](<link>)
## Title
```text
<recommended title>
```
### Alternates
- <title> (Test & Compare B)
- <title> (Test & Compare C)
- ...
## Thumbnail concepts
1. ...
## Description
```text
<description with the chapters mapped onto the slice by map_times.py>
```
## Tags
```text
<tag line>
```
## First comment
```text
<pinned comment>
```
## Instagram carousel caption
Short version, fits Instagram's 2,200 character cap. The full version is in `CAPTION.md` in the [carousel folder](<link>).
```text
<short caption>
```
## Open before upload
- [ ] <each placeholder, verify-by-ear item, re-record deadline, override>
## Drive
- Episode folder: <link>
- First Slice: <link>
- Packaging: <link>
````

Write filenames in backticks: Notion turns a bare `CAPTION.md` into a link to
`http://CAPTION.md`.

Then the carousel's Social Calendar row:

```json
{"State": "Drafted", "Notes": "1pm CT on the public air date. 7 slides + CAPTION.md (full and short versions) built <D Mon>: <carousel folder link> . The caption copy lives on the <project name> project card."}
```

Leave its Copy empty: one copy, on the card, so an edit happens in one place.
Fetch both pages back and check the properties and the body.

## Not this skill's to change

The YouTube URL, Publish state, the long-form's upload and schedule, and the
carousel's posting belong to the people who post (Jenny posts; the project's
Stage moves to Review when Sam's edit is in review).
