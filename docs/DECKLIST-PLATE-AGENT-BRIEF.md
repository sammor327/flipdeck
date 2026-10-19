# Decklist Plate Tool — Implementation Prompt & Creative Brief

Handoff package for an agent building an identical copy of flipdeck's
decklist-plate broadcast tool (this document is being prepared for the
Sideways Studio effort). Part 1 is the prompt to paste to the implementing
agent. Part 2 is the creative brief it references. The working reference
implementation lives in `C:\Users\sammo\source\repos\sammor327\flipdeck` —
exact file paths are given throughout; when in doubt, read the reference
code, it is the ground truth.

---

## Part 1 — The prompt (paste this to the implementing agent)

> Build a **Riftbound decklist plate tool**: a locally-run web tool that turns
> a pasted decklist into a 1920×1080 broadcast graphic, per the attached
> creative brief. A complete working implementation exists in
> `C:\Users\sammo\source\repos\sammor327\flipdeck` — treat it as the
> reference; the brief tells you what each piece does and where it lives.
> Deliver all four surfaces:
>
> 1. **Editor + control panel** page: paste a decklist, live preview, save
>    decks as named chips, push any deck "live".
> 2. **Stream render URL** at a stable path: with no params it polls the
>    saved-deck store and shows whatever is live (2s cadence) with a ~3s
>    animated build-in on every swap; with `?list=<encoded text>` it renders
>    that deck statically. Pixel-perfect at 1920×1080, scales to fit other
>    viewports, page background forced transparent when the transparent flag
>    is set (for vMix/OBS browser-source keying).
> 3. **Server-side PNG render** of the identical layout (Remotion
>    `renderStill`), with true-alpha transparent variant.
> 4. **Bulk CLI renderer** from the transposed "Deck List Database" CSV
>    (decks as columns).
>
> Non-negotiables: the live preview, the stream page, and the PNG must be the
> SAME React component (a Remotion composition) — no parallel CSS rebuild.
> Card names resolve against the merged Rift Registry + tcgcsv catalog with
> punctuation-insensitive matching; unknown names block Generate in the
> editor (with fuzzy did-you-mean fixes) but never block the live page or
> batch renderer (they render named placeholder panels). Legality problems
> only ever warn. Card art is vendored to local disk once per card; renders
> never depend on a live CDN. Read the brief's **Gotchas** section before
> writing any Remotion code — every item in it was hit for real.
>
> Definition of done: parser + layout math unit-tested; a pasted reference
> deck round-trips (paste → resolve → preview → PNG → live push with
> animation) verified in a browser; batch run against a real CSV completes
> with a per-deck warning report; the stream URL survives a dev-server
> restart without blanking (keeps last plate, resumes polling).

---

## Part 2 — Creative brief

### 2.1 What it is

A broadcast operator's deck-graphic system for Riftbound co-streams. The
operator pastes decklists before the show, saves them as chips, and during
the broadcast clicks one button to swap which deck the production's browser
source displays. The same engine exports PNG stills (with or without
background) and bulk-renders an entire event's deck database from CSV.

### 2.2 The plate — visual specification (1920×1080)

The plate is a **card grid**, not a text list: the cards are the content.
No wordmark, no title, no credits, no domain chips — chrome comes from the
production around it. Reference render: `out/decklist/batch/viktor.png`;
reference component: `src/remotion/decks/Plate.tsx`.

Geometry (all px on the 1920×1080 canvas; card aspect ratio = 744/1039,
the native portrait-scan ratio):

| Element | Spec |
|---|---|
| Outer margin | 32; content top 40 |
| Background | single full-bleed 1920×1080 image (`public/decklist-bg.jpg`); drawn ONLY when background mode is on — transparent mode paints nothing anywhere |
| Legend card | x 32, y 40, w 600 (h ≈ 838), radius 28, floating (drop shadow `0 14px 34px rgba(0,0,0,0.55)`, no border/frame/caption) |
| Main grid | x 655, w 1233, top 40; columns = `max(6, ceil(distinctNames/3))`, gap 14; card width = (1233 − (cols−1)·14)/cols; radius 12; flex-wrap, 3 rows |
| Quantity overlay | white, weight 800, size = 0.4 × cardWidth, positioned left 9% / top 10% inside the card; layered black text-shadow (`0 4px 16px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85), 0 2px 4px rgba(0,0,0,0.9)`) |
| Bottom strip | y 892, h 156, full width minus margins; flex row, gap 8 |
| Section labels | 36×156 vertical green strips reading bottom-to-top: BATTLEFIELDS · CHAMPION · SIDEBOARD. **Use image slices, not CSS type** — the justified vertical setting never matched in CSS, so the strips are pixel slices of the original plate template, stored at `public/brand/labels/{battlefields,champion,sideboard}.png` |
| Battlefield pills | 3 always (unlisted → empty outline pill); 330×44, fully-rounded, 2px green border (#1bef19), bg `rgba(10,10,10,0.72)`; art sliver 56×32 rounded at left + name in 19px/800 caps, ellipsized |
| Champion | single floating card, w 104, radius 8; dashed outline placeholder when unlisted |
| Sideboard rack | `max(10, distinctSideboardNames)` slots, w 92 (h ≈ 128), gap 8, radius 8; filled slots are card scans with a 30px qty overlay; empty slots `rgba(255,255,255,0.06)`; the entire section (label + rack) is omitted when "hide sideboard" is set |
| Rune counts | bottom-right of strip, right-aligned; per rune pool entry: official domain glyph 66×66 (`public/brand/runes/<domain>.png`, drop-shadow) + count in 78px/800 white |
| Missing art | card renders as a dark panel (radius kept) with the card name centered in muted text — a gap never ships as a hole |

Typography: Akzidenz-Grotesk Next (400/500/800 TTFs under
`public/brand/fonts/`, registered via `@remotion/fonts` `loadFont`), fallback
Segoe UI stack. Colors: ink #ffffff, muted #898781, green #1bef19.

### 2.3 Motion — the build-in (live swaps only)

90 frames @ 30fps (~3s), springs with `damping: 200` (no bounce), each
element's helper returning the SETTLED state when `animate` is unset so
stills are unaffected:

1. **Legend** slides in from the left: translateX −48→0 + fade, delay 0.
2. **Grid cards** cascade: delay `12 + index·2`; fade + translateY 18→0 +
   scale 0.94→1.
3. **Bottom strip** rises as one unit: delay `12 + 2·mainCount + 4`;
   translateY 26→0 + fade.
4. **Rune counts** pop last: delay `stripDelay + 10 + index·4`, card-pop
   style.

Playback is a **time-based seek clock** (`setInterval` computing frame from
elapsed ms, seeking a paused Remotion Player) — NOT `autoPlay`/`play()`.
See Gotchas. The live page remounts the Player (React `key` = push
timestamp) to replay the intro on every push, including re-pushing the same
deck.

### 2.4 Decklist text format (parser contract)

Canonical form (sections in any order, headers case-insensitive):

```
Legend: Diana, Scorn of the Moon
Champion: Diana, Lunari
Battlefields:
Rockfall Path
Runes:
7 Chaos
5 Mind
Main:
3 Stupefy
Sideboard:
2 Abandon
```

Must also accept: `MainDeck:`/`Deck:`/`Mainboard:`/`Side:` aliases; header
and value on one line (`Legend: X`); `3 X`, `3x X`, `x3 X`, `X x3`, bullets,
bare names (qty 1); `6 Mind Rune` (strip the redundant Rune suffix);
duplicate entries merged with a warning; comment lines skipped (`NOTE:`,
`Deck name:`, `[bracketed]`); `Card - Starter` resolved by stripping the
printing qualifier at lookup. Serialization must round-trip
(`parse(serialize(d)) === d`) because the editor's structured view writes
edits back through the canonical text. Legality (warn-only, never blocking):
main + champion = 40; ≤3 copies per name (champion counts toward its own
name); rune pool = 12 from the six domains (Body, Calm, Chaos, Fury, Mind,
Order); 3 battlefields when listed.

Reference: `src/lib/decks/parse.ts` (+ tests).

### 2.5 Card data

One catalog merged from two sources (reference `src/lib/decks/catalog.ts`):
**Rift Registry** `cards.json` (clean names/domains/energy, art at
`art.riftregistry.com/full/<id>.webp`, but no Vendetta set) and **tcgcsv**
(TCGplayer mirror, category 89 — full printed catalog + product images).
Match on a punctuation-stripped lowercase key ("Diana - Scorn" ≡
"Diana, Scorn"); strip "(Variant)" printing suffixes; prefer base printings
for art. Fuzzy suggestions for misses: Levenshtein over the same key,
substring hits ranked first, top 3 (`src/lib/decks/suggest.ts`). Art is
vendored once per card into `public/deck-cards/<CARD-ID>.<ext>` with the
extension derived from the actual source bytes (Registry serves WebP,
TCGplayer JPEG) — `src/lib/decks/vendor.ts`.

### 2.6 Application surfaces

All in one Next.js app-router project, no auth, local only.

- **Editor/control panel** (`src/app/tools/decklist/DecklistTool.tsx`):
  textarea is the single source of truth; parsed structured view with qty
  steppers and clickable suggestion chips that rewrite the text; amber
  warning list; "transparent background" + "hide sideboard" checkboxes;
  live preview via `@remotion/player` mounting the SAME composition
  (static, 1 frame — never animate the editor preview); buttons: GENERATE
  PNG · ▶ PUSH LIVE · save-name input + SAVE · COPY STREAM URL. Control
  panel bar: stable-URL copy button, live indicator, saved-deck chips
  (click = load, ▶ = push live, × = delete; live chip highlighted).
- **Resolve API** (`src/app/api/decklist/resolve/route.ts`): POST names →
  per-name resolved card (canonical name, energy, type, domains, vendored
  art filename) or null + suggestions. Catalog memoized on `globalThis`
  (survives dev HMR); vendors art for every hit, ~6 concurrent fetches.
- **Render API** (`src/app/api/decklist/render/route.ts`): POST plate props
  (zod-validated) → PNG bytes + copy in `out/decklist/`. Remotion bundle
  cached on `globalThis`, invalidated by newest mtime across `src/` +
  `public/`; renders serialized through a promise chain; filename from the
  legend's given name (+ `-transparent`/`-mainboard` suffixes).
- **Saved-deck store** (`src/app/api/decklist/decks/route.ts`): whole-file
  JSON at repo root (`decklist-saves.json`, gitignored) — `{ decks: [{name,
  list, transparent, showSideboard, savedAt}], live: {…, updatedAt} }`.
  POST actions: save (upsert by name), delete, live (stamps `updatedAt`).
- **Stream page** (`src/app/tools/decklist/render/`): fixed 1920×1080 inner
  canvas, `transform: scale(min(vw/1920, vh/1080))` centered; injects
  `html, body { background: transparent !important; overflow: hidden }`;
  live mode polls the store every 2s and swaps on `updatedAt` change,
  keeping its name-resolution cache across swaps (seen decks flip
  instantly); network errors leave the last plate standing.
- **Batch CLI** (`scripts/decklist/batch.ts`, npm script `decklist:batch`):
  reads the transposed CSV (label rows "Deck Name"/"Event Name"/"Player
  Name", body below "Deck Info", one deck per column — RFC-4180 parser +
  extractor in `src/lib/decks/csv.ts`, tested); resolves the whole sheet's
  unique names once; flags `--list --only=a,b --transparent --no-sideboard
  --strict --resume`; outputs `out/decklist/batch/<name>.png` with Unicode
  slugs kept and `-2` suffixes for duplicate names; prints per-deck
  unresolved names (with closest match) and legality warnings.

Shared prop builder: one `plateFromParsed(deck, resolveFn, opts)` used by
the editor, the stream page, and the batch script so they can never drift
(`src/lib/decks/plate.ts`, with the grid/slot math unit-tested).

### 2.7 Gotchas — read before coding (each cost real debugging time)

1. **`renderStill` draws the props resolved at `selectComposition` time.**
   Call `selectComposition` per render with that render's `inputProps` — a
   single shared selection produced 102 identical/empty plates.
2. **Remotion Player playback is rAF-driven; occluded surfaces starve rAF
   to zero** (frame pinned at 0, `visibilityState: "hidden"`). Drive the
   intro with a `setInterval` seek clock computed from elapsed time. Do not
   "simplify" back to `autoPlay`.
3. **Never import anything that touches `fs` into a component file** — it
   lands in the browser/webpack bundle and kills the render. Pure types and
   math live in browser-safe modules; catalog/vendor code is server-only.
4. **Battlefield scans are stored portrait, turned 90°** (title reading
   bottom-to-top). Rotate back (`rotate(90deg)` with swapped box dims) and
   zoom (`scale(2.4)`) for the pill sliver.
5. **The still bundle bakes in `public/`** — art vendored after bundling is
   invisible to renders. Invalidate the bundle cache on newest mtime across
   `src/` + `public/`.
6. **Next.js will not serve `public/` paths containing `[...]`** (reads as
   route syntax, 404 in every encoding). Asset packs with names like
   `[Domain] Chaos.png` must be copied to bracket-free names.
7. **Springs asymptote** — gate animation styles on the `animate` prop
   returning `{}` when unset, not on `progress === 1`.
8. **Vertical label type**: don't fight CSS `writing-mode` justification;
   slice the template.
9. `staticFile()` works in both the Player (serves from the app's
   `public/`) and the still renderer (bundled copy) — use it everywhere and
   both paths stay identical.

### 2.8 Asset inputs (collect before styling)

Swappable without code changes: background `public/decklist-bg.jpg`
(1920×1080), the three label strips, six domain glyphs
(source pack: `public/runes-icons/Domains/`), brand fonts. For a
Sideways-Studio-branded variant, replace exactly these five asset groups
and the green accent (#1bef19) — the layout, motion, and pipeline carry
over unchanged.

### 2.9 Acceptance checklist

- [ ] Diana reference list (in `DecklistTool.tsx` `EXAMPLE`) resolves 25/25
      and matches the reference render side by side.
- [ ] Typo'd name blocks Generate with a working did-you-mean chip that
      rewrites the textarea canonically.
- [ ] PNG with background and true-alpha transparent PNG (verify `rgba`
      pix_fmt + composite over magenta).
- [ ] Hide-sideboard removes label + rack; runes stay right-aligned.
- [ ] Stable URL swaps within ~2s of ▶ push, plays the build-in, replays on
      re-push, holds last plate through a server restart.
- [ ] `?list=` URL renders standalone; scale exactly 1.0 at 1920×1080.
- [ ] Batch run over the real CSV: every deck renders, misses reported with
      closest-match suggestions, `--strict` and `--resume` behave.
- [ ] Parser, plate math, and CSV reader test suites green.
