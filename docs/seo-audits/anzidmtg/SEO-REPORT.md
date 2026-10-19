# SEO audit: youtube.com/@anzidmtg

**Scope:** 30 videos from the Videos tab, plus the Shorts and Live tabs.
7.5K subscribers, 1,163,573 lifetime views, 519 videos, channel opened Dec 2010.
Audited 2026-08-17.

**What this audit could not do.** This is not a channel I have source files for,
and YouTube now gates caption downloads behind a PoToken (the timedtext endpoint
returns an empty 200; innertube's `get_transcript` returns `FAILED_PRECONDITION`).
So there are no transcripts here, and **no timestamp is invented**. Every chapter
in the deliverable is either a timestamp the channel already published, relabelled,
or is flagged as needing a measurement pass. That distinction is the difference
between chapters that work and chapters that quietly point at the wrong minute.

---

## The short version

The content is working and the packaging is not keeping up. The recent Vendetta
batch is averaging 7.5K views against an older catalog median of 893, the
thumbnails are genuinely good, and the lowercase conversational title voice is
clearly landing. The problems are all in the layer nobody looks at after upload:
tag blocks, description first lines, and chapters.

The single most damaging pattern: **tag effort is inversely correlated with video
performance.** The channel's best video has its thinnest tag block. The
227-view video has one of its fattest.

| | Views | Tag chars (of 500) |
|---|---|---|
| `spiders. like, lots of them` | **15,684** | **106** |
| `Infinite recursion value with Kennen Control` | 12,354 | 153 |
| `welcome back... to the LEAGUE OF DRAVEN` | 9,258 | 146 |
| `ornn aggro is my guilty pleasure` | 7,362 | 164 |
| ... | | |
| `THE DECK THAT WON THE HOUSTON REGIONAL QUALIFIER` | **227** | 424 |

The videos that earned distribution are the ones telling YouTube the least about
what they contain.

---

## Baseline

Recent Vendetta batch, 14 videos over three weeks:

- Mean **7,519**, median **8,298**, total **105,262**
- That is roughly 9% of the channel's lifetime views, earned in three weeks

Older Riftbound catalog, 14 videos from 6 to 12 months ago:

- Mean **1,598**, median **893**

**Caveat, and it matters.** The ~9x gap is not a metadata result. Vendetta is a
set launch, the channel has grown, and the two groups are six months apart. The
only clean comparisons in this report are *within* the recent 14, which went out
to the same audience over three weeks. Where I use the older catalog, it is to
identify structural title habits, not to attribute view counts.

---

## Findings, ordered by value per minute of fixing

### 1. Thin tags on the videos that are working (~15 minutes, biggest win)

Five of the recent 14 use under 170 of the 500 available characters. The top
performer uses 106. The tag limit is the whole comma-separated block, not per
tag, and the channel is nowhere near it on exactly the videos where reach is
already proven.

`spiders. like, lots of them` carries six tags: `riftbound tcg, riftbound
vendetta, riftbound vex, riftbound kaisa, riftbound spiderling, vendetta
gameplay`. Missing: `vex gloomist`, `vex spiderlings`, `vex vs kaisa`, `riftbound
set 4`, `league of legends tcg`, `riftbound deck tech`, `riftbound tokens`. The
CSV supplies a 340-character block for it.

### 2. A misspelled keyword in a title (1 minute)

`The strongest pre-lift legend for Vendetta` should read **pre-rift**. The tag
block on that same video spells it correctly, which is exactly why this survived:
tags are collapsed on the upload screen, so nothing ever put the two side by side.

That video is the worst performer of the recent batch at 1,387 views against an
8,298 median. Some of that gap is content type, since sealed and pre-rift draw
less than constructed, and its sibling sealed video did 1,671 with a correctly
spelled title. So do not expect the typo alone to explain it. But the video is
currently unfindable by anyone searching its own topic, and the fix takes a
minute.

Its title suffix also reads `| Riftbound Gameplay` where every sibling reads
`| Riftbound Vendetta`, which breaks the series shape.

### 3. Chapters: 22 of 30 videos have none (the big one, and the slowest)

Across the whole audited set, 22 videos have zero chapters, 1 has a broken
2-chapter block, and 7 have working chapters.

In the recent batch alone that is **7.8 hours of unchaptered long-form**,
including the channel's two most-watched long videos:

| Video | Runtime | Views | Chapters |
|---|---|---|---|
| the best deck in the format: miracle kennen | 1:50:21 | 4,129 | 0 |
| Infinite recursion value with Kennen Control | 1:08:35 | 12,354 | 0 |
| testing nuclear ideas in control kennen | 1:15:11 | 4,181 | 0 |
| new tech for the best XP deck | 1:06:07 | 5,530 | 0 |
| play astral heron in your akali deck | 1:05:23 | 4,894 | 0 |
| Jayce is the best Aurora deck | 51:13 | 9,233 | 0 |
| The strongest pre-lift legend | 30:25 | 1,387 | 0 |

**And one silent failure worth its own line:** `"i lost to this... complete
insanity" - prismat` (12,735 views) has exactly two timestamps, `0:00` and
`33:28`. YouTube requires three to activate the chapter bar. That video has
looked chaptered to whoever uploaded it and has never actually had chapters.
Adding one real timestamp for the sideboard break turns it on.

Where chapters do exist, the labels are structural: `Game 1 / Sideboarding /
Game 2`. Those match no search. `Game 1: Vex Spiderlings vs Kai'sa` matches every
search for either deck. The CSV relabels all existing timestamps this way, using
matchups taken from each video's own description. No timestamp was moved.

### 4. Description first lines are spent on anything but the keyword (~20 minutes)

13 of the recent 14 videos do not contain the word "riftbound" in the first 160
characters, which is the text that becomes the search snippet.

The current openers include `let's talk`, `yeah, i had to do it to @samdsherman
at least once`, and `battling against @samdsherman again!`. On the 15.7K video,
the snippet Google and YouTube show contains no product name, no deck name, and
no legend name.

The CSV rewrites all 14 to lead with the deck and the set while keeping the
lowercase, conversational voice intact.

### 5. Tag drift on two videos (2 minutes)

- `new tech for the best XP deck` is a Kha'Zix video tagged `riftbound irelia`,
  `vendetta irelia` and `riftbound tentacles`. None appear in it.
- `testing nuclear ideas in control kennen` is tagged `riftbound master yi`,
  who is not in it.

These actively point YouTube at the wrong deck.

### 6. A deck name that never appears in its own title (2 minutes)

`new tech for the best XP deck` never says **Kha'Zix**. "XP deck" is an internal
shorthand, not a search term. The tags know it is a Kha'Zix video; the title does
not. Same pattern, weaker form, on `"i lost to this... complete insanity"`, where
**Annie** appears in neither the title nor the thumbnail (which reads THE TEMPO
QUEEN over Annie's own art).

That one earned 12.7K on pure curiosity, so the title is doing its job. The fix
is additive: keep the hook, append the deck.

### 7. Two wrong card names in published descriptions (2 minutes)

Checked against the live TCGplayer catalog (category 89):

- "tail-cloaked monarch" → the card is **Tail-Cloaked Matriarch** (Vendetta)
- "irresistable faefolk" → **Irresistible Faefolk** (Unleashed)

Also two copy-paste artifacts left in live descriptions: `jayce: and jayce:` and
`kennen list: heres kennen:`.

One name I could *not* verify: "Aurora" as used in `Jayce is the best Aurora
deck` matches no card in any Riftbound set, so I have treated it as an archetype
nickname and left it exactly as written rather than building tags around it.

### 8. Four livestream VODs sharing one title (5 minutes)

`Vendetta Playtesting with SamDSherman` appears three times verbatim, plus one
`...and TTA` variant, at 1,300 / 1,300 / 925 / 2,200 views. These are raw stream
titles that were never rewritten after broadcast. They compete with each other in
search and describe nothing. Retitle each with its matchup and date, e.g.
`vendetta playtesting: kennen control vs akali | full stream 8/10`.

### 9. The channel's About page is completely empty (5 minutes)

No description, no links. On a 7.5K-subscriber channel with a Twitch stream and
an X account that every video description links to.

The About description is a real ranking surface for channel search and the
"Channels" results shelf, and it is currently blank. It should name Riftbound,
the format, the stream schedule, and the co-stream partner.

### 10. The handle says MTG and the channel is Riftbound (a decision, not a task)

`@anzidmtg`, on a channel whose entire last year is Riftbound and whose two
remaining MTG videos are year-old MXP Houston VODs. Every Riftbound viewer who
searches for this channel by name is searching a string that says "mtg".

This is genuinely a judgment call and not obviously worth the cost. Renaming
loses whatever MTG-era brand equity exists and breaks inbound links. The cheaper
middle path is to set the **channel display name** to something like
`anzid | riftbound` while leaving the `@anzidmtg` handle alone. At minimum, the
About description should establish "Riftbound" immediately.

### 11. No Vendetta shorts (opportunity, not a defect)

22 shorts exist, historically doing 2K to 11K, but the most recent are from the
Unleashed and Spiritforged era. There are none for Vendetta, which is the current
search spike and the thing the long-form is already winning on. Every one of the
14 recent videos contains clippable moments.

---

## What is already working, and should not be touched

- **The thumbnails.** All 14 recent ones are true 1280x720 (no `hqdefault`
  fallbacks anywhere), with large legible type, real card art, and varied
  backgrounds. No series-identical problem. `FIVE SEAL CONTROL / KENNEN 2.0` is
  the best of them, because it escalates past the title instead of repeating it.
  The one exception is `miracle kennen`, where the thumbnail reads MIRACLE KENNEN
  and the title reads miracle kennen: same words twice, one wasted headline slot.
- **The lowercase conversational title voice.** `spiders. like, lots of them` at
  15.7K and `don't sleep on nasus or you'll get bonked` at 10.8K are the two best
  arguments for it. The rewrites in the CSV preserve it; where a deck name is
  added, it is appended, never substituted for the hook.
- **The decklist links.** Every recent description carries piltoverarchive links
  for both decks. That is genuinely good practice and is preserved in every
  rewrite.
- **Three Kennen videos in three weeks.** Worth watching for visual sameness
  (two of the three thumbnails lead with the same purple Kennen art), but the
  topic focus itself is right: it is the deck of the format.

---

## Ordered work list

| # | Task | Time | Videos |
|---|---|---|---|
| 1 | Fix the `pre-lift` → `pre-rift` title typo | 1 min | 1 |
| 2 | Paste the new tag blocks | 15 min | 14 |
| 3 | Add one timestamp to the prismat video so its chapters activate | 2 min | 1 |
| 4 | Paste the new descriptions (fixes snippets, card names, typos) | 20 min | 14 |
| 5 | Relabel existing chapters to matchup names | included above | 7 |
| 6 | Write the channel About description and add links | 5 min | n/a |
| 7 | Retitle the four duplicate livestream VODs | 5 min | 4 |
| 8 | Timestamp pass on the 7 unchaptered recent videos | ~2 hrs | 7 |
| 9 | Decide on channel display name | n/a | n/a |
| 10 | Cut Vendetta shorts from existing footage | ongoing | n/a |

Items 1 through 7 are about 50 minutes total and cover every finding except
chapters-from-scratch.

**Item 8 is the one that needs the creator.** Deriving those timestamps requires
either the source recordings or a caption download, and neither is available from
outside the channel. Two routes: run the videos through a local transcription
pass from the original recordings (fastest if the files still exist), or install
`yt-dlp` and pull YouTube's own auto-captions, which sidesteps the PoToken gate
that blocked the browser-based approach here.

---

## Deliverables

```
docs/seo-audits/anzidmtg/
├── anzidmtg-seo.csv     14 recent videos, paste-ready titles/descriptions/tags
├── SEO-REPORT.md        this file
├── build-csv.js         regenerates the CSV, enforces YouTube's limits
├── youtube-data.json    scraped live data + per-video diagnostics
├── vocab.json           verified card names from the TCGplayer catalog
└── THUMBNAILS/          the 14 recent thumbnails as published
```

The CSV keeps `current_title` beside `recommended_title` so each change can be
eyeballed before pasting. `build-csv.js` fails the build on a title over 100
chars, a description over 5000, a tag block over 500, an em dash (the channel
does not use them), or a chapter list that YouTube would silently refuse to
activate. It caught the prismat 2-chapter problem during this audit rather than
after publishing.

The older catalog (6 to 12 months, ALL-CAPS era) is deliberately not rewritten.
Those videos are on Set 1 and Set 2 content that the Vendetta audience is not
searching for, and the time is better spent on the 14 videos currently earning
distribution. The one structural note if they are ever revisited: several titles
sit at exactly the 100-character cap and truncate everywhere, and the searchable
entity tends to sit behind two pipe characters, e.g. `THE DECK THAT WON THE
HOUSTON REGIONAL QUALIFIER | Riftbound Gameplay | Annie vs Miss Fortune` at 227
views, where "Annie" starts at character 74.
