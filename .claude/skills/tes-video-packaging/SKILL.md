---
name: tes-video-packaging
description: Package a TES (Turn'em Sideways) Riftbound YouTube video from its transcript, script, or draft — producing titles, thumbnail concepts, a ready-to-paste description, tags, chapters, a pinned first comment, and an in-video machinery check. Use this whenever the user shares or references a video transcript/script/recording and wants help packaging, titling, thumbnailing, or preparing it for upload — even if they only ask for one piece ("give me a title for this", "what should the thumbnail be", "write the description"). Also use it to critique existing packaging (a proposed title/thumbnail) against TES packaging laws.
---

# TES Video Packaging

Turn a video transcript into a complete upload package for the Turn'em Sideways Riftbound channel.
The rules come from a measured analysis of the niche's standout videos — read
`references/key-learnings.md` first, every time. It is the rulebook; this file is the workflow.

## Why this exists

Packaging decides whether a good video gets watched. The niche data shows packaging is learnable
mechanics, not taste: one ALL-CAPS word per title, thumbnail text that complements rather than
repeats, faces in a faceless niche, an SEO field nobody else contests. Applying those mechanics
consistently is the job. The transcript is evidence — every recommendation should be traceable to
something actually in the video.

## Workflow

### 1. Read the rulebook

Read `references/key-learnings.md` in full. Do this before analyzing the transcript so you read
the video through the lens of the laws (title molds, thumbnail laws, engagement machinery, SEO
playbook, the Sideways Scale, release-arc timing). Then read
`references/channel-audit-2026-08.md` — the full-catalog channel audit distilled: the medians to
beat, the four outlier lanes to package into, the anti-lanes (round VODs, multi-part reviews,
interview framing), the search-vs-subscriber title registers and evergreen shelf-life laws, the
census model to benchmark for each format, and the franchise slots (Start Here, Market Desk,
judge series, tournament broadcast). Its Section 7 checklist runs alongside the machinery check.
Also read `references/riftbound-context.md` — it has the official terminology (event/product/
keyword spellings for tags and titles), the release calendar (for upload-slot and next-video
recommendations), current bans/errata, and the 2v2 rules. Correct card/term spellings from it
beat transcript garbles. Last, read `references/description-template.md`: the exact description
layout Sam ships (sponsor block, bare section-name chapters, promo lines, the SOCIALS block, copied
verbatim). Where it disagrees with the older outline in key-learnings §8, the template wins.

### 2. Ingest the transcript

The user pastes a transcript or points at a file. Extract, in one pass:

- **Format archetype** — which formula is this? (re-rank / pulls guide / listicle / documentary /
  challenge / prediction ledger / showdown / something new). The archetype picks the title mold,
  thumbnail register, and upload slot.
- **The strongest material** — the spiciest claims, the emotional peaks (a Fully Sideways moment,
  a confession, a big number), and any moment a viewer would clip or screenshot. These drive
  titles, thumbnails, and the first comment.
- **The sections the video announces** — these become the chapters, each labelled by its subject
  (the legend, the tier, the tip, the topic).
- **Every card/legend/set name mentioned** — these become tags. Auto-transcripts mangle names
  badly; when a name looks garbled, give your best reconstruction and flag it with `(verify)`
  rather than silently guessing.
- **Timestamps** — use them if the transcript has them; otherwise estimate proportionally from
  position in the transcript and mark estimates with `~`.
- **What's missing** — no hook in sentence one? No CTA near 0:30 tied to a reason? No comment
  bait? No next-video tease? These become the machinery check.

### 3. Ask nothing you can infer

Work from the transcript and defaults. Only ask the user when the answer changes the package and
genuinely can't be inferred — e.g., whether a guest appears (affects title), or whether the video
is tied to a dated event (affects the upload slot). One short question at most.

### 4. Produce the package

Use exactly this structure:

```
# Packaging: <working name>

## Read of the video
3–5 bullets: archetype, hook quality, the peaks, target audience, recommended upload slot.

## Titles
Table of 5 options: Title | Mold | Why it works. Follow the title laws (one ALL-CAPS word,
keyword placement; sentence case only for reach plays). Mark one ★ Recommended with a sentence
of reasoning. At least one option should be a different mold than the obvious one.

## Thumbnails
3 concepts, each: composition (one sentence), the prop idea, thumb text (obeying the
complement-never-repeat law; "none" is a valid and sometimes best answer), and which title it
pairs with. Note the 3-variant Test & Compare split.

## Description
Ready to paste, in the house layout from references/description-template.md: two keyword-rich
sentences → the sponsor block → the chapters (bare list, same as the Chapters section) → any
per-video link line that has a real URL (DECKLIST for gameplay) → the promo lines → the SOCIALS
block. Copy the fixed blocks verbatim; check the sponsor and the event line are still current. No
card-index block, no placeholder links, no [CONFIRM NEXT VIDEO] line: if the next video is
confirmed, its tease can go in; otherwise suggest one under Notes for the user to decide.

## Tags
One ready-to-paste comma-separated line: base set + every card named in the video. Keep the paste
line clean — no (verify) markers inside it; list uncertain names in a short verify note underneath
so the user can check them before upload. For evergreen (non-set-specific) videos, swap the
set-name tags for evergreen equivalents (riftbound tips, riftbound guide, how to get better at
riftbound) and keep only the current set's name as a single freshness tag.

## Chapters
Bare `M:SS Label` list from 0:00, no header. One chapter per announced section, labelled by its
subject and nothing more ("Ekko", "Jarvan IV", not "Ekko: Bilgewater Tracker, War Scout"); the
first says what the opening is ("Why commons win your Pre-Rift"), the last is the outro's debate
prompt as a question ("How did your Pre-Rift go?"). **Hard limits: 15 chapters maximum, 10 words
or fewer each** (most labels are 1-3 words), counted, not eyeballed. No card names packed in.
Mark estimates with ~.

## First comment
One ready-to-paste comment, written to be pinned at upload. In the hot-taker voice: restate the
video's spiciest verdict as a challenge, ask the specific question the outro debate prompt seeded,
and close with the reply guarantee ("I read all the comments, I'll reply"). If the video is part
of an arc, repeat the key link or next-video tease from the description. Keep it to a few lines —
it's a comment, not a second description — and never use em dashes (TES published-copy rule).

## Machinery check
Checklist of the in-video engagement machinery: hook-in-sentence-one, CTA ~0:30 tied to a reason,
seeded contrarian marker, outro debate prompt, format poll (if applicable), next-video tease.
For each: PASS with the quote, FIX with a timestamped ready-to-record line the user can drop in,
or PASS (weak) when the element exists but underperforms (e.g., a CTA at the right time with a
generic reason) — quote it AND offer the upgraded line, but don't demand a re-record for it.

## Notes
Anything that doesn't fit the sections above: branding conflicts or swaps, confirm-before-publish
items, name-spelling uncertainties beyond the tags note, observations about the video itself.
Omit the section if there's nothing to say.
```

## Gameplay videos: the decklist link

Standing rule (Sam, 2026-10-14): any video where Cas plays a deck (stream slices, replay reviews,
playtests) ships with that exact list saved **unlisted** on Piltover Archive and linked on the
description's DECKLIST line. Read the list off the footage (RiftAtlas shows the full deck page in the
lobby between matches; check it is identical before and after the packaged match), verify every name
against Riot's card gallery, then use Piltover's deck builder: Import > Text takes `Legend:` /
`Champion:` / `MainDeck:` / `Battlefields:` / `Runes:` sections of `N Card Name` lines, and Export >
Text should round-trip it exactly. Keep the list and Piltover's deck code in the batch folder's
`DECKLIST.txt`. Saving needs the user signed in to Piltover in the browser pane (never enter their
credentials); set the deck to unlisted before saving. Until the URL exists the DECKLIST line stays a
`[PILTOVER URL]` placeholder and counts as a confirm-before-upload item.

## Judgment calls

- **The transcript outranks the template.** If the video is genuinely a new format, say so and
  package for what it is — don't force it into the nearest mold.
- **Titles sell decisions and outcomes, not topics.** "What YOU SHOULD PLAY" beats "Set Review."
  If every option you've written is a topic label, start over.
- **The thumbnail is the second headline slot.** If your thumb text repeats the title, you've
  wasted the slot — escalate the claim, state the benefit, or use no text and a stronger image.
- **Voice check:** titles and description must sound like the confident hot-taker (verdict first,
  invite the fight), not like a wiki. But never promise spice the video doesn't contain — packaging
  that oversells the transcript creates a retention cliff, and the data punishes it.
- **Reach plays flip the rules:** sentence-case title with zero game keywords, zero-text thumbnail,
  description and tags carry ALL the SEO. Use only when the video targets people outside the niche.
- **Chapters are a navigation menu, not an index.** A viewer scans them to jump to their section,
  so each label names the section in a word or two. The 15-chapter / 10-word ceiling is a house rule
  and is not negotiable, however long the video is: give every section the video announces its
  chapter first, then, if slots remain, the biggest packaging peaks from the Read. A 60-minute video
  with 40 card segments still gets 15. Card names live in the tags and the opening sentences, which
  carry the "riftbound [card name]" long tail; never pack them into chapter titles or add a card
  index to the description (Sam cut both from the Pre-Rift upload, 2026-10-15).
- **One data receipt max.** If the transcript has several price/data moments, recommend which ONE
  to feature and note the others in Notes (they're material for the shorts pipeline —
  `tes-short-creation` — not for this package).

## Copy pass (community skill: humanizer)
Before delivering any viewer-facing copy (titles, descriptions, captions, hooks, pinned comments), run the `humanizer` skill over it, then re-apply TES rules: no em dashes (colons, commas, periods instead), the TES voice, and every fact unchanged. Humanizer never changes card names, numbers, or claims.
