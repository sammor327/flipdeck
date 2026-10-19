# Podcast Pipeline Reference (The Winning Point)

Deep details for multi-cam podcast shorts. Written from the WP EP56 batch build
(2026-07-24, 8 shorts, two revision rounds) — every gotcha below was hit for
real. Read this whole file before touching `build-podcast-short.ts`,
`speaker-activity.ts`, `mix-podcast-audio.ts`, or `PodcastShort.tsx`.

## Contents
1. [Footage model & feed audit](#footage-model--feed-audit)
2. [speaker-activity.ts (envelopes + offsets)](#speaker-activityts)
3. [Transcription strategy](#transcription-strategy)
4. [Cut selection & interior trims](#cut-selection--interior-trims)
5. [Config schema (PodcastCutConfig)](#config-schema)
6. [build-podcast-short.ts internals](#build-podcast-shortts-internals)
7. [PodcastShort composition](#podcastshort-composition)
8. [Face-centering pass](#face-centering-pass)
9. [Thumbnail title cards](#thumbnail-title-cards)
10. [Music & SFX (Epidemic Sound)](#music--sfx-epidemic-sound)
11. [Verification checklist](#verification-checklist)
12. [Failure modes table](#failure-modes-table)

## Footage model & feed audit

A podcast batch folder contains one 1920x1080@60 mp4 PER SPEAKER with that
speaker's ISOLATED mic audio, plus a `*-program.mp4` — the composed show feed
carrying the FULL AUDIO MIX (EP56: `wp56 isolated footage/ep56-v1-{anu,
blevins,charmer,pastry,program}.mp4`). Do not assume this layout for a new
batch — verify it:

1. `ffprobe` every file: resolution, duration, audio streams. Speaker feeds
   whose durations differ from the program feed by more than ~1s are truncated
   (joined late or left early) — note the gap; clips inside it cannot use that
   speaker's camera. EP56: pastry's feed ENDED 200s before the program feed
   (he left the call); the show even jokes about it at 44:18.
2. Confirm mic isolation with 15s `volumedetect` windows at 3 spread-out
   timestamps: in a truly isolated feed, a non-speaking speaker sits near
   -91 dB while the active one is at -19..-32 dB. If every feed is loud in
   every window, the audio is a mix, not isolated — the whole
   speaker-attribution approach changes; stop and tell the user.
3. Extract one frame per feed (`ffmpeg -ss 600 -frames:v 1`) and LOOK: learn
   who is who, note each face's rough position, and identify the program feed
   (a composed layout — 4-up gallery, show branding — not a person).

4. Run `node scripts/wp/feed-preflight.js name=<video> ...` on every camera
   feed. It reads each feed's real frame timing and its PICTURE cadence (steady
   container timestamps hide repeated frames), black bars and resolution, and
   prints the `fps` to set per feed. WP67 is why: Charmer's 60 fps file held a
   30 fps camera with dropped frames and Blevins's held about 38 real frames a
   second, the 60 fps render put every irregular repeat on screen (13 to 20
   off-rhythm frames a second), and Sam struck the shorts built on them as
   choppy. `build-podcast-short.ts` now conforms every feed's mezzanine to a
   steady `fps` (default 30), which doubles each frame evenly in the 60 fps
   render; set `fps: 60` on a feed only when the preflight calls it a true 60
   fps camera.

The program feed is the master: its audio goes into every short (reactions and
laughs stay audible), its transcript is the content map, and its baked-in logo
was the source for `public/brand/wp-logo.png` (luma-keyed crop; already done,
reuse the asset).

## speaker-activity.ts

`npx tsx scripts/shorts/speaker-activity.ts <outDir> <programMp4> <name=mp4>...`

Decodes every feed to a mono RMS envelope (40ms windows) and aligns each
speaker feed to the program feed by cross-correlation, writing
`speaker-activity.json` ({windowMs, program:{envelope}, feeds:{name:
{offsetSec, envelope}}}). `programTime = feedTime + offsetSec`.

- The correlation is NORMALIZED (mean-removed, per-lag norms). This is not
  optional: a raw dot-product favors lags with more loud-section overlap and
  once mis-aligned a feed by -12s, locking to the edge of the fine search
  window. If an offset lands at a search boundary, treat it as wrong.
- Sanity-check offsets: same-session platform recordings almost always align
  within ±0.5s. A large offset for one feed deserves a wide-sweep re-check
  (top-8 lags by normalized r) before you trust it.
- Run once per batch. The JSON is reused by every short config.
- **One offset per feed is not always enough.** vMix's call buffer can step
  mid-show: on the WP67 bonus Charmer's call sat 0.71, then 0.53, then 0.29 s
  behind the program at different points, while Cas's held at 0.29. A short
  rendered on the wrong offset is out of lip sync by the difference. Check
  each short's window with `node scripts/wp/align-final.js <program 8k pcm>
  <call 8k pcm> 0 20 <raw times...>` (ignore windows where that person is
  silent, r < 0.6); where it differs from the merged file by more than about
  0.05 s, give the short its own `activityJson`, a copy with that feed's
  `offsetSec` changed.

## Transcription strategy

Transcribe the PROGRAM feed, full-length, small.en — exactly like the card
pipeline (same `transcribe.ts`, same rules: never base.en, never windowed for
the main pass, never concurrent with renders). That transcript drives clip
selection and captions.

The isolated speaker feeds are your secret weapon for garbled captions. When
the mix transcript produces nonsense, it is usually two people talking at
once — whisper merged them. Run `transcribe.ts <speakerFeed> <start> <end>`
(10-75s windows are cheap) on ALL speaker feeds for that window; silent feeds
return `[BLANK_AUDIO]`, so this also tells you who was speaking. Real EP56
finds this method produced:

| mix heard | isolated mic revealed |
|---|---|
| "that's a problem for future. I do, but" | "a problem for future **Anu**, but" |
| "That's right. Has already said" | "That's— **Riot** has already said" |
| "I pulled my name, name me a card" | blevins: "Hold on, hold on: name me a card" (pastry simultaneously: "Yuumi's good!") |
| "if they do a falling start" | "a **Falling Star**" (real OGN card — verify names against tcgcsv) |
| "I'm sure it lose forehead, forehead" | pastry crosstalk: "Just lose forehead, I guess, or win quickly" |

Rule of thumb: never invent a fix for a garbled phrase. Either verify it
against an isolated mic, or trim the moment out, or leave it exactly as heard.
Captions must match what is audible.

## Cut selection & interior trims

The card-pipeline craft rules apply (cold open on the hottest line, end on the
last strong line, ms-exact boundaries from word tokens, endSec = first
EXCLUDED word's startMs). Podcast additions:

- Target 30-60s. Multi-speaker back-and-forth is the format's charm — prefer
  windows where 2+ people trade lines (the speaker-switch hard cuts read like
  the reference shorts). Single-speaker rants work too if the take is hot.
- Interior trims are allowed and encouraged (`segments[]`): jump-cuts are
  native to podcast clips. Cut dead laugh-gaps (keep ~0.5-0.7s of each laugh,
  not 2s), filler rambles ("That's always what I think when I think of this
  stuff..."), hedging loops, and crosstalk mush. Every segment boundary must
  land on a word start from the token peek — a boundary at a BPE continuation
  token leaves an orphaned half-word in captions AND audio ("REM" from
  "Rem|ind|s" was a real bug: 394.15 was the start of "ind", not " Rem").
- A cut that lands mid-conversation is fine for the START (cold open), but the
  END must resolve: a punchline, a verdict, or a natural sentence end.
- **Set every boundary by ear, not from the long-form transcript.** Whisper's
  long-form word starts drift, and in fast talk they become evenly spaced
  guesses: on the WP67 bonus they ran up to 1.3 s off, and 20 of 36 segment
  boundaries clipped a word or leaked one from the next sentence ("rune,
  there is", "And, you know", "bigger" without "event"). For each boundary,
  `bash scripts/wp/words-at.sh <program> <rawSec>` prints a local word-level
  transcription with real times plus a 20 ms speech map; put the cut in a
  silent run between the right words. After `--cuts-only`,
  `bash scripts/wp/bounds-check.sh "<batch>" <id>...` transcribes the first
  and last 2.5 s of every segment; each must start and end on the intended
  words.
- **A moved cut can drop words from the captions.** The builder keeps a
  caption token only if its (Whisper) start is inside the segment, so a cut
  set after a mistimed token loses that word on screen while it is still
  heard. Fix the token times in a batch copy of the captions JSON and point
  `captionsJson` at it (WP67 bonus: `work/captions-fixed.json`, 17 moves),
  including stray "." and "," tokens that would otherwise open a segment.
- Segment count: 1-4 per short. More than that reads choppy.
- A join on the SAME camera with nothing over it is a visible jump cut. A big
  removal reads as a deliberate jump (Sam kept WP67 02 and 07 with two and
  three). A removal under 1.5 s does not: the two frames are almost the same,
  the head just twitches, and it reads as a dropped frame (WP67 05, struck: a
  0.40 s trim at 39.74 s). Widen it, put it under an insert, or put a speaker
  change on it. After `--cuts-only`, run
  `node scripts/wp/cut-audit.js <batch> <id>...`: it lists every join and
  flags GLITCH (micro-trim on one camera) and FLASH (two picture changes
  0.02 to 0.5 s apart, e.g. a takeover ending 0.1 s before a speaker cut).

## Config schema

`props/<id>.json` — `PodcastCutConfig` in build-podcast-short.ts:

| field | notes |
|---|---|
| id | kebab-case, e.g. `wp56-03-doom-blade` |
| programVideo / captionsJson / activityJson | batch-level inputs, same for every short |
| startSec / endSec | single continuous window (PROGRAM timeline), OR |
| segments | `[{startSec, endSec}, ...]` — interior trims, concatenated in order |
| feeds | `{name, video, cropX?, cropY?, zoom?}[]` — list every feed; unused ones are filtered automatically. Crop = source-pixel point that lands at canvas center; zoom 1 = source height fills canvas height |
| cropKeyframes | `{feed, tSec, cropX?, cropY?, zoom?}[]` — per-SHOT override, keyed by PROGRAM time (stable across re-trims); applies to the speaker cut containing tSec |
| wordFixes / phraseFixes / dropWords | identical semantics to the card pipeline |
| inserts | `{type, cards?, text?, bg?, atPhrase?/startSec?, durationMs?}[]` — see below |
| thumb | `{text, headshot?, card?}` — first-frames title card |
| music / sfx | present in the schema but prefer POST-MIXING (see Music & SFX) |
| captionY | caption block center (default 440) |
| minCutMs | min speaker-shot length before merging (default 1100ms) |

Insert types (each anchored by `atPhrase` — normalized token run in the FINAL
fixed captions — or absolute `startSec`):

| type | what it renders | default ms | use when |
|---|---|---|---|
| takeover | full-screen tilted card(s) on the GenericBG2 arrow plate | 5000 | a specific card is named |
| sheet | card slides up as a bottom sheet under the speaker | 6500 | quick single-card reference |
| split | speaker bottom panel (660px) + card collage top | 8000 | multi-card comparisons/combos |
| graphic | full-screen text and/or card on black | 3200 | meme beats ("6:00 AM?!", Doom Blade reveal) |

Never anchor an insert inside the first ~1.5s unless you WANT the ex2-style
card-first cold open (it worked for the Snapcaster short); the default is to
let the cold-open face land first. `atPhrase` matches AFTER fixes — if a
phraseFix rewrites "star crossed" to "Star-Crossed", the anchor must be
"star-crossed".

## build-podcast-short.ts internals

`npx tsx scripts/shorts/build-podcast-short.ts <config.json>
[--skip-render|--cuts-only]`

Order of operations:
1. **Speaker timeline**: per-window argmax over smoothed feed envelopes
   (threshold 0.02, ±120ms smoothing), silence holds the previous speaker,
   runs shorter than minCutMs merge into the previous shot. cropKeyframes
   resolve into the emitted cuts here. Log format:
   `blevins@0.0-2.2s anu@2.2-3.5s*` (the `*` = crop override applied).
2. **Mezzanines**: program-mix audio via one-pass atrim+concat filter →
   `<id>-mix.m4a`; per used feed, frame-accurate video-only parts (input-side
   `-ss (segStart - offset)`, re-encode veryfast crf16) concatenated with the
   concat demuxer `-c copy` (identical encode params make this lossless).
3. **Captions**: per-segment slice shifted onto the output timeline → BPE
   merge → dash-strip THEN bracket-strip → dropWords → wordFixes →
   phraseFixes. The order of the two strips matters: whisper emits speaker
   dashes that merge into annotations ("-[laughs]"), and the bracket test
   can't see through the dash. Annotation-only tokens ("[laughter]",
   "(chuckling)") are dropped from captions entirely.
4. **Inserts/thumb/music staging**: anchors resolved against final captions
   (a missed anchor logs `anchor not found — skipped`: treat every one of
   these as a bug to fix, not a warning to ignore); card/headshot art
   downscaled once into `public/shorts-src/`.
5. **Render**: composition `PodcastShort`, same stability caps as the card
   pipeline (concurrency 6, 1GB offthread cache, 180s timeout, x264 fast) —
   don't remove them, they exist because the defaults OOM'd the compositor.

`--cuts-only` computes the timeline + captions + props with NO ffmpeg work —
use it to iterate on segments/anchors cheaply and to get the cut list for the
face-centering pass. `--skip-render` does everything but render.

## PodcastShort composition

`src/remotion/shorts/PodcastShort.tsx`, registered as `PodcastShort`,
1080x1920@60. Layer order (bottom→top): mix `<Audio>` → SpeakerLayer (one
`<Sequence>` per cut, OffthreadVideo muted, `startFrom` = cut start; the
mezzanine is pre-concatenated so a cut spanning a trim joint plays the
jump-cut correctly) → InsertLayer → CaptionBlock (zIndex 50) → logo
(zIndex 55) → ThumbLayer (zIndex 60, frames 0-2).

Hard-won stacking rules:
- Any layer that uses internal z-indexes (the fanned cards) needs
  `isolation: "isolate"` on its AbsoluteFill, or its z-indexes join the ROOT
  stacking context and beat later siblings — the first render had cards
  covering the captions.
- The insert layer must NOT be wrapped in a `<Sequence>`: split inserts nest
  the absolute-timeline SpeakerLayer, and a Sequence wrapper would shift those
  nested sequences. The insert receives its local frame as a plain prop.
- Captions re-paginate PER SPEAKER CUT (tokens grouped by cut before
  `createTikTokStyleCaptions`), so a new voice always starts a fresh page.

Crop math: `displayH = max(panelH, srcH * panelH * zoom / srcH)`, cover-fit,
then translate so (cropX, cropY) sits at panel center, clamped to no-gaps.
Consequence worth internalizing: at low zoom there is almost no vertical
freedom (zoom 1.05 on a 1920 canvas leaves ±96px of shift), so a face that
sits LOW in the source frame cannot be recentered without RAISING zoom.
EP56's anu sat low and close → zoom 1.22, cropY ~630 was the fix.

## Face-centering pass

People drift over 45 minutes; one crop per feed is not enough. After the trim
configs are final:

1. Run `--cuts-only` on every config; collect each cut's midpoint, mapped back
   to PROGRAM time via the segments.
2. Extract a 640px-wide frame per cut midpoint from the RAW feed
   (`-ss (progMid - offset)`), plus full-res frames for headshot candidates.
3. READ every frame. Estimate the face center in the 640 frame, multiply by 3
   for source pixels. This is the actual face detector — do not skip the
   looking step or guess from one frame per feed.
4. Feeds whose cuts all agree within ~±40px: tune the config-level feed
   default. Cuts that disagree (someone leaned, held a card up): add a
   `cropKeyframes` entry keyed by that cut's program time.
5. Special shots deserve special crops — EP56's blevins physically held the
   Raging Firebrand card to camera; that cut got its own keyframe centered on
   the card (cropX 990, zoom 1.1). Watch for moments like this; they're gifts.

Aim: face center lands at 35-45% of canvas height, full head in frame with
headroom, in EVERY full-screen shot. Verify with rendered stills, not hope.

## Thumbnail title cards

`thumb: {text, headshot?, card?}` renders a 3-frame flash title card at t=0 —
long enough to become the feed/grid thumbnail, short enough to read as an
intentional flash cut before the cold open.

Layout (in ThumbLayer): dark grain ground (GenericBG3), WP logo top-center,
gold-ringed circle headshot left, tilted card right, big gold Akzidenz text at
y≈1240. Follows the TES thumbnail laws:
- **Faces are the unfair advantage** — use a real expressive frame. Extract
  candidates from the actual episode at emotional peaks (mid-laugh, hands on
  head, hands spread on a dramatic line) and READ them before choosing; a
  blink or a mid-word face kills the thumb. EP56 winners: anu's hands-out
  "balance the entire world on my shoulders" frame for "6 AM. Saturday.",
  pastry's smirk during "I am an Aspirant's Climb abuser".
- **Thumb text escalates, never repeats the title.** Title "I Am an
  Aspirant's Climb ABUSER" → thumb "They Banned My Baby". Title carries the
  claim; thumb carries the emotion or the money number ("100 Might. One
  Board.").
- One idea per thumb: face+text, card+text, or face+card+text. Not more.
- Headshots are square crops (~640-900px) saved to the batch `thumbs/`
  folder; the build stages and circle-crops them.
- Vary the face across the batch — 4 identical anu thumbs in a row reads
  lazy. A card-only thumb (Spiderling) is a fine change-up.

## Music & SFX (Epidemic Sound)

Music is POST-MIXED, not rendered: `mix-podcast-audio.ts` copies the video
stream and remixes audio only, so music decisions never cost a re-render.

```
npx tsx scripts/shorts/mix-podcast-audio.ts <props.json> <export.mp4> \
  <music.mp3> <whoosh.mp3> [alarm.mp3]
```

Speech at full level; music bed at 0.12 with a 1.2s fade-out; one whoosh
(0.45) per insert entrance read from the props; optional alarm under a
graphic insert whose text matches /am/i. The script passes `-dn
-map_metadata -1 -map_chapters -1` — keep that: Epidemic mp3s carry QT
chapter tracks that otherwise mux in as a data stream and corrupt the
container duration (a 44s short reported 2:29 — players and YouTube read
that number).

Getting files from Epidemic (user must be signed in — open
epidemicsound.com in the browser pane and ASK them to log in; never enter
credentials):
- The site's Download button fails in the in-app browser (blob: saves are
  blocked — you'll see `blob:... [FAILED]` in the network log). Still CLICK it
  once per track: that's what writes the license record to the account's
  download history.
- Then fetch the clean 128k preview from the CDN: the track JSON at
  `/json/track/kosmos-id/<id>/` (or the search endpoints
  `/json/search/tracks?term=...`, `/json/search/sfx/?term=...`) contains an
  `https://audiocdn.epidemicsound.com/lqmp3/....mp3` URL — plain GET, no
  auth. At bed volume under speech the quality difference from the HQ file is
  inaudible; tell the user they can drop HQ files into `music/`/`sfx/` and
  re-mix any time.
- Prefer tracks from the channel's own download history ("More of what you
  like" on the logged-in home page) — that's the brand's existing sound.
  EP56 kit: Pushin' (Matt Large) as the default bed, Wild Slide (Jules Gaia)
  for high-energy shorts, The King of Thieves (C.M. Ditlevsen) for a themed
  one-off, whoosh-light + alarm-beep-digital SFX.
- Downloading files needs the user's explicit OK — list the exact tracks
  first.

## Verification checklist

Per short, after every render or re-mix (frame checks catch layout/caption
errors; only a full watch catches pacing — say so in the report):

- [ ] ffprobe: container duration == sum of segment durations (±0.1s), exactly
      one video + one audio stream, NO data stream.
- [ ] Motion: `node scripts/wp/verify-shorts.js <batch> <id>...` prints
      off-rhythm repeats per second in the speaker shots and flags CHOPPY above
      9 (WP67: struck 12.9 to 19.7, kept 4.7 to 7.3, conformed 5.6 to 7.2). A
      CHOPPY short means a feed wasn't conformed: fix the feed's `fps`, re-render.
- [ ] Frame at t≈0.016 (frame 1): thumb card correct — no caption band or
      corner logo bleeding through, headshot not blinking, text right.
- [ ] Frame at cold open (t≈0.3): correct speaker, face centered, caption
      matches the first spoken words.
- [ ] One frame per insert: card/graphic on-beat with the anchor phrase,
      captions stacked ABOVE the insert.
- [ ] One frame per speaker who appears: face centered at every cut you
      changed.
- [ ] Last second: ends on the intended word, no orphaned caption fragment.
- [ ] Audio spot-check after mixing: extract 3s at an insert and listen-check
      is impossible — instead confirm the mix log line ("music + N whooshes")
      matches the insert count.

## Failure modes table

| symptom | cause | fix |
|---|---|---|
| offset lands at fine-search edge / absurd value | unnormalized correlation | normalized r (already in script); re-sweep wide, trust the ±0.5s prior |
| caption shows half a word at the end ("REM") | endSec set at a BPE continuation start | endSec = the FIRST excluded whole word's startMs from the token peek |
| `[LAUGHS]` / `-THIS` in captions | dash merged into annotation before bracket-strip | strip order dash→bracket is already in the script; don't reorder |
| cards cover captions | insert z-indexes joined root stacking context | `isolation: "isolate"` on the insert AbsoluteFill (already in place) |
| thumb card shows captions/logo on frame 1 | thumb zIndex below caption(50)/logo(55) | ThumbLayer zIndex 60 (already in place) |
| face low in frame, crop won't move it | zoom too low → vertical shift clamped | raise zoom (1.2+) so the crop has room, then set cropY |
| short reports wildly wrong duration after mixing | Epidemic mp3 chapter/data track muxed in | `-dn -map_metadata -1 -map_chapters -1` (in mix script); remux `-c copy` to repair existing files |
| Epidemic download button does nothing | blob: saves blocked in browser pane | click once for the license record, then fetch the lqmp3 CDN URL |
| speaker cut flickers between two people | interjections shorter than minCutMs | that's the merge working; raise minCutMs if still jittery |
| a speaker's video missing for part of a clip | truncated feed (joined late/left early) | check feed durations up front; keep clips inside the covered range |
| `anchor not found — skipped` | atPhrase doesn't match post-fix tokens | peek the final captions; remember fixes run BEFORE anchoring |
| garbled caption text | overlapping speakers in the mix | mini-transcribe the isolated feeds for that window; fix from evidence |
| short looks choppy / stuttery although every timestamp is steady | a camera repeats frames irregularly inside a 60 fps file (30 fps camera, or ~40 real fps) and the 60 fps render shows each irregular repeat | `feed-preflight.js`; conform the feed (`fps: 30`, the default); `verify-shorts.js` motion under 9/s |
| one camera's head "twitches" mid-sentence | a same-camera trim removing under 1.5 s (micro jump) | `cut-audit.js` GLITCH; widen the trim, cover it, or cut away there |
