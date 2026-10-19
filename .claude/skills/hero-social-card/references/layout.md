# Layout

The card is Sam's Photoshop mockup (`Downloads/Example.psd`, 2026-10-12; a JPEG
of it is vendored at `public/brand/players/mockup-noveggies.jpg`) ported to a
Remotion still, then adjusted through six rounds of his notes. Coordinates were
read off the PSD's layers, not eyeballed.

## Anatomy, bottom to top

| Layer | Source / position |
|---|---|
| Background plate | `public/brand/players/background.png`, 1080x1350, drops in 1:1 (arrow cluster top-left on dark grain) |
| Headshot | Registry tall cut-out at 1.39×: left −160, top −53, height 1501; bleeds off the bottom-left; drop shadow |
| Right grade | `to right`, transparent to 40%, 0.72 dark at 66%, 0.82 at 100%; so the timeline reads over the cut-out's shoulder |
| Bottom grade | `to bottom`, transparent to 60%, 0.72 dark at 100%; under the handle and totals |
| Foreground plate | `public/brand/players/foreground.png` (green glow, bottom-left) |
| Timeline | rule 5px wide at x 1027, from 28px above the first dot to 28px below the last; one row per event |
| Totals | win rate hero stat at (90, 904); record tag at (410, 1026); 2×2 counts at (683, 905), 350 wide |
| Handle | 180px max, caps, left 52, baseline 1237, fitted to 940px, outlined |
| Team | 44px caps green, right edge at x 1029, baseline 1294 |

Everything is absolutely positioned; there is no flex column to push things
around when a career is long or a name is short.

## The timeline row

```
[crown+portrait]   64TH   HOUSTON             (●)
 right edge 660    x 680  x 803, stops 980    x 1029
                          REGIONAL QUALIFIER
```

- **Placement**: 56px condensed italic caps with a superscript ordinal, colour
  green for Top 8, TES blue (#11b6fb) for any other Day 2 finish, white
  otherwise. Its measured width pushes the city column right when a four-digit
  rank needs the room.
- **City**: 44px caps, fitted so it never passes x 980 (the dot starts at
  about 1005). The tier label under it is 14px light italic in the mockup's
  green (#1aea2d).
- **Dot**: 48px disc holding the portrait of the legend played at that event,
  ringed in green; a plain green disc when the Registry has no legend.
- **Crown**: a ringed portrait with a gold crown, right edge at x 660, drawn on
  rows where the pilot was Best Of their legend. No count badge.
- **Sizing by finish** (Sam, round three): Top 8 ×1.3, Top 64 ×1.15, 65th to
  127th ×1.0, 128th to 499th ×0.9, 500th and worse ×0.7. Row spacing follows
  the sizes, with the base pitch capped at 116px (the PSD's) and compressed for
  long careers. A crowned row never pitches tighter than a normal row, and the
  crown size is one value per card, shrinking from 80px toward 44px as the base
  pitch tightens, so crowns on consecutive rows never touch (Prismaticism, 12
  events with 8 Top 8s, is the stress case).
- **Order**: oldest at the top, latest at the bottom, so the timeline ends
  beside the career totals.

## The totals

- **Match win rate** is the hero stat: up to 104px upright ExtraBold in green,
  straight on the cut-out with a heavy drop shadow, its label on a light bar
  (`#ecece8`, dark text, letterspaced).
- **Record** is a small tag at the hero stat's corner: 34px green with the same
  shadow, label on the same light bar at 13px.
- **Events / Day 2s / Top 8s / Wins** sit in a 2×2 grid to the right, 44px green
  values over 15px white letterspaced labels. All caps everywhere.

## What was removed, and why it stays removed

Each of these was on an earlier draft and Sam asked for it to go. Reintroducing
one reads as not having listened.

| Removed | Round | Note |
|---|---|---|
| TES logo top-right | 2 | the plates carry the brand |
| "PLAYER PROFILE / RIFTBOUND REGIONAL QUALIFIERS" eyebrow | 2 | |
| Rift Registry credit and the "Through RQ X, Sep 2026" line | 2 | "remove the riftregistry information pull" |
| Gradient rule under the name | 2 | |
| Team tag as a pill chip | 2 | replaced by the team name spelled out in green |
| Stat tiles / boxes | 2 and 5 | first the tiles, then the dark panels behind the win rate and record: drop shadows instead, label bars allowed |
| ×N count on Best Of crowns | 3 | "impossible to win two best ofs at the same time" |
| "N / CAS' PERSONAL RANKING" block top-left | 6 | added in round 4 at Sam's request, removed in round 6 |

Things that were added on request and should stay: the right-hand grade (round
3), green values with white labels (round 3), legend portraits inside the dots
(round 3), row sizing by finish (round 3), Top 8 green and Day 2 blue (round 4),
fixed crown size (round 4), the 1000th-place cutoff (round 7).

## Fonts

The PSD is set in Akzidenz-Grotesk Next **XBoldCndIta** (display) and
**LightCndIta** (tier label). Neither exists on Sam's machine as a file; they are
Adobe Fonts activations Photoshop can see and Chrome cannot. The card uses the
installed ExtraBold Italic and Light Italic (vendored into `public/brand/fonts`
from `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, loaded by
`src/remotion/players/fonts.ts` under the same family as the upright cuts) and
squeezes them to 84% width with `transform: scaleX(0.84)` (`CND` in
`PlayerCard.tsx`). Width fitting (`fitSize`, `textWidth`) works in that squeezed
space. If the condensed TTFs ever turn up, drop them in, point the loader at
them and set `CND` to 1.

Upright ExtraBold stays for the numbers (win rate, record, counts), matching the
mockup, which was assembled from an earlier render's numerals.

## Reading a new PSD

If Sam sends another mockup, dump it rather than guessing:

```js
// node psd-dump.mjs Example.psd   (ag-psd is in node_modules)
const { readPsd } = require(".../node_modules/ag-psd");
const psd = readPsd(buf, { skipCompositeImageData: true, skipLayerImageData: true, skipThumbnail: true });
// walk psd.children: l.left/top/right/bottom, l.text?.text, l.text.styleRuns[0].style.font.name,
// fontSize, fillColor, transform (the scale is the real font size multiplier)
```

Text layers report `fontSize` 44 with a `transform` scale; the rendered size is
their product (44 × 4.1 = 180 for the handle). Layer bounds include effects
(strokes, glows), so a headshot layer's box is a few pixels larger than the
placed image.
