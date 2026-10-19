# Shorts Packaging — Titles & Descriptions

How to produce `exports/TITLES-AND-DESCRIPTIONS.txt` for a shorts batch. These
rules adapt the TES packaging laws to the Shorts format. The full rulebook is
`../tes-video-packaging/references/key-learnings.md` — read it first if it
exists (title laws, Sideways Scale, SEO playbook, voice rules); this file
covers only what changes for Shorts and the output format. Podcast-batch
deltas are at the end of this file.

## Title rules (unchanged laws, shorts emphasis)

- **Exactly one ALL-CAPS intensifier per title.** A hyphenated word
  (DUAL-TYPE) counts as one. Zero caps = flat, two = spam.
- **"Riftbound" and/or the set name inside the first 60 characters.**
- **Verdict or claim, never a topic.** "Plaza Guardian Will BREAK Someday",
  not "Plaza Guardian Review". Questions that invite the fight are good
  ("The ANTHEM Rek'Sai and Darius Were Waiting For?").
- **Traceable to the cut.** The title must be provable by a line actually
  spoken in the short — quote-mined titles are the strongest ("The HOTTEST
  Take of My Life", "I Rated This Card WRONG in Real Time", "We Found the FIZZ
  Combo"). Never promise spice the cut doesn't contain.
- **Card name in the title when it fits**; if a curiosity title drops it, the
  card name goes in the description's first sentence instead ("riftbound
  [card name]" searches are uncontested entry points).
- Corrections/bloopers are content, per the voice rules — package them as the
  hook, don't hide them.
- Format: `Title Case Claim | Riftbound Vendetta` (the pipe segment carries the
  keywords when the claim itself doesn't).

## Description template (per short, ~5 lines)

```
<Card Name> <one-sentence verdict claim with the mechanic — keyword-rich, this
is the search snippet>. X/5 on the Sideways Scale <optional clause>. Riftbound
<Set> <Domain> ratings.
Full <Domain> set review: [<DOMAIN> VIDEO]
<Fight-invite CTA>? Comments — I read all of them.
#Riftbound #<Set> #<CardChampion or TCG>
```

- Rating always quoted in Sideways Scale units (the branded rating: 1 Binder
  fodder / 2 Outclassed / 3 Playable / 4 Strong / 5 Meta-defining; FULLY
  SIDEWAYS only if the video actually goes beyond the scale).
- The long-form funnel line is mandatory (shorts exist to feed long-form):
  placeholder style `[FURY VIDEO]` until real URLs exist — placeholders are a
  confirm-before-upload item.
- CTA is a specific fight-invite tied to the take, plus the reply guarantee.
- Exactly 3 hashtags: `#Riftbound #<Set>` + the champion if one anchors the
  short, else `#TCG`.

## File format

One `TITLES-AND-DESCRIPTIONS.txt` in `exports/`, plain text:

1. Header + **GLOBAL CONVENTIONS** block: the one-caps-word rule reminder,
   related-video + pinned-comment funnel instructions, suggested drop order
   (lead the release-window days with the bangers — highest ratings, memes,
   bloopers, corrections; then 2/day with domain variety), hashtag policy.
2. Sections per domain, one block per short:

```
--- <id>.mp4 (<duration>s, rating <X>) ---
TITLE:  <recommended>
ALT:    <one alternative, different angle or mold>

DESCRIPTION:
<paste-ready block per the template>
```

## Worked examples (from the Vendetta batch)

- Meme cut → meme title: short opens on "what you need to mimic a fraction of
  Stellacorn's power" → `A Fraction of Stellacorn's POWER | Riftbound Vendetta`.
- Correction cut → correction title: rates a 3, realizes on-air it's a 4 in
  Akali → `I Rated This Card WRONG in Real Time | Riftbound Vendetta`.
- Counterintuitive verdict → tension in the title: 5/5 on a vanilla 4/4 →
  `This "Vanilla" 4-Drop is a STAPLE | Riftbound Vendetta`.
- Blooper acknowledged in the description, not buried: "(Yes, I misread the
  card number on air. I hate myself.)" — self-aware beats polished.
- Quote-flex ending → quote title: `The HOTTEST Take of My Life (Glowstone) |
  Riftbound` with description CTA "Tell me it's not good."

## Podcast-batch deltas (from the WP EP56 batch)

Discussion cuts from The Winning Point package differently from card ratings:

- **No Sideways Scale line** — there is no rating. The description's first
  sentence is still keyword-rich (card names, "Riftbound", the set, "The
  Winning Point Ep NN") because it's the search snippet.
- **Funnel to the full episode**, not a domain review: `Full episode:
  [EPNN VIDEO]` placeholder, confirm-before-upload. Pinned comment repeats
  the episode link + the fight-invite question.
- Titles follow the same laws (one ALL-CAPS word, Riftbound/set in the first
  60 chars, traceable to a spoken line) — quote-mined titles remain the
  strongest: `I Am an Aspirant's Climb ABUSER`, `Snapcaster Mage Was WAY
  Better Than Fizz`, `Turn-One Teemo, and They're Just DEAD`.
- Hashtags: `#Riftbound #<Set>` + the champion the short anchors on (else
  #TCG).
- **Thumb text is part of packaging** (the first-frame title card): it must
  ESCALATE the title, never repeat it — title carries the claim, thumb
  carries the emotion or the money number. Worked pairs: "I Am an Aspirant's
  Climb ABUSER" / "They Banned My Baby"; "Telling an Ezreal Player to Win
  QUICKLY" / "6 AM. Saturday."; "Turn-One Teemo..." / "100 Might. One Board."
- Drop order still leads with the bangers (meme deck, hot take), 2/day, and
  varies the vibe day to day; cast/community cuts anchor the tail.
