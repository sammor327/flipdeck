# TES Decklist Plates — Tool, Stream URL & Bulk Renderer

Handoff doc for the Riftbound decklist-plate system in the **flipdeck** repo
(`C:\Users\sammo\source\repos\sammor327\flipdeck`). Everything below runs
locally; nothing is deployed. Written so a new chat (or a new operator) can
drive a vMix/OBS broadcast or batch-render plates with zero prior context.

## What it produces

A **1920×1080 "deck plate"** in the Turn'em Sideways video style: big floating
legend card scan on the left, the main deck as a 6-column grid of card scans
with big white quantity overlays, a bottom strip with BATTLEFIELDS art pills /
CHAMPION card / SIDEBOARD slot rack behind vertical green labels, and rune
icon counts bottom-right. No wordmark, title, or credits — it's a broadcast
insert. Three delivery forms:

1. **Live browser source** for vMix/OBS — a stable URL driven from a control
   panel, with a ~3-second animated build-in on every deck swap.
2. **PNG stills** — from the web tool's Generate button, or in bulk from the
   co-stream control panel CSV. Optional true-alpha (transparent) variants.
3. **Self-contained per-deck URLs** — the whole decklist encoded in the query
   string, for fixed scenes.

## Prerequisites

- Node ≥ 18.18 (Node 24 installed on this machine), `npm install` done once.
- No database needed for any of this (the plate tool lives outside the app's
  auth shell).
- Internet on first use of a deck: the card catalog loads from
  riftregistry.com + tcgcsv.com (~10–30 s once per server process), and card
  scans are downloaded once each into `public/deck-cards/` (then everything is
  offline). A local checkout of the sister repo at `..\riftregistry` speeds
  catalog load but is optional.

## Start the tool

```bash
npm run dev
```

Then open **http://localhost:3000/tools/decklist**. First render of a session
also builds the Remotion bundle (~1 min); after that renders take seconds.

## vMix / OBS setup (the control-panel workflow)

1. Add a **Web Browser input** (vMix) / **Browser Source** (OBS) at
   **1920×1080** pointed at:

   ```
   http://localhost:3000/tools/decklist/render
   ```

   That URL never changes. With no parameters it is **live mode**: it polls
   the panel's store every 2 s and shows whatever deck was last pushed.

2. In the tool page, paste a decklist (format below), optionally set the
   "transparent background" / "hide sideboard" checkboxes, name it, hit
   **SAVE**. Saved decks appear as chips in the CONTROL PANEL bar.

3. During the show: click **▶** on a chip (or **▶ PUSH LIVE** for whatever is
   in the editor). The browser source swaps within ~2 s and plays the build-in
   (legend slides in, cards cascade, strip rises, runes pop — ~3 s total).
   Re-pushing the same deck replays the animation. Live mode takes its
   transparent/sideboard settings from the pushed deck, not from URL params.

- Saved decks + the live selection persist in **`decklist-saves.json`** at the
  repo root (gitignored) and survive dev-server restarts.
- Pre-save every deck before showtime: saving resolves names and downloads
  card art, so live pushes are instant. A never-seen deck pushed cold shows
  placeholder panels for a few seconds while art fetches.
- If the dev server restarts mid-show, the render page keeps the last plate on
  screen and resumes polling on its own.

### Fixed per-deck URLs (no panel)

```
http://localhost:3000/tools/decklist/render?list=<url-encoded decklist>&transparent=1&sideboard=0
```

`transparent` and `sideboard` optional. The tool page's **COPY STREAM URL**
button builds this from the current editor state. The page scales to fit any
viewport and is pixel-perfect at exactly 1920×1080. With `transparent=1` the
page paints nothing behind the plate (html/body forced transparent), so vMix's
browser-input alpha keys it as an overlay.

## Decklist paste format

Tolerant parser; the canonical shape is:

```
Legend: Diana, Scorn of the Moon
Champion: Diana, Lunari

Battlefields:
Rockfall Path
Veiled Temple
Abandoned Hall

Runes:
7 Chaos
5 Mind

Main:
3 Stupefy
2 Gust
1 Eclipse

Sideboard:
2 Abandon
```

Accepted variations: any casing; `MainDeck:` / `Deck:` / `Side:` headers;
`3x Card`, `Card x3`, bullets, bare names (qty 1); `6 Mind Rune` (suffix
stripped); `Card Name - Starter` printings; `NOTE:` / `Deck name:` /
`[bracketed]` lines are skipped as comments. Card names are validated against
the merged Rift Registry + tcgcsv catalog; in the web tool an unknown name
**blocks Generate** and shows clickable did-you-mean fixes; the live page and
batch renderer never block — misses render as named placeholder panels.
Legality issues (main ≠ 40 counting the champion, >3 copies, runes ≠ 12,
battlefields ≠ 3) **warn but never block**.

## PNG stills

- **One deck**: tool page → **GENERATE PNG**. Downloads, and a copy lands in
  `out/decklist/`. Respects both checkboxes (`-transparent` / `-mainboard`
  filename suffixes).
- **Bulk from the co-stream CSV** (transposed sheet, decks as columns —
  "Deck List Database" export):

  ```bash
  npm run decklist:batch -- --csv="C:\path\to\Deck List Database.csv"
  ```

  Flags: `--list` (inventory only) · `--only=Name1,Name2` ·
  `--transparent` · `--no-sideboard` · `--strict` (skip decks with unresolved
  names instead of rendering placeholders) · `--resume` (skip existing
  outputs after an interruption — outputs go stale if the composition
  changed, so don't use it after code edits). Output:
  `out/decklist/batch/<deck-name>.png` (Unicode names kept, duplicates get
  `-2`). The run report lists every unresolved name with the closest catalog
  match — fix the sheet cell and re-run with `--only=`.

## Key files

| Piece | Path |
|---|---|
| Tool page (editor + control panel) | `src/app/tools/decklist/DecklistTool.tsx` |
| Stream page (fixed + live modes) | `src/app/tools/decklist/render/` |
| The composition | `src/remotion/decks/Plate.tsx` (`DecklistPlate`, registered in `src/remotion/Root.tsx`) |
| Parser / legality / serializer | `src/lib/decks/parse.ts` |
| Plate props, grid math, shared builder | `src/lib/decks/plate.ts` (`plateFromParsed`) |
| CSV reader (transposed sheet) | `src/lib/decks/csv.ts` |
| Art vendoring (shared) | `src/lib/decks/vendor.ts` → `public/deck-cards/` |
| API: resolve names + vendor art | `src/app/api/decklist/resolve/route.ts` |
| API: server-side still render | `src/app/api/decklist/render/route.ts` |
| API: saved decks + live push | `src/app/api/decklist/decks/route.ts` → `decklist-saves.json` |
| Bulk renderer | `scripts/decklist/batch.ts` (`npm run decklist:batch`) |

**Swappable assets** (a render/live push picks changes up automatically):

- Background: `public/decklist-bg.jpg` (native 1920×1080, drawn full-bleed;
  transparent mode never draws it).
- Vertical labels: `public/brand/labels/{battlefields,champion,sideboard}.png`
  — pixel slices of the original plate template.
- Rune icons: `public/brand/runes/<domain>.png` — copies of the official pack
  at `public/runes-icons/Domains/`. Copies exist because Next.js will not
  serve public paths containing `[...]`; re-copy to bracket-free names after
  updating the pack.

## Gotchas (each of these was hit for real)

- **Remotion stills**: `renderStill` draws the props resolved at
  `selectComposition` time — call `selectComposition` per render with that
  render's `inputProps`, or every still comes out identical/empty.
- **Animation vs. rAF**: Remotion Player playback is rAF-driven, and occluded
  browser surfaces can starve rAF to zero (frame pinned at 0). The live page
  therefore drives frames with a `setInterval` seek clock computed from
  elapsed time (`AnimatedPlate.tsx`) — works in vMix/OBS, needs no autoplay
  gesture. Don't "simplify" it back to `autoPlay`.
- **Stills stay static**: the build-in only runs when `animate: true` is
  passed (live page only). PNG paths render the settled state at frame 0.
- **Stale render bundle**: the render API caches the Remotion webpack bundle
  and invalidates on the newest mtime under `src/` + `public/` — that's why
  the first Generate after new art or a code edit takes ~1 min and later ones
  are fast. The batch script bundles fresh per run.
- **Battlefield scans are stored portrait, turned 90°** — anything drawing
  them must rotate back (see `BattlefieldPill` in `Plate.tsx`, or
  `BattlefieldArt` in `decks/ui.tsx`).
- **Catalog must merge two sources**: Rift Registry stops before Vendetta;
  tcgcsv has everything + prices. Names differ ("Diana - Scorn" vs
  "Diana, Scorn") — matching is punctuation-insensitive.
- Known sheet typos still unfixed in the CSV as of 2026-08-05: `Thermobeam`,
  `Ravenbloom Convservatory`, bare `Fizz`, `Herald of the Arcane` (missing
  "Viktor, "), `Yi, Honed`, `Pyke, Pyke - Bloodharbor Ripper`.
