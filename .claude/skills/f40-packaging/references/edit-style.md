# How the Radiance F40s were cut, and what the first slice reproduces

Measured on 2026-10-16 from the Premiere project the four Radiance F40s were
edited in (`DeckTechs-ekko.prproj`, saved progressively; Premiere's temp copies
are `%LOCALAPPDATA%\Temp\DeckTechs-ekko_*.prproj`, the Drive copy is in
`2026-10-13_F40-Ekko/Project Files/Copied_DeckTechs_1/`). Mordekaiser, the last
of the four, is the reference; Ekko (the first) leaned on the plate much more.
A `.prproj` is gzip'd XML: `gzip -dc < x.prproj > x.xml`, then walk Sequence ->
TrackGroups -> Tracks -> TrackItems -> SubClip -> Clip -> Source -> Media
(ticks: 254016000000 per second; `<IsMuted>true` on a track item = disabled).

## The Mordekaiser sequence (1920x1080, 60 fps, 26:23 from 29:48 raw)

| Track | What | Notes |
|---|---|---|
| V1 | `Virtual - 1BOX-ALT 06 October 2026 22-44-54.png` | the arrow background still, cut on every edit |
| V2 | `Nested Sequence 61` | the Call cam inside a nest: Motion Position (0.4505, 0.45) of frame, Scale 141, Crop L19 T9 R2 B0, two Roughen Edges (Border 50); on the nest clip Roughen Edges Border 150 + Drop Shadow (opacity 191/255, distance 20, softness 30). Visible window (306,69)-(1731,994), corner radius about 118 px. Disabled where the program is up |
| V3 | Output 1 program | enabled 440 s of 1583 (28%), disabled the rest |
| V4-V8 | card PNGs from `H:\Riftbound\sideways-flyin\cards\` | 116 fly-ins: Scale 62.37 (648 px tall, 60% of frame), centre x 320 (left) / 1600 (right), y 538; ~103 dense Position/Rotation keys (the plugin's spring), Alpha Glow (Glow 9) + Drop Shadow (70%, softness 65) |
| V8 | `LEBLANC-V2_Sub_02` | the 1 s title card after the cold open: thumbnail BG + legend card + FIRST 40 / RADIANCE top layer, with a whip |
| A1 | Call audio | the only live audio |
| A2 | Output 1 audio | all disabled |
| A5 | legend voice line (`Mordekaiser_Original_Move_3.mp3`) | over the title card |
| A6 | `ES_thoitintheback (Instrumental Version) - Keegan Konsor.mp3` from 20.17 s | under the cold open, ~17 s |

Cuts: 125 segments; the first removes 70 s of pre-show, the second a 33 s
restart of the intro, the rest restarts, ums and dead air. Some cam clips carry
3-4 Motion keys + Directional Blur: whip transitions in and out of graphics.

## The rhythm (per second of Output 1 vs what the editor showed)

- The program feed is on screen in bursts of about 10-15 s when a new graphic
  lands (legend and champion cards, battlefields, the MAIN / MAYBE BOARD plate),
  then the edit goes back to the big rounded cam for 15-30 s (once 66 s and
  116 s), with the discussed card flown in beside the cam.
- The strengths/weaknesses text scene (small cam left, bullets right) mostly
  stayed on the big cam: the text was shown for a few seconds per new bullet.
- When the program itself is on a cam shot, the edit uses the big rounded cam.
- Overall: program 26-28%, big cam the rest. "More cuts away from still
  graphics" (Sam, 2026-10-16) is this rhythm; it was looser on Ekko.

## Sam's card rules (2026-10-18), on top of that rhythm

Sam's notes after the Orianna and K'Sante first slices. They override the
rhythm above wherever the two disagree.

1. **The card stays up while Cas explains it.** An explanation runs from the
   card's name to the next different card he names, the next section marker,
   the title card or the show end, and at most `EXPLAIN_MAX` (20 s on the slice
   clock). If he is still on the same card after `LONG_EXPLAIN` (10 s) and the
   program shows that card, cut from the host to the full-screen program for the
   rest of the explanation. A short explanation stays on the host with the card
   flown in, even while a card graphic sits on the program. (A first pass that
   put every explanation over a card graphic on the program ran K'Sante at 71%.)
2. **Full-screen graphics when they show the card**, above all when Sam has it
   highlighted and hovering. On the MAIN / MAYBE BOARD plate a highlight dims
   the rest of the grid: K'Sante's main board reads about 87 brightness clean
   and about 50 with a card up, the maybe board 56 and 30-36. Below
   `HIGHLIGHT_DIM` (80%) of the brightest second of that plate run counts as a
   highlight, and every highlighted stretch goes full screen. A card graphic
   (legend and champions, battlefields, a maybe board spread) counts as showing
   the card for rule 1's cut-away. The detector cannot tell which card is on a
   spread: it trusts Sam to show the card Cas is on.
3. **Left first.** A fly-in takes the left side; the right is used only while
   the left is taken. A third card takes the side of the card that has been up
   longest, once that card has had `SIDE_MIN` (4 s); otherwise it is dropped.
4. **No repeat within 90 s.** A card Cas named less than `REFLY_GAP` (90 s,
   slice clock) ago does not fly in again, counted from his last naming of it,
   flown or not. A card said again while its fly-in is up keeps it up.
5. **10 s on screen.** A fly-in stays up `CARD_HOLD` (10 s, slice clock), longer
   if the explanation runs longer. Exceptions: the program takes over, a third
   card needs the side, the title card, a big cut, the show end. A fly-in the
   program would cut off within `FLY_SKIP` (5 s) is skipped: Sam usually brings
   up the graphic a beat after Cas names the card, so the program shows it.
6. **A highlighted card is never a fly-in** (added later on 2026-10-18). When
   Sam highlights the card on the decklist plate, the edit stays on the
   decklist and shows the highlighted card. A fly-in whose window (its 10 s or
   its explanation, whichever is longer) touches a highlighted second is
   skipped, and an explanation that starts with the plate up and has a
   highlight anywhere in it goes to the program from the card's name, so it
   never opens on a fly-in that the highlight then cuts off.

Scene bursts stay as before: a new scene (cam to graphic, the plate arriving or
leaving) shows for `SHOW_NEW` (9 s); a swap from one card graphic to another and
a new strengths/weaknesses bullet show only once the cam has had `MIN_CAM` (16 s)
or `MIN_CAM_TEXT` (10 s). Pop-ups are no longer bursts: they are rule 2
highlights. The 24 s refreshers are gone.

Dry runs on 2026-10-18 (same cuts, all six rules): K'Sante 52% program, 19
fly-ins (15 left), skipped 24 by rule 4, 7 by the 5 s rule and 12 by rule 6;
Orianna 43%, 24 fly-ins (14 left), skipped 56, 4 and 8. No fly-in sat over a
highlight in either. Under the old rhythm both ran 27% with 68 and 99 fly-ins. The maybe board section runs highest (K'Sante 65%) because Sam keeps
its cards highlighted.

## What the first slice writes (build_xml.py)

| Track | Content |
|---|---|
| V1 | Call cam, Basic Motion scale 141, centre (865, 486) |
| V2 | `frame.png`: the arrow background with the window cut out (rounded, 118 px) and its shadow baked on. Sits above the cam so no effects are needed |
| V3 | Output 1, cut on the same keeps, enabled only inside `plan.program` |
| V4 / V5 | cards left / right: glowing PNGs (blue outline + glow + soft shadow baked in), Scale 62.37, spring-in / ease-out Center keys every 2 frames |
| V6 | `title.png` for 1 s after the cold open |
| V7-V9 | Outputs 2, 3, 4 on the same cuts, disabled (switch any on) |
| A1/A2 | Call audio L/R; A3/A4 Output 1 audio, disabled; A5/A6 the music bed with a 2 s fade |
| Markers | section starts and every CHECK flag |

All MultiCorder clips reference the original files with full handles, so every
cut can be rolled or extended in Premiere. Two XMLs are written: one pointing at
`F:\Vmix Records\F40-<Legend>\` (this PC, fast, no Drive quota) and one at the
Drive `VODS/` folder (any machine with Drive for desktop).

## Deliberately left for Sam

- The legend voice line (Drive `Radiance F40s/Resources/` has only Jarvan,
  Mordekaiser, Seraphine).
- Whip transitions on the cam.
- Sideways Fly-In plugin extras (glow breathing, exit styles); the baked cards
  can be replaced clip for clip with the plugin.
- Sponsor ad read, final chapters, subtitles, Piltover link.
- Anything the transcript cannot see: a flubbed graphic on the program, a
  card Sam highlighted that Cas never names, a cut that sounds abrupt.

## Detector notes (plan_visuals.py)

- Output 2 is the clean 1BOX cam shot, so `mean|out1 - out2| < 12` (160x90)
  means the program is on the cam.
- The cold open can be a different, full-frame cam shot: motion on the right
  half (`chR > 1%`) also counts as cam.
- Text scene: motion only in the left cam box, right half static.
- The plate is found by its bright green FIRST 40 bar (x 58-130, y 76-86 at 160x90).
- Sam's plate pop-ups change as many pixels as a real scene change and their
  animation reads as motion for a second: states must hold 3 s. A pop-up is
  read as a highlight by brightness (rule 2 above), not as a new scene.
- Tunables at the top of the script: SHOW_NEW 9 s, SHOW_TEXT 6, MIN_CAM 16 s
  (10 s for bullets), CARD_HOLD 10, EXPLAIN_MAX 20, LONG_EXPLAIN 10, REFLY_GAP
  90, FLY_SKIP 5, SIDE_MIN 4, HIGHLIGHT_DIM 0.8. Before the card rules (to
  10-17) the script used 7 s fly-ins, the side that freed up first, no repeat
  gate and 24 s refreshers: Ziggs 32% program and 55 fly-ins, Orianna 27% and
  100 (The Ball 21 times, which rule 4 stops).
- `plan.json` carries `states` (c/t/G/S per second) and `highlight` (h per
  second) for checking the detector against a contact sheet.
