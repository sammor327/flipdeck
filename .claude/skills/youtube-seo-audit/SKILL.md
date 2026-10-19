---
name: youtube-seo-audit
description: >
  Retroactively audit and rewrite the metadata on videos that are ALREADY
  PUBLISHED on YouTube: pull live view counts, titles, descriptions and tags
  off the channel, batch-transcribe the source files locally, derive per-topic
  chapter timestamps accurate to the sentence, rewrite the descriptions, and
  export everything to a paste-ready CSV. Use this whenever someone points at
  a folder of uploaded videos or a channel and wants descriptions rewritten,
  tags fixed, timestamps or chapters generated, keyword research applied, or
  asks why their videos "aren't getting views" / "aren't showing up in search".
  Trigger on vague asks too: "redo my descriptions", "add timestamps to these",
  "can you SEO these videos", "audit my channel", "make a CSV of new
  descriptions", "check my tags". Also use it for a single published video that
  needs its metadata fixed after the fact. Do NOT use it to package an
  unpublished video from a script or transcript — that is tes-video-packaging.
---

# YouTube SEO Audit

Fix the metadata on videos that are already live. The work is: find out what
they actually say, find out what they currently claim, and close the gap.

The reason this is worth doing carefully is that published metadata rots
silently. Nothing errors when a tag block is copy-pasted from last season, or
when a title omits the one word the whole audience searches. The video just
quietly underperforms, and the channel concludes the content was wrong when the
packaging was.

## Scope check first

If the video hasn't been published yet and you're working from a script or a
draft, this is the wrong skill — `tes-video-packaging` owns pre-upload
packaging, and it holds the title/thumbnail/voice rulebook. Read that skill's
`references/key-learnings.md` for the creative laws; this skill covers the
retroactive mechanics. When both apply (auditing published videos on a channel
that has a packaging rulebook), read the rulebook first so your rewritten
titles match the channel's established voice instead of inventing a new one.

## Workflow

### 1. Inventory and scope

Get the list of videos and where the source files live. Confirm which channel
they belong to. If the user supplied keyword research (Google Trends exports,
Ahrefs, Search Console), read it now — it decides which terms the rewrites
chase, and it is usually the evidence that turns a vague finding ("tags look
old") into a specific one ("you are missing the one Breakout term").

### 2. Pull the live data before touching anything

You cannot audit metadata you haven't read. Get, for each video: video ID, view
count, publish age, current title, current description, current tags.

Read `references/youtube-data.md` for the extraction recipes. The short version
is that the rendered channel page won't help you (the grid is virtualised and
needs a compositing browser), but `ytInitialData` and `ytInitialPlayerResponse`
are in the page's JavaScript regardless, and a same-origin `fetch` loop pulls
every video's full description and tag array in one call.

Record it to a JSON file as you go. You will refer back to it constantly, and
re-scraping is slow.

### 3. Establish the performance baseline

Compute the channel's recent median views and note the top performers. Every
finding gets judged against that baseline, not against zero.

Be honest about what the numbers can carry. Videos of different ages aren't
directly comparable, and a six-part series released over one week *is* — say
which comparisons are clean and which are directional. A finding stated with
its caveat is more useful than one stated with false confidence.

### 4. Transcribe the sources

```bash
node scripts/transcribe-batch.js --src "<video dir>" --out "<transcript dir>" --keep-srt
```

Pass `--keep-srt`. The readable `.txt` is for you to understand the video; the
`.srt` is what chapters get built from, and step 6 needs it.

Transcription is the slow step (roughly 5x realtime aggregate on a many-core
desktop). Start it early and do the scraping and baseline work while it runs.

### 5. Build a vetted vocabulary

Transcribers mangle proper nouns, and shipping a mangled name is worse than
omitting it — it's unsearchable *and* it reads as sloppy to the audience who
knows better. Before writing anything, get a real list of the names the videos
discuss: a product catalog, a card database, an API, a roster, the event's own
results page.

In this repo, Riftbound card names come from tcgcsv (TCGplayer mirror,
category 89). `references/youtube-data.md` has the fetch.

Save it as JSON — either a flat array or `{group: [names]}`. Grouping pays off
immediately: in a set-review video, hits from the *current* set are the cards
being reviewed and hits from older sets are cards mentioned for comparison. The
group label tells you which is which, and only the former belong in chapters.

### 6. Derive the chapters from the SRT, never from the readable transcript

```bash
node scripts/find-timestamps.js --srt <file.srt> --terms vocab.json --fuzzy
node scripts/find-timestamps.js --srt <file.srt> --phrases "we have Jhin" "next is Vex"
```

Use `--terms` when the video walks a list of known things (cards, products,
decks). Use `--phrases` when it walks topics — feed it the actual words the
host says to open each segment, lifted from the transcript.

**The `[mm:ss]` markers in the readable transcript are the start of a ~30s
window, not the moment a phrase is said.** A chapter built from them can land
half a minute early, in the middle of the previous topic. The SRT cues are a
few seconds each; that's the resolution chapters need.

Verify anything marked `~` (a fuzzy match) before shipping it. And when a
timestamp looks wrong, go back to the SRT rather than trusting a grep — see the
`grep -B` trap in `references/chapters.md`, which silently returns the *last*
occurrence when you wanted the first.

### 7. Write the rewrites

Per video: a recommended title, a full ready-to-paste description, and a tag
line.

Description shape that works:

```
Two keyword-rich sentences. These are the search snippet, so the primary
keyword and the specific proper nouns belong here, in prose, not as a list.

A second paragraph naming the things covered, so search has something to match
and a human can tell whether this video answers their question.

⏱️ CHAPTERS
0:00 ...

Links block
Series/next-video line
```

Judgment calls that matter more than the template:

- **Keep what's working.** If a video massively outperformed, do not "fix" its
  title. Add the missing tags and chapters and leave the packaging alone. The
  channel's best performer is a template to copy, not a problem to solve.
- **Never oversell the transcript.** A description promising a spice the video
  doesn't contain buys one click and loses the viewer at thirty seconds.
- **Chapter labels are search surface.** `0:00 Intro / 9:19 Uncommons` matches
  nothing. `9:19 Helm of Suppression` matches every search for that name.
- Match the channel's existing punctuation and formatting conventions. If they
  don't use a character, don't introduce it.

### 8. Validate before handing it over

```bash
node scripts/validate-package.js --csv out.csv --runtimes runtimes.json
```

This catches the failures that are invisible until someone pastes: tags over
500 characters (the limit is the whole comma-separated block, not per tag),
descriptions over 5000, titles over 100, and chapter lists that YouTube will
silently refuse to activate because they don't start at 0:00, don't ascend, or
put two entries less than 10 seconds apart. `--runtimes` (a `{videoId:
seconds}` map) additionally catches chapters past the end of the video, which
is the signature of a timestamp that was estimated rather than measured.

Add `--ban "—"` or similar if the channel has characters it doesn't use.

Generate the CSV from a script rather than by hand. You will regenerate it
several times as feedback arrives, and a script makes that a one-line rerun
instead of a re-edit. Enforce the limits inside the generator too, so breakage
surfaces at build time.

### 9. Report the findings

The CSV is the deliverable; the report is what makes it actionable. Lead with
the finding that costs the most, quantified against the baseline, and end with
an ordered work list — cheapest high-impact fix first.

`references/audit-checks.md` is the failure taxonomy: what each problem looks
like, how to detect it, and why it costs views. Read it before writing the
report so you don't miss the ones that don't announce themselves.

## Output structure

```
<audit folder>/
├── <name>.csv              the deliverable, one row per video
├── SEO-REPORT.md           findings, baseline, ordered work list
├── TRANSCRIPTS/            one .txt per video
├── THUMBNAILS/             current thumbnails as published
├── youtube-data.json       scraped live data + tag audit
├── vocab.json              verified proper nouns
└── build-csv.js            regenerates the CSV
```

Useful CSV columns: `video_id`, `youtube_url`, `views`, `priority`,
`current_title`, `recommended_title`, `new_description`, `tags`,
`tags_char_count`, `biggest_seo_problem`, `thumbnail_recommendation`.

Keeping `current_*` beside `recommended_*` lets the user diff before pasting,
which is what makes a bulk rewrite something they'll actually apply.

## Reference files

- `references/youtube-data.md` — scraping recipes, hard limits, catalog lookups
- `references/chapters.md` — chapter derivation, timestamp traps
- `references/audit-checks.md` — the failure taxonomy and how to detect each

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.
