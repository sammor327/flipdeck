# Gotchas

Each of these cost at least one render cycle on 2026-10-12.

## 1. Crowns stacked on consecutive rows

**Symptom:** a career with many Top 8s (Prismaticism, Collin Kaiser) renders
crowned portraits overlapping their neighbours.
**Cause:** rows pitch tighter on long careers while the crown stayed 80px.
**Fix (in place):** the crown size is one value per card,
`clamp(base * 0.85 - 6, 44, 80)`, and a crowned row's spacing weight is never
below a normal row's. If it recurs, the base pitch cap or `ROW_LAST` moved.

## 2. City label runs into its dot

**Symptom:** "LOS ANGELES" or "VANCOUVER" on a Top 8 row touches the green disc.
**Cause:** the city block used to start after a flex cell whose width was in
unsqueezed layout space, so the fit was computed from the wrong x.
**Fix (in place):** the placement's width is measured (`textWidth` × size ×
`CND`), the city starts at `max(803, placement right + 14)` and is fitted to
stop at x 980. If a new font or `CND` changes the metrics, retune `textWidth`.

## 3. Half a career

**Symptom:** a player's card shows fewer events than the site, or lacks a known
finish (Collin Kaiser's 3rd at Las Vegas).
**Cause:** the Registry holds the finish under a second player id.
**Fix:** `find_players.py`, merge the ids in the roster when corroborated. See
`data-rules.md`.

## 4. The silhouette

**Symptom:** a grey figure where the headshot should be.
**Cause:** `players.json` points at `default-tall.png` for that id.
**Fix:** a 700x1080 PNG at `public/players/headshots/<id>.png`; the build never
overwrites one that exists. The photo pipeline's exports live in
`riftregistry/Player Photos/EXPORT <date>/<id>-<name>-<tag>/`, which sometimes
holds a processed TALL file the published `headshots/` folder does not yet.

## 5. Heredocs that will not parse

**Symptom:** `bash: unexpected EOF while looking for matching ''` from a long
`cat > file <<'EOF'` with TypeScript inside.
**Cause:** unclear, but it struck twice on large multi-file heredocs with mixed
quotes and template literals, and never on short ones.
**Fix:** write new files with the Write tool; write patches as a small Python
script in the scratchpad (string `replace` with an `assert a in s` per edit) and
run it with `py -3 -I`. Memory already says "never heredoc regex patches"; this
extends it to anything over a screenful.

## 6. `python` is not on PATH

`py -3` is. PIL is not installed; read PNG headers with `struct` (8 bytes of
signature, then IHDR width/height at offsets 16 and 20) and hash files with
`hashlib` or `sha256sum`.

## 7. Fonts that Photoshop can see and Chrome cannot

The PSD names `AkzidGrtskNext-XBoldCndIta`; no such file exists anywhere on the
machine (Adobe Fonts activation). Use the installed italics squeezed with
`scaleX(CND)`. Measured layout widths are pre-transform; visual widths are
post-transform. Keep that straight when fitting text.

## 8. Generated props and `fs`

`PlayerCard.tsx` imports only `shape.ts` and `players.generated.ts`. Importing
`build.ts` or `registry.ts` (both touch `fs`) into anything under
`src/remotion/` breaks the bundle.

## 9. Output folders are shared space

The render clears only the PNGs it is about to write (`<slug>.png` for the
roster entries in this run), never a directory. A sibling pipeline once wiped a
folder of hand-made PSDs this way.

## 10. The wrong Master Yi

**Symptom:** a dot or crown shows a legend's alternate art (Factor's Hartford
win drawn with "Master Yi, Wuju Master" when he piloted "Wuju Bladesman"). Sam
caught this from the art alone.
**Cause:** portraits were looked up by champion, and Master Yi is the one
champion with two legends in the Registry's portrait index, so the second
overwrote the first.
**Fix (in place):** `portraitFor()` in `registry.ts` matches the full legend
name (`legendKey`, which also unifies the "Name - Title" spelling) and falls
back to the champion only when a row carries no legend. Best Of stays keyed by
champion, as on the site, but its crown takes the portrait of the legend
actually played at the crowned event. When a new set adds a second legend for
any champion, nothing needs to change; when the Registry's index gains a new
file, re-run the build to vendor it.

## 11. The drive fills up

**Symptom:** a render dies with `ENOSPC: no space left on device, copyfile
... remotion-webpack-bundle-...`, possibly after hours of renders that worked.
**Cause:** Remotion's `bundle()` copies the whole `public/` folder into a new
`%TEMP%\remotion-webpack-bundle-*` folder on every call and never deletes it.
`public/` is 11 GB here (2 GB of shorts source video in `shorts-src/`, and on
2026-10-12 8 GB of Riot PSD masters landed in `public/set-backgrounds/`). One
afternoon left 395 copies, 153 GB, and 0 bytes free.
**Fix (in place):** `scripts/players/bundle.ts` bundles the players scripts
through a throwaway public dir holding real copies of `brand`, `players` and
`deck-cards` plus only the legend art file each card uses (about 120 MB, not
11 GB), into a fixed TEMP folder that is removed when the render ends.
Junctions were tried first and fail: the bundler recreates them as directory
symlinks, which Windows refuses without admin (`EPERM: symlink`). The legend video pipeline (`best-of-race-video`) uses the same bundler. The other
pipelines (f40, judge, twos...) still bundle the full folder; if the drive
fills again, delete `%TEMP%\remotion-webpack-bundle-*` and move anything that
is not a render asset out of `public/`. PSD and PSB masters never belong there.

## 12. The house-style test

`src/lib/decks/house-style.test.ts` scans `players.generated.ts` for em dashes.
Event names and team names come from data; if one ever carries an em dash, fix
it at the data layer (a `legends`/`teamName` override) rather than disabling
the test.
