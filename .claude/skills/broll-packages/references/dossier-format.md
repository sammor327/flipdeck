# The dossier, as build_spec.py reads it

The dossier is a Google Doc. The Drive connector's `read_file_content` returns it as markdown in which
Docs escapes most punctuation, sometimes twice: `\*\*`, `\[`, `\#`, `\_`. `unescape()` takes off up to three
layers of backslashes. Save the connector output exactly as returned; do not clean it by hand.

## Structure the parser depends on

| What | Looks like | Used for |
|---|---|---|
| Top table (first 200 lines) | `\| photo \| rank \| [Name](...) \| [Tag](...) \| [id](riftregistry.com/players/<slug>-<id>) \| ...` | registry id to tag, so registry rows can name the other people in a clip |
| Player heading | `# **\#<rank> <Tag> (<First L>)<anything>**` | one section per player; `DO NOT AIR` anywhere after the name marks the whole player as never-air |
| Player card | 2-column table rows like `**Profile** \| [..](riftregistry.com/players/<slug>-<id>)`, `**Flags** \| ...` | the player's registry id (from Profile), and the production note (from Flags) |
| Category heading | `## **Trophy and champion moments**`, `## **Soundbites**`, `## **Interviews**`, `## **Personality and features**` | which table the rows belong to |
| Skipped headings | `## **Turn'em Sideways footage**`, `## **Game links (reference only)**` | never used; their rows still feed the marker cross-check |
| Pick count | `<n> picks out of <m> ...` under a category | shown in the spec as `dossier_counts` |
| Clip row (trophy, interview, feature) | `\| description \| [h:mm:ss](https://youtu.be/<id>?t=<s>) \| h:mm:ss to h:mm:ss \| check \| owner \|` | the moment is the range in column 3 |
| Soundbite row | `\| "quote" \| [h:mm:ss](link) \| context \| owner \|` | the moment is t to t + `--soundbite` |
| Whole-video row | watch cell starts with `[Start]` | the back handle is clamped to the end of the range (no footage past it) |
| Event appendix | sections after the players (any other `# ` heading) | not packaged; its rows still feed the marker cross-check |

If the dossier changes shape, edit `CATS`, `SKIP_HEADINGS`, the heading regex in `parse_dossier()` or the column
handling. Then rerun on a player you know well and compare the summary line with the dossier's own pick counts.

## Markers and codes (from the dossier's "Markers" and "How to read the tables" sections)

- A **bold `*`** at the start of a description means TES footage. It is excluded, as is any Frame.io link (those are TES files held by the producer).
- **`[DO NOT AIR]`** means the clip contains the never-air person. It is excluded, and its range is added to the never-air ranges.
- **`[BLUR]`** means that person may be in frame. The clip is kept, with a red slate band and `air = BLUR`.
- **`[CAUTION]`** means that person is mentioned in the audio. The clip is kept, with an orange slate band and `air = CAUTION`.
- An italic note at the end of a description, such as `*DO NOT AIR: ...*`, is moved into the moment's notes.
- **Check codes:**
  - T: checked against a transcript or captions.
  - V: checked by eye.
  - L: from a title only. Flag it: verify before use.
  - Registry rows get R, R? or R?? for high, medium or low confidence.
- **Owner:**
  - Riot: OK.
  - Player / 3P: flagged "get permission before air".
  - TES: excluded.

## Never-air ranges (why a clip can be excluded even when its own row is clean)

Never-air ranges come from two places:
- every registry interview row whose player or `others` include a never-air player's registry id;
- every dossier row anywhere that carries `[DO NOT AIR]`.

A moment that overlaps any of these ranges is excluded and flagged. When the player's own row lacked the
marker, the flag says so, and the dossier should be fixed. A moment that merely sits next to a never-air range
keeps its place, but the handle on that side is cut to stop 1 s short of the range, with a note.

Marker cross-check: a moment also picks up any marker that another dossier row has for the same video and a
start within 5 s. This catches markers written only on another player's copy of a group clip.

## Registry interviews (`--footage`)

`footage.json` key `interviews`. The row fields are:

| Field | Meaning |
|---|---|
| `e` | event |
| `p` | player id |
| `k` | kind |
| `c` | confidence |
| `v` | video id |
| `s`, `t` | start and end, in seconds |
| `d` | date |
| `others` | ids of other people in frame |

Every row for the player is added unless it duplicates a dossier moment.
- A registry row counts as a duplicate when it shares the video and either overlaps a dossier interview, trophy or feature by at least 50% of the registry row's length, or starts within 5 s of one.
- Soundbites never count as duplicates, because they are short pulls from longer interviews.

Kinds map to categories:
- Interview: `floor_interview`, `post_match_interview`, `desk_interview`, `stage_or_booth_segment`.
- Personality and features: `deck_tech`, `other`.

The description is borrowed from a dossier row with the same video and start (any player's). Otherwise it is
built as "<stream title> (<date>): <kind>, with <others>".

## Long-form

Moments longer than `--longform-cap` (30 min) are listed in Flags.md as NOT RENDERED and kept in the spec's
`excluded` list. `--include-longform` makes them eligible; under a budget they still only get a core.

There is one exception: a trophy row that spans a whole long VOD from 0:00. That means the dossier never located
the trophy moment. Under a budget it is left out and flagged NOT LOCATED. With `--budget 0` it keeps the last
`--trophy-tail` seconds (12 min) and is flagged UNVERIFIED.

## Spec shape (what render_packages.py reads)

`moments` is a list of clips. Each clip has:
- `n`, `video`, `url`;
- `clip_in` / `clip_out`: with handles;
- `moment_in` / `moment_out`: the span of its moments;
- `category`, `category_label` and `description`: from its longest moment;
- `owner`: Player or 3P if any moment is;
- `check`;
- `air`: BLUR beats CAUTION beats OK;
- `notes`;
- `items`.

Each item is one moment, with:
- `in` / `out`: the part kept;
- `full_in` / `full_out`: as on file;
- `trimmed`;
- `category`, `description`, `owner`, `check`, `air`, `source` and `notes`.

`excluded` holds everything left out, with a `reason`: TES, DO NOT AIR, long-form, not located, or left out for
length. Each has its link.
