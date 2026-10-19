# The failure taxonomy

What to look for, how to detect it, and why it costs views. Ordered roughly by
value-per-minute-of-fixing.

The through-line: every one of these fails **silently**. Nothing errors, nobody
gets an alert, and the channel concludes the content underperformed when the
packaging did. That's why a systematic pass finds things the creator — who
watches these numbers daily — has not noticed.

---

## 1. Tags carried over from the wrong season, set, or product

**Detect:** compare each video's tag array against what the transcript is
actually about. A cheap signal: tags naming an entity the video never mentions.

**Why it happens:** the tag block gets pasted forward from the last series. It
is invisible on the upload screen because tags are collapsed by default.

**Cost:** total. The video is telling YouTube it's about a topic it isn't, right
when the correct topic is peaking. If keyword research shows the correct term
trending or "Breakout", quantify it that way — that's what makes the finding
land.

**Seen in the wild:** six videos titled "Vendetta Set Review" carrying
`spiritforged`, `spiritforged set review`, `riftbound set 2` — the *previous*
set — with zero `vendetta` tags, published into the Vendetta search spike.

## 2. Videos with no tags at all

**Detect:** the `keywords` key is absent from `ytInitialPlayerResponse.videoDetails`.

**Cost:** lower than (1) — YouTube leans on title, description and engagement
more than tags — but it's minutes of work, and it disproportionately shows up on
the *best* videos, because a video that took off was usually uploaded in a hurry.

Check the top performer specifically. If the channel's biggest video has no
tags, say so plainly: that's the highest-leverage minute available.

## 3. The primary keyword is missing from titles

**Detect:** take the top queries from the keyword research and grep the titles.

**Cost:** high and compounding. A title is the strongest relevance signal there
is. A series that says "Vendetta Set Review" but never "Riftbound" misses the
head term of its own niche.

**Fix carefully:** the keyword should land in the first ~60 characters, without
wrecking the series shape viewers recognise. `EVERY FURY CARD RANKED | Vendetta
Set Review Part 1` → `Every Fury Card RANKED | Riftbound Vendetta Set Review
Part 1` keeps the series legible and adds the head term.

## 4. Chapters at structural boundaries instead of per-topic

**Detect:** the description has chapters, but they read `Intro / Uncommons /
Rares / Epics` — labels describing the video's *structure* rather than its
*content*.

**Cost:** an entire discovery surface left unused. See `chapters.md`.

## 5. Thumbnail text repeats the title

**Detect:** read the thumbnail and the title together.

**Cost:** the thumbnail is the second headline slot, and repeating the title
wastes it. Text should escalate the claim or state the benefit. A video titled
"A Riftbound Card Just Sold for $115,000" with `$115k!!` on the thumbnail has
said one thing twice.

## 6. Series-identical thumbnails

**Detect:** view a series' thumbnails as a set, the way the feed shows them.

**Cost:** part 5 looks like a re-upload of part 2, so returning viewers scroll
past. Watch for monotonic decay across a series released in one week — that's
the cleanest comparison you'll get, since age and topic are controlled.

**Seen in the wild:** six set-review parts sharing one magenta/green background,
declining 2.3K → 1.9K → 1.9K → 1.7K → 1.6K → 1.1K.

## 7. Thumbnail and title answer different questions

**Detect:** state the question the title asks, then the question the thumbnail
answers. If they differ, the click is unearned and the retention cliff follows.

**Seen in the wild:** title "Is Ekko Riftbound's Next Banned Card?" over a
thumbnail reading `+2 SIDEBOARD`, with Ekko nowhere in the image.

## 8. Low-resolution thumbnail uploads

**Detect:** `maxresdefault.jpg` 404s, or the file is ~24KB rather than ~150-250KB.

**Cost:** a soft, blurry thumbnail on large surfaces (TV, desktop home).

## 9. Titles that lead with a name the audience doesn't search

**Detect:** a title whose first words are a person's handle, when the *thing*
they're known for is the searchable term.

**Cost:** the searchable entity gets buried or omitted. "Fastest Grand Finals
Ever. Interview with Factor, the Final Unleashed Champion" — 742 views, the
worst of its batch — never mentions Master Yi, the deck that won a 1,661-player
event, in title, thumbnail, or tags.

**Fix:** lead with the deck, the result, or the number; make the name the
subtitle.

---

## Reporting

Three things make the report get acted on:

1. **Quantify against the channel's own baseline.** "1,118 views against a
   2,300 median" beats "underperformed".
2. **Order the work by value per minute.** Retagging six videos is six minutes
   and the biggest win; new thumbnails are a week and worth less.
3. **State the caveats.** Videos of different ages aren't cleanly comparable; a
   six-point correlation inside one series is suggestive, not proof. Saying so
   makes the strong findings more credible, not less.

And say plainly what's already working. The channel's outlier is a template to
copy — identify what it does right and point the rest of the catalog at it,
rather than treating every video as a problem to be fixed.
