# Chapters and timestamps

Chapters are the highest-leverage part of a retroactive audit, because most
channels either skip them or set them at structural boundaries. YouTube surfaces
chapter labels as suggested clips in both YouTube and Google search, so every
per-topic chapter is a search entry point that didn't exist before.

Compare:

```
Intro / Commons / Uncommons / Rares / Epics     <- matches no search anyone runs
0:00 Intro
1:36 Brittle Steel
4:30 Oasis Raider                               <- matches "riftbound oasis raider"
```

Same video, same content. The second one is discoverable.

## Where timestamps come from

**The SRT cues, always.** Whisper emits cues of a few seconds each — that's the
resolution chapters need.

**Never the bucketed readable transcript.** A `[mm:ss]` marker there is the
start of a ~30-second accumulation window, and the phrase you're looking for can
be anywhere inside it. Building chapters from those markers puts the chapter up
to half a minute early, in the middle of the previous topic. This is subtle
because the result *looks* plausible — the numbers are in the right region and
ascend correctly. Verify against the SRT.

## Two ways to find the moments

**Known vocabulary** — the video walks a list of named things:

```bash
node scripts/find-timestamps.js --srt v6.srt --terms vocab.json --fuzzy
```

**Spoken cues** — the video walks topics. Read the transcript, lift the actual
words the host uses to open each segment, and search for those:

```bash
node scripts/find-timestamps.js --srt v3.srt --phrases \
  "Emperor of the Sands Azir" "Victor finalist" "Colin's set deck"
```

Phrases beat single words here. "Diana" appears throughout a tournament recap;
"Diwali playing Diana" appears once, where that segment starts.

## Reading the output

```
   3:35  ~Forsaken Baccai  [VEN]
   6:55   Wages of Pain    [SFD]
```

- `~` marks a **fuzzy** match — the transcriber wrote something close but not
  identical ("Kai Reaper" for "Baccai Reaper"). These are usually right and are
  exactly the hits you'd otherwise lose, but check each one.
- `[VEN]` / `[SFD]` are vocabulary groups. In a video reviewing the VEN set,
  SFD and OGN hits are cards named for **comparison**, not cards being reviewed.
  They don't belong in chapters. Without the group label this is invisible, and
  you end up with a chapter for a card the video mentions in passing.

Ordinary-speech collisions are the other false positive: single-word entries
like "Challenge", "Discipline", "Shadow" or "The List" match normal sentences.
`--min-words 2` filters most of them; the rest you catch by reading the list
against the transcript.

## The grep trap

When double-checking a timestamp by hand, this is wrong:

```bash
grep -i -B4 "stargazer" file.srt | grep -oE '^[0-9:]+' | tail -1
```

`grep` prints **every** match with its context, so `tail -1` gives you the
timestamp of the *last* mention. You wanted the first. It produced a chapter
30 seconds late in exactly the case it looked most convincing.

Use `-m1` to stop at the first match, or just use `find-timestamps.js`, which
walks parsed cues and can't make this mistake.

## Validity rules

YouTube activates chapters only if all of these hold:

- the first entry is exactly `0:00`
- there are at least 3 entries
- timestamps ascend
- consecutive entries are >= 10 seconds apart

One violation disables chapters for the entire video, silently. `scripts/validate-package.js`
checks all four, plus (with `--runtimes`) whether any chapter lands past the end
of the video — which is the reliable signature of an estimated timestamp.

## Practical notes

- When the first topic starts within a few seconds of 0:00, fold it into the
  intro line (`0:00 Intro: Affectionate Poro`) rather than emitting `0:00 Intro`
  and `0:05 Affectionate Poro`, which breaks the 10-second rule.
- Chapter labels should carry the searchable proper noun, not a generic word.
  `3:52 Ekko: the real MVP` beats `3:52 The MVP`.
- A long reference video is where this pays most. A 44-minute tournament recap
  covering 39 decks supports ~41 chapters, which is 41 new entry points from
  one description edit.
