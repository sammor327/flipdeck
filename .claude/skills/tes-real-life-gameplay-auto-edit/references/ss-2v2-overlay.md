# The sidebar: Sideways Studio's igo2v2 scene, drawn by `overlay.py`

The overlay is the SS "In-Game Overlay 2v2" geometry (`sideways-studio/web/scenes/igo2v2/`), repainted in the TES
look and extended with what a physical 2v2 table needs: team points to 11, battlefields, the last card played, an
event line. The game window and the mask files come straight from SS, so the result reads as a Sideways Studio
broadcast. All numbers are 1920x1080 design pixels; everything is a pure function of (source time, game.json).

## Geometry (from `scene.css` / `gamewindow.js`)

- Game window 1508x1080 at x 0 (SS `GAME_WINDOWS.igo2v2`); the 16:9 camera letterboxes to 1508x848 at (0, 116), scale
  0.7854. The 116 px bands above and below are painted as SS ground: top band = title (30 px ExtraBold Italic),
  format line (17 px Med), venue and the TES mark on the right; bottom band = the event line for 8 s after a score,
  swap or named play (26 px, team-colour square), else the footer.
- Sidebar x 1508-1920. Chrome = the igo2v2 PSD masks painted with the look: `m-ground.webp` ink #0c0f12 with ±7
  grain, `m-shards.webp` (34,44,56) at 90%, `m-shards-shade.webp` black 50%, `m-shards-glint.webp` (90,170,215) at
  45%, `m-holder-a/b.webp` plate #0a0a0a, `m-edge-a.webp` green #1bef19 (top team), `m-edge-b.webp` blue #11b6fb.
- Holders 187x173 at (1530,19) (1723,19) for the top team and (1530,887) (1723,887) for the bottom team, filled with
  the player's legend art (`flipdeck/public/players/legends/<slug>.webp`, cover-fit, 40 px bottom shade) or, in
  faces mode, left transparent so the live face crops show through (SS "webcam mode"). Names at y 201 / 831 (24 px
  ExtraBold Italic), the legend line at y 226 / 856 (17 px Med, auto-shrinks to 12 px as augments add legends).
- Team rows y 262-326 and 754-818: team name (22 px), eleven 14 px pips with 6 px gaps starting x 1532 (filled in the
  team colour, outline at 43% when open), the score (46 px ExtraBold) right-aligned at x 1864.
- Middle plates (#0a0a0a at 92%, radius 10, 3 px blue-green gradient trim at the bottom): BATTLEFIELDS 1536-1904 x
  346-512 (title 13 px, three rows 42 px apart: 12 px square in the controlling team's colour or outlined when open,
  name 18 px, right tag N&Y / P&K / OPEN 14 px); LAST PLAYED 1536-1904 x 526-736 (title, the player's name in team
  colour at the right, the card thumb fitted in 168 px at (1550, 552), the card name 17 px ExtraBold wrapped to 150
  px, type · domain 13 px Muted).
- Camera shots carry the SS score bug instead, top centre at y 36: name plate (280+ px, 64 tall, 28 px ExtraBold
  Italic, team-colour bottom border), score plate 78 px (ink, 40 px ExtraBold), 12 px blue-green bar, mirrored; a
  "NAME PLAYS CARD" chip (18 px on a plate) sits under it for 6 s after a play.

## Animations (ages measured from the event time)

- Score: number scale 1 -> 1.22 -> 1 over 0.5 s (SS `--bump`), the new pip pulses +35%, a "+N" floats up 44 px over
  1.3 s and fades, the team's edge mask glows for 0.7 s; a soft pip sounds.
- Battlefield change: the row's square takes the colour and a 2 px team-colour outline pulses for 0.8 s; a `name`
  on the event renames the row (Scuttle Crab swap, a drawn battlefield).
- Legend update: the legend line pulses to the team colour for 1.2 s.
- Fly-in: the glow-baked card springs from off-screen (damping 14, stiffness 100, 0.9 s), holds, then on the
  overhead shrinks into the LAST PLAYED slot over 0.45 s (ease in-out) where the static thumb takes over; on a camera
  it eases back out over 0.35 s. Holds: 3.4 s overhead, 4.2 s camera, `hold` per event overrides.
- Event line: visible 8 s, fading over the last second.

## Fonts and assets

Akzidenz-Grotesk Next from `flipdeck/public/brand/fonts` (ExtraBoldIt for names and teams, ExtraBold for scores, Med
for muted lines), the TES logo from `public/brand/tes-logo.png`, card PNGs from the Sideways Fly-In library
(`H:\Riftbound\sideways-flyin\cards\<printId>.png`, 744x1039 with alpha; `cards.py find()` maps spoken names, the
glow is baked once into `cache/cards`). `overlay.py` draws with Pillow at 20-50 ms a frame; `frame_key()` makes
static stretches free. Mock first with `test_overlay.py`: a redesign gets two or three layout mocks before anything
renders, and never camera name tags (Sam, 2026-10).
