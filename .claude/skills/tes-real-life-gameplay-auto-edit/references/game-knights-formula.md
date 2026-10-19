# The Game Knights formula, and what this pipeline takes from it

Source: the 2026-09-18 teardown of The Command Zone ("Inside Game Knights", artifact
https://claude.ai/artifact/46pzsKPBYsTumddW1SdLBo; 1,015-video catalog pull, transcripts of 7 episodes,
10-second storyboard scans, 25 frame grabs, and the hosts' own behind-the-scenes episode CZ 605). Numbers are
from that teardown. Game Knights median 931K views (last 20), Extra Turns 349K, the podcast 118K, on 888K subs:
the edited gameplay show does 8x the talk show. People come for the edited show, not for hours of play.

## The nine levers, most of the result first

1. **It is a story, not a game.** The games are unscripted; the edit finds one question early and keeps coming
   back to it (GK 87: "Is Post crazy for sacrificing his lands?" planted at 6:00, left hanging at 11:30, paid off at
   15:10, summed up post-game). Confessionals are shot AFTER the game so players already know which moments
   mattered. Hosts: "find a story in the game that happens and then accentuate that story."
2. **The decks are built for TV.** A clear win condition, no dedicated combo, no lock pieces, no stax, new-set
   cards; the target is a game that reaches the late turns with everyone still in it.
3. **Camera-worthy hands.** Generous mulligans so nobody sits stuck; hands with card draw over hands with fast mana.
4. **You always know what a card does.** Every relevant card goes full screen over a blurred table, pairs side by
   side; stack order simplified, searching and shuffling cut, rules mistakes fixed. "Dead air is being cut all
   the time; someone will go in the tank for 5 minutes, it's getting edited out."
5. **The guest is the headline.** Every top-10 episode is set + guest; the guest's audience shows up.
6. **The episode is a set launch**: ships the week a set comes out, with the set in the title and the new cards at
   the table.
7. **Rituals and repeat bits**: the toast, "Only one may stand", a catchphrase exit after each deck pitch, a running
   joke; the hosts take the mistake-maker role so guests don't look bad.
8. **Ads that play as content**: placed at story beats (a cliffhanger at ~11:30, a board wipe), read by the players
   in the scene; mid-roll ads are sketches; a giveaway carries viewers to the end where the entry rules are. GK 66
   (2023) opened with three minutes of reads; by GK 87 (2026) the same reads come after an 11-minute hook.
9. **A crew, not a creator**: director, 4 editors, 3 VFX, writers for confessional prompts. Before the team, one
   game took five weeks to edit alone. Extra Turns exists because it can be made at a fraction of the cost.

## The runs of show in numbers

Game Knights 87 (1:46:40): 0:00 open with set and guest named in 20 s; 1:00 intros + deck pitches (20 s each:
commander, what it does, how I win, an in-character exit line); 3:35 ritual (toast, catchphrase, a spilled drink
kept in the cut); 4:30 turns 1-3 with a storyline planted; 11:30 cliffhanger (cut away before a reveal); 11:40
sponsor block ~3.5 min read at the table; 15:10 replay of the cliffhanger line, then the payoff; 15:10-48:00 mid
game: the shot changes at nearly every 10 s check, a confessional about every 85 s, about half the checks show a
full-screen card callout, VFX on big spells; 48:00 produced mid-roll sketches; 52:30 re-entry on a big play, never
mid-shuffle; 1:39:30 the kill, "Good game", a hug; 1:40:00 post-game confessionals (the arc in one line); 1:42:00
host desk wrap (reflections, reads, giveaway rules); 1:46:00 blooper button.

Extra Turns 75 (1:00:20), the cheap sibling: an overhead cam in a quad overlay (four name tags in the corners, a
life-total cross in the centre, a card zoom column on the left, "TRIGGER!" stamps), facecam two-shots cut in for
reactions, no confessionals (the players commentate as they play), sponsor block right after a board wipe at 7:25,
a second game when the first is short, desk wrap at 56:00. The overlay is a broadcast overlay, which is cheap to
repeat: that is what Sideways Studio's 2v2 scenes already are.

## The Riftbound port (TES "Table Talk")

- 2v2 (Magma Chamber) because teammates can legally talk strategy and show hands: the plan reaches the viewer
  during play, so confessionals go every 2-3 min instead of 85 s. Target cut 35-50 min; under 25, play a second game.
- One host + one guest per team; the host teaches at the table, which doubles as a lesson for new viewers.
- Build the set look in post (set-coloured lighting change, set-specific deck-intro plates), not with carpentry.
- Full-screen card callouts from the card art pipeline; battlefields rotated upright.
- A shared team score track 0-11 in two team colours, updated on every Conquer and Hold: **the score is the story
  in Riftbound; show it every time it moves.**
- Deck pitch = legend backdrop plate + legend card + a 3-sentence pitch. Giveaway = the episode's signed playmats.
- House deck rules: one win route you can say in a sentence; nothing that locks an opponent out for turns; no
  infinite or single-turn wins; four legends from four domains; at least three new-set cards per deck; goldfish
  every deck 10+ times; camera-worthy hands with extra redraws (say so in the description); a rules judge on set.
- Pilot shape (42 min): 0:00 cold open (three cuts from the finished game, cut to black before the result, title
  sting); 0:20 welcome + format in one breath; 1:00 player intros with a credential and a joke; 1:45 deck pitches
  over legend plates; 3:45 the ritual ("Turn 'em sideways", keep whatever goes wrong); 4:00 early turns with the
  thread planted; ~10:00 cliffhanger -> sponsor break, replay the last 4 s, then the reveal; 12:00 mid game: a new
  shot about every 10 s, a confessional every 2-3 min at decisions not results, every score change animated,
  every battlefield change called out; ~30:00 optional mid-roll; ~31:00 late game: slow the cutting as teams near
  11, show the Final Point check, the winning play uncut, "Good game"; 38:00 post-game confessionals; 39:30 desk
  wrap (turning point in one sentence, one practical lesson, decklists, sponsor, giveaway rules, next time); 42:00
  blooper button.
- Judge the pilot on retention at three points (after the pitches ~3:45, across the sponsor break ~10-12, the last
  3 minutes), not on views.

## How the three auto-edit cuts map onto this

| Formula element | What the pipeline does | What it leaves to the editor / shoot |
|---|---|---|
| The thread | the agent names it, the `highlights` list and the event-line notes carry it | confessionals (none on a one-day shoot) |
| Decision then outcome | team cam for the deliberation (score bug), overhead + sidebar for the resolution | over-shoulder singles if the shoot has them |
| A new shot every ~10 s | V1 averages a cut every 29 s, V2 every 24 s; the sidebar animates between cuts | more coverage (the C9 shoot had 4 fixed angles) |
| Full-screen card callouts | fly-ins (glow PNG, spring, 3.4-4.2 s hold) that park in LAST PLAYED | pairs side by side, VFX |
| Life cross / quad overlay | the SS igo2v2 sidebar: scores, 11 pips, battlefields, last played, event line | |
| Cliffhanger + sponsor at ~11 min | not placed automatically; V1's 12:26 Punch First beat is the natural freeze | the sponsor read itself |
| Cold open tease | listed as a hand edit in the notes (the biggest reaction, cut to black before the result) | 6 s of editing |
| Post-game / desk wrap | the host's on-table outro is kept; the next-episode line after the sign-off is flagged | a desk wrap, if shot |
| Rituals, intros, pitches | kept whole on the wide and team cams (C9: 13:58-20:07 source) | writing them into the shoot |
| Dead air cut | segments are chosen from the transcript; shuffling, searching and tanking are skipped | |
