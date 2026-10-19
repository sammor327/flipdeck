#!/usr/bin/env node
/**
 * Regenerates anzidmtg-seo.csv from the rewrite table below.
 * Enforces YouTube's hard limits at build time so breakage surfaces here,
 * not when someone pastes into Studio.
 *
 *   node build-csv.js
 *
 * Limits: title <=100, description <=5000, tag block <=500 chars total.
 * Chapters: must start at 0:00, ascend, be >=10s apart, and number >=3,
 * or YouTube silently declines to activate them.
 */
const fs = require('fs');
const path = require('path');

// Shared tag stems. Kept short so per-video specifics fit under 500.
const CORE = 'riftbound, riftbound tcg, riftbound gameplay, riftbound vendetta, riftbound set 4, league of legends tcg, lol tcg, riot games tcg, riftbound card game, riftbound deck tech, riftbound meta';

const FOOT_US = 'watch us live: www.twitch.tv/anzidmtg\nhear me yap: www.twitter.com/anzidmtg';
const FOOT_ME = 'watch me live: www.twitch.tv/anzidmtg\nhear me yap: www.twitter.com/anzidmtg';

const V = [
// ---------------------------------------------------------------- recent Vendetta batch
{
  id: 'E8Wt0DuaXqc', views: 15684, secs: 2186, priority: 'P0',
  currentTitle: 'spiders. like, lots of them | Riftbound Vendetta',
  title: 'spiders. like, lots of them | vex spiderlings | Riftbound Vendetta',
  problem: 'Channel top performer carrying only 6 tags (106 of 500 chars). Neither the title nor the first line of the description names Vex, Spiderling or Kai\'sa, so the best-performing video on the channel is invisible to every search for its own deck.',
  thumb: 'Leave it. This thumbnail is the channel template: SPIDERLING / VEX in huge type, real card art, purple Vendetta lockup. Copy it, do not change it.',
  chapters: [[0, 'Game 1: Vex Spiderlings vs Kai\'sa'], [1220, 'Sideboarding'], [1430, 'Game 2: Vex Spiderlings vs Kai\'sa']],
  desc: `vex spiderlings is the most fun deck in riftbound vendetta and i had to run it back against @samdsherman on kai'sa. your deck can have any number of spiderlings and every one of them pumps the rest, so going wide in set 4 gets absurd fast.

@Frobei made a really cool build with this deck i had to try. was i giggling like a little child the whole time? i don't think i have to answer that.`,
  foot: FOOT_US,
  links: `Kai'sa: https://riftdecks.com/riftbound-metagame/deck-kai-sa-daughter-of-the-void-222734\nVex: https://piltoverarchive.com/decks/view/423d43c9-6142-47f3-b44d-77dcfded3431`,
  tags: `${CORE}, riftbound vex, vex gloomist, riftbound spiderling, vex spiderlings, riftbound kaisa, vex vs kaisa, riftbound vex deck, vendetta decks, riftbound tokens`,
},
{
  id: 'phmtL8qzW7I', views: 12735, secs: 3361, priority: 'P0',
  currentTitle: '"i lost to this... complete insanity" - prismat | Riftbound Vendetta',
  title: '"i lost to this... complete insanity" - prismat | annie tempo | Riftbound Vendetta',
  problem: 'Only 2 chapters, so YouTube never activates the chapter bar (3 is the minimum). Annie appears in neither the title nor the thumbnail, which reads THE TEMPO QUEEN. 12.7K views earned entirely on curiosity, with no searchable entity attached.',
  thumb: 'Swap THE TEMPO QUEEN for ANNIE TEMPO, or add ANNIE as a small kicker under it. The art is already Annie, so the word costs nothing and makes the image searchable by eye.',
  // 0:00 and 33:28 are the channel's own published timestamps. 26:52 is the new
  // one, measured from the auto-captions: "let's go to game two" lands at 26:52
  // and the sideboard talk starts immediately after. That third entry is what
  // takes this video's chapter bar from never-activated to working.
  chapters: [[0, 'Game 1: Annie vs Kennen Miracle'], [1612, 'Sideboarding'], [2008, 'Game 2: Annie vs Kennen Miracle']],
  desc: `riftbound vendetta annie is a tempo monster and this is the list from the CN vs. The World event: 2 flash main, no rengar, and 3 copies of the new up from the deep. it looks completely sus on paper.

i battled @samdsherman on kennen miracle to find out. prismat lost to this exact list and had some things to say about it.`,
  foot: FOOT_US,
  links: `Annie: https://piltoverarchive.com/decks/view/e04b2d8a-8fed-4d27-9e7c-ccff40dc78eb\nKennen miracle: https://piltoverarchive.com/decks/view/f9a1ee64-2c81-410f-be06-1354bfe6c11c`,
  tags: `${CORE}, riftbound annie, annie tempo, riftbound kennen, kennen miracle, annie vs kennen, up from the deep, riftbound flash, cn vs the world, vendetta decks, riftbound prismat`,
},
{
  id: 'Udyd4OlPSzg', views: 12354, secs: 4115, priority: 'P0',
  currentTitle: 'Infinite recursion value with Kennen Control | Riftbound Vendetta',
  title: 'infinite recursion value with kennen control | Riftbound Vendetta',
  problem: '69 minutes, 12.4K views, zero chapters. Also only 8 tags (153 of 500 chars). The description contains a copy-paste artifact: "kennen list: heres kennen:".',
  thumb: 'Fine as is. KENNEN CONTROL in gold over the Heart of the Tempest card reads clearly at feed size.',
  chapters: [[0, 'Game 1: Kennen Control vs Akali'], [1607, 'Sideboarding'], [1924, 'Game 2: Kennen Control vs Akali'], [3100, 'Sideboarding'], [3330, 'Game 3: Kennen Control vs Akali']],
  desc: `kennen control is the real deal in riftbound vendetta. i played ezreal all of set 3 and i was looking for a new control deck for set 4, and kennen, heart of the tempest is both stronger and more consistent than anything i tried.

battled @samdsherman on his akali deck to see how the recursion engine holds up.`,
  foot: FOOT_ME,
  links: `akali: https://piltoverarchive.com/decks/view/7d22d8bb-e9ea-4c5f-976c-22e86dc28a55\nkennen: https://piltoverarchive.com/decks/view/6aafcb53-dc19-44c4-948a-dfbfc11dabe7`,
  tags: `${CORE}, riftbound kennen, kennen control, kennen heart of the tempest, riftbound akali, kennen vs akali, riftbound control deck, riftbound purple yellow, vendetta decks, riftbound recursion`,
},
{
  id: 'BBZsL6xSp8s', views: 10844, secs: 3929, priority: 'P1',
  currentTitle: "don't sleep on nasus or you'll get bonked | Riftbound Vendetta",
  title: "don't sleep on nasus or you'll get bonked | Riftbound Vendetta",
  problem: 'Chapters are labelled by structure (Game 1 / Game 2 / Game 3) rather than by matchup, so they match no search. Description snippet opens with "battling against @samdsherman again" and never says nasus or riftbound.',
  thumb: 'No change needed.',
  chapters: [[0, 'Game 1: Nasus vs Irelia'], [1442, 'Game 2: Nasus vs Irelia'], [2634, 'Game 3: Nasus vs Irelia']],
  desc: `nasus, curator of the sands looked like a bad legend during riftbound vendetta spoiler season and i was completely wrong. the ability is a slow grind that just does not stop once it gets going.

battled @samdsherman on irelia to find out how far it actually goes.`,
  foot: FOOT_US,
  links: `nasus: https://piltoverarchive.com/decks/view/4e65d52c-301a-494e-8808-29b63c6a8b11\nirelia: https://piltoverarchive.com/decks/view/53da8b1e-1c97-4098-8cd9-7ff3a556cff4`,
  tags: `${CORE}, riftbound nasus, nasus curator of the sands, riftbound irelia, nasus vs irelia, riftbound nasus deck, vendetta nasus, vendetta irelia, riftbound combo, vendetta decks`,
},
{
  id: 'Ye3C-0RQj_w', views: 9258, secs: 3628, priority: 'P1',
  currentTitle: 'welcome back... to the LEAGUE OF DRAVEN | Riftbound Vendetta',
  title: 'welcome back... to the LEAGUE OF DRAVEN | Riftbound Vendetta',
  problem: 'Structural chapter labels. 8 tags (146 of 500 chars). Snippet does not contain riftbound or draven.',
  thumb: 'No change needed.',
  chapters: [[0, 'Game 1: Draven vs Nasus'], [1542, 'Sideboarding'], [1773, 'Game 2: Draven vs Nasus']],
  desc: `draven is back in riftbound vendetta and the hype is very real. the big addition is up from the deep, which is excellent at forcing combat on your terms.

@samdsherman and i battle this spiritforged legend against the new vendetta legends to see how he holds up in set 4.`,
  foot: FOOT_US,
  links: `Draven: https://piltoverarchive.com/decks/view/9499d4e5-8350-40c4-a648-5bd9bdb103a5\nNasus: https://piltoverarchive.com/decks/view/4e65d52c-301a-494e-8808-29b63c6a8b11`,
  tags: `${CORE}, riftbound draven, spiritforged draven, league of draven, riftbound nasus, draven vs nasus, up from the deep, riftbound spiritforged, vendetta metagame, vendetta decks`,
},
{
  id: 'qmgHTjdDhnM', views: 9233, secs: 3073, priority: 'P1',
  currentTitle: 'Jayce is the best Aurora deck | Riftbound Vendetta',
  title: 'jayce is the best aurora deck | Riftbound Vendetta',
  problem: '51 minutes, zero chapters. Description contains a duplication typo: "jayce: and jayce:". 11 tags (209 of 500 chars).',
  thumb: 'No change needed.',
  chapters: [[0, 'Game 1: Jayce Aurora vs Ambessa'], [685, 'Sideboarding'], [1005, 'Game 2: Jayce Aurora vs Ambessa']],
  desc: `jayce, brilliant inventor is the best aurora shell in riftbound vendetta. clairvoyance, platewyrm egg and garbage grabber are all grindy enough to go over the top of the format and dig for your key cards.

battled @samdsherman with the list. thanks to @tronisbad for building it.`,
  foot: FOOT_ME,
  links: `jayce: https://piltoverarchive.com/decks/view/cc6c5921-daa1-4efa-96f9-c5dbe628f5b6\nambessa: https://piltoverarchive.com/decks/view/0fe83019-ec99-4762-bc45-f70d6084e40c`,
  tags: `${CORE}, riftbound jayce, jayce brilliant inventor, riftbound aurora, jayce aurora, riftbound ambessa, riftbound clairvoyance, platewyrm egg, riftbound blue orange, vendetta decks`,
},
{
  id: 'vPtMGLlx11I', views: 7362, secs: 5093, priority: 'P1',
  currentTitle: 'ornn aggro is my guilty pleasure in set 4 | Riftbound Vendetta',
  title: 'ornn aggro is my guilty pleasure in set 4 | Riftbound Vendetta',
  problem: 'Structural chapter labels. Only 9 tags (164 of 500 chars) on a 7.3K video.',
  thumb: 'No change needed.',
  chapters: [[0, 'Game 1: Ornn Aggro vs Zed'], [1746, 'Game 2: Ornn Aggro vs Zed'], [3232, 'Game 3: Ornn Aggro vs Zed']],
  desc: `ornn aggro looks genuinely promising in riftbound vendetta. patched porobot and steel paws give the deck the cheap aggressive starts it was missing in spiritforged.

took it for a spin against @samdsherman on zed. thanks to my friend casey for the list.`,
  foot: FOOT_US,
  links: `ornn: https://piltoverarchive.com/decks/view/c8d07e0b-2e26-4491-ae82-e1a236d5bd5b\nzed: https://piltoverarchive.com/decks/view/50ad21af-9b3d-42cf-8ec5-42e72b40c49c`,
  tags: `${CORE}, riftbound ornn, ornn aggro, riftbound zed, ornn vs zed, patched porobot, riftbound steel paws, riftbound aggro deck, vendetta decks, riftbound new decks`,
},
{
  id: '12tfSzWF5RI', views: 6000, secs: 5483, priority: 'P1',
  currentTitle: 'the hardest deck in all of riftbound - perfect control ezreal | Riftbound Vendetta',
  title: 'the hardest deck in all of riftbound: perfect control ezreal | Riftbound Vendetta',
  problem: 'Best-chaptered video on the channel (6 chapters) but the labels are structural. Snippet opens "i\'ve been playing ezreal through all of set 3" with no riftbound or vendetta in the first line.',
  thumb: 'No change needed.',
  chapters: [[0, 'Mulligans'], [50, '$15K Team Trios at Breach the Bay 2'], [87, 'Game 1: Ezreal vs Kennen Miracle'], [2082, 'Sideboarding'], [2314, 'Game 2: Ezreal vs Kennen Miracle'], [3884, 'Game 3: Ezreal vs Kennen Miracle']],
  desc: `ezreal, prodigy is the hardest deck to play correctly in riftbound vendetta and i am maining him through set 4. every turn is a decision tree and there is no margin for a sloppy line.

battling @samdsherman on kennen miracle, the new hotness in the format, to see how ezreal holds up.`,
  foot: FOOT_ME,
  links: `Ezreal: https://piltoverarchive.com/decks/view/3c470218-f69f-4bcf-add0-528ed12bfe51\nKennen Miracle: https://piltoverarchive.com/decks/view/ce760102-a102-419c-b018-da8667627722`,
  tags: `${CORE}, riftbound ezreal, ezreal prodigy, control ezreal, riftbound kennen, kennen miracle, ezreal vs kennen, riftbound control deck, vendetta decks, riftbound hardest deck`,
},
{
  id: 'xzK2lTecSQs', views: 5530, secs: 3967, priority: 'P0',
  currentTitle: 'new tech for the best XP deck | Riftbound Vendetta',
  title: "new tech for the best XP deck: kha'zix onslaught | Riftbound Vendetta",
  problem: 'The title says "the best XP deck" and never names Kha\'Zix, which is the term people actually search. The tag block also carries riftbound irelia, vendetta irelia and riftbound tentacles, none of which appear in this video: that is leftover tag drift pointing YouTube at the wrong deck. The description also misspells Irresistible Faefolk as "irresistable faefolk".',
  thumb: "Add KHA'ZIX to the thumbnail text. XP alone identifies nothing.",
  chapters: [[0, "Game 1: Kha'Zix"], [1152, "Game 2: Kha'Zix"], [2590, "Game 3: Kha'Zix"]],
  desc: `kha'zix, evolving hunter is the best xp payoff in riftbound vendetta and onslaught is the card that pushes it over the top. my friend and goated deckbuilder will pulliam built this list.

the idea: combine onslaught with irresistible faefolk to punish the draws where your opponent plays a 2 drop into a 4 drop. faefolk turn 1 on the draw, then onslaught and attack, killing both units.

plus kha'zix is really cool and i wanted to play it. be gentle, it is my first time.`,
  foot: FOOT_ME,
  links: `khazix: https://piltoverarchive.com/decks/view/c136918c-fa58-4e02-b079-5cd9644ec8a0\nwill pulliam: https://x.com/WillPulliamTCG`,
  tags: `${CORE}, riftbound khazix, kha'zix evolving hunter, riftbound xp, riftbound onslaught, irresistible faefolk, riftbound khazix deck, vendetta metagame, vendetta decks, riftbound tech`,
},
{
  id: '4oKaIIYzkq8', views: 4894, secs: 3923, priority: 'P1',
  currentTitle: 'play astral heron in your akali deck, this card is gross | Riftbound Vendetta',
  title: 'play astral heron in your akali deck, this card is gross | Riftbound Vendetta',
  problem: '65 minutes, zero chapters, on a 4.9K video. The description also buries Astral Heron behind the nickname "big bird" and opens on a credit to another creator rather than on the card, so the search snippet spends its first line on someone else.',
  thumb: 'No change needed.',
  chapters: [[0, 'Game 1: Akali vs Shen'], [1366, 'Sideboarding'], [1465, 'Game 2: Akali vs Shen']],
  desc: `astral heron is the most exciting card in the riftbound vendetta akali deck. the cost reduction lets you play things like falling star for free, and the big body covers akali's biggest weakness, which is her inability to hold a battlefield.

last week @FrodanRB posted a session with collin kaiser on akali and big bird was the card that jumped out. so naturally i had to battle @samdsherman, who played shen, akali's mentor and leader of the kinkou order. +1 for lore accuracy.`,
  foot: FOOT_ME,
  links: `Akali: https://piltoverarchive.com/decks/view/80f21f52-a8f5-4bf1-8a51-301c62410f8c\nShen: https://piltoverarchive.com/decks/view/65ac8e7e-675f-4e9c-84a9-08582ee98fa8`,
  tags: `${CORE}, riftbound akali, akali deadly weapon, astral heron, riftbound shen, akali vs shen, riftbound akali deck, riftbound falling star, vendetta decks, vendetta gameplay`,
},
{
  id: '9g0iRFLWQZc', views: 4181, secs: 4511, priority: 'P0',
  currentTitle: 'testing nuclear ideas in control kennen | Riftbound Vendetta',
  title: 'testing nuclear ideas in control kennen: FIVE seals | Riftbound Vendetta',
  problem: 'Description opens with "let\'s talk", which is the weakest search snippet on the channel. 75 minutes with zero chapters. The tag block includes riftbound master yi, who does not appear in this video.',
  thumb: 'No change needed, and copy this one. FIVE SEAL CONTROL / KENNEN 2.0 escalates past the title instead of repeating it, which is what a thumbnail is for.',
  chapters: [[0, 'Game 1: Five Seal Kennen Control'], [2101, 'Sideboarding'], [2255, 'Game 2: Five Seal Kennen Control']],
  desc: `kennen control needed a rebuild in riftbound vendetta. the old list could not cast its own spells because the power costs were too high, so i tried the most unhinged fix i could think of: five seals.

battling @samdsherman with this version of kennen, heart of the tempest to see whether the mana base actually holds together.`,
  foot: FOOT_US,
  links: `kennen: https://piltoverarchive.com/decks/view/a37b0184-af24-49e2-9236-641ee6e8f8cc`,
  tags: `${CORE}, riftbound kennen, kennen control, kennen heart of the tempest, riftbound seals, seal of focus, riftbound control deck, kennen miracle, vendetta metagame, vendetta decks`,
},
{
  id: 'yAX0XzaT8rU', views: 4129, secs: 6621, priority: 'P0',
  currentTitle: 'the best deck in the format: miracle kennen | Riftbound Vendetta',
  title: 'the best deck in the format: miracle kennen vs irelia | Riftbound Vendetta',
  problem: 'The longest video on the channel at 110 minutes, with zero chapters. Description snippet leads with "i battled against MTG pro tour champion allen wu" and never says riftbound. Also misnames the card Tail-Cloaked Matriarch as "tail-cloaked monarch".',
  thumb: 'The thumbnail reads MIRACLE KENNEN and the title reads miracle kennen. That is the same words twice. Change the thumbnail to the claim, e.g. BEST DECK IN SET 4, and let the title carry the deck name.',
  chapters: [[0, 'Game 1: Kennen Miracle vs Irelia'], [1401, 'Sideboarding'], [1877, 'Game 2: Kennen Miracle vs Irelia'], [3926, 'Sideboarding'], [4130, 'Game 3: Kennen Miracle vs Irelia']],
  desc: `miracle kennen is the best deck in riftbound vendetta and this is allen wu's take on it, featuring tech cards like tail-cloaked matriarch and dragon form. allen is an MTG pro tour champion from team aspirant's climb and his list is genuinely spicy.

i played irelia, one of the strongest decks to come out of the unleashed metagame. unfortunately the games did not go the way i hoped.`,
  foot: FOOT_ME,
  links: `Kennen Miracle: https://piltoverarchive.com/decks/view/ce760102-a102-419c-b018-da8667627722\nIrelia: https://piltoverarchive.com/decks/view/068279b0-53f3-497c-9cce-4e5a15e6ac86`,
  tags: `${CORE}, riftbound kennen, kennen miracle, miracle kennen, riftbound irelia, kennen vs irelia, tail-cloaked matriarch, riftbound dragon form, allen wu, vendetta decks, riftbound best deck`,
},
{
  id: 'e4agjiS48ME', views: 1671, secs: 1648, priority: 'P2',
  currentTitle: 'Ambessa is the most broken Pre-Rift legend | Riftbound Vendetta',
  title: 'ambessa is the most broken pre-rift legend | Riftbound Vendetta sealed',
  problem: 'Underperforms the recent median by roughly 6.6K views, but the cause is format, not metadata: sealed and pre-rift content is a much smaller audience than constructed gameplay. The fixable part is that "sealed" appears nowhere in the title.',
  thumb: 'No change needed.',
  chapters: [[0, '$15K Merlion Games team trios'], [154, 'Vendetta box opening'], [1221, 'Sealed deckbuilding: Ambessa, Matriarch of War']],
  desc: `riftbound vendetta sealed with @samdsherman. we open our boxes and build pre-rift decks on camera, and i pulled ambessa, matriarch of war, whose legend ability is the most ridiculous thing you can have in a sealed pool.

if you are opening vendetta product or playing a pre-rift event, this is what the format actually looks like.`,
  foot: FOOT_US,
  links: `ambessa prerift kit: https://piltoverarchive.com/decks/view/154b9f98-1ce5-4307-b8fe-075884faa0e9\n$15k team trios: https://topdeck.gg/event/breach-the-bay-2-riftbound-15k-team-trios`,
  tags: `${CORE}, riftbound sealed, vendetta sealed, riftbound pre-rift, vendetta pre-rift, riftbound ambessa, ambessa matriarch of war, riftbound box opening, vendetta prerelease, riftbound for beginners`,
},
{
  id: 'ROLXZUbp8I0', views: 1387, secs: 1825, priority: 'P0',
  currentTitle: 'The strongest pre-lift legend for Vendetta | Riftbound Gameplay',
  title: 'the strongest pre-rift legend for vendetta: ambessa | Riftbound Vendetta sealed',
  problem: 'The title says "pre-lift". The term is pre-rift. The single most important keyword in this title is misspelled, so the video cannot be found by anyone searching its own topic. The tag block spells it correctly, which is how the typo survived unnoticed. Worst performer of the recent batch at 1,387 views. The suffix also reads "Riftbound Gameplay" while every sibling reads "Riftbound Vendetta".',
  thumb: 'AMBESSA VERSUS SHEN with PRE-RIFT under the Vendetta lockup is good and already spells it correctly. No change.',
  chapters: [[0, 'Deck reveal: Ambessa vs Shen'], [38, '$15K Merlion Games team trios'], [125, 'Game 1: Ambessa vs Shen']],
  desc: `ambessa is the strongest pre-rift legend in riftbound vendetta. we built our sealed decks and battled: @samdsherman landed on a no-legend build with shen as a chosen champion, while i went all in on a yellow orange ambessa deck splashing purple.

check out sam's build here: https://www.youtube.com/watch?v=XbiWi5zg5_I`,
  foot: FOOT_US,
  links: `ambessa prerift kit: https://piltoverarchive.com/decks/view/154b9f98-1ce5-4307-b8fe-075884faa0e9\n$15k team trios: https://topdeck.gg/event/breach-the-bay-2-riftbound-15k-team-trios`,
  tags: `${CORE}, riftbound pre-rift, vendetta pre-rift, prerift riftbound, riftbound ambessa, ambessa respected and feared, riftbound shen, ambessa vs shen, riftbound sealed, vendetta sealed`,
},
];

// ---------------------------------------------------------------- helpers
const hhmmss = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
};

function buildDesc(v) {
  const parts = [v.desc, v.foot];
  if (v.chapters) {
    parts.push(v.chapters.map(([t, label]) => `${hhmmss(t)} - ${label}`).join('\n'));
  }
  parts.push(v.links);
  return parts.join('\n\n');
}

// ---------------------------------------------------------------- provenance
// Where each chapter list came from, so nobody has to take the timestamps on
// faith. DERIVED means the boundary was measured from the video's own
// auto-captions (pulled with yt-dlp, which gets past the PoToken gate that
// blocks browser-side caption fetches) and then confirmed by reading the
// transcript around it. RELABELLED means the channel already published those
// timestamps and only the labels changed; no time was moved.
const DERIVED = new Set(['yAX0XzaT8rU', '4oKaIIYzkq8', 'xzK2lTecSQs', '9g0iRFLWQZc',
  'qmgHTjdDhnM', 'Udyd4OlPSzg', 'ROLXZUbp8I0']);
const MIXED = { phmtL8qzW7I: '0:00 and 33:28 are the channel\'s own; 26:52 is newly measured from the captions and is the entry that finally activates the chapter bar' };

function chapterProvenance(v) {
  const n = v.chapters.length;
  if (MIXED[v.id]) return `${n} chapters. ${MIXED[v.id]}.`;
  if (DERIVED.has(v.id)) return `${n} chapters, newly derived from the auto-captions and confirmed against the transcript. This video had none before.`;
  return `${n} chapters, relabelled from the channel's own published timestamps. No timestamp was moved.`;
}

// ---------------------------------------------------------------- validation
const errs = [];
for (const v of V) {
  const desc = buildDesc(v);
  if (v.title.length > 100) errs.push(`${v.id}: title ${v.title.length} > 100`);
  if (desc.length > 5000) errs.push(`${v.id}: description ${desc.length} > 5000`);
  if (v.tags.length > 500) errs.push(`${v.id}: tag block ${v.tags.length} > 500`);
  if (/—/.test(v.title + desc)) errs.push(`${v.id}: em dash present (channel does not use them)`);
  if (v.chapters) {
    const c = v.chapters;
    if (c[0][0] !== 0) errs.push(`${v.id}: chapters do not start at 0:00`);
    if (c.length < 3) errs.push(`${v.id}: only ${c.length} chapters, YouTube needs 3+ to activate`);
    for (let i = 1; i < c.length; i++) {
      if (c[i][0] - c[i - 1][0] < 10) errs.push(`${v.id}: chapters ${i - 1}/${i} less than 10s apart`);
    }
    const last = c[c.length - 1][0];
    if (last >= v.secs) errs.push(`${v.id}: last chapter ${hhmmss(last)} past runtime ${hhmmss(v.secs)}`);
  }
}
if (errs.length) { console.error('VALIDATION FAILED:\n' + errs.join('\n')); process.exit(1); }

// ---------------------------------------------------------------- emit
const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
const COLS = ['video_id', 'youtube_url', 'views', 'runtime', 'priority', 'current_title',
  'recommended_title', 'new_description', 'tags', 'tags_char_count', 'chapters_status',
  'biggest_seo_problem', 'thumbnail_recommendation'];

const rows = [COLS.join(',')];
for (const v of V.slice().sort((a, b) => b.views - a.views)) {
  const desc = buildDesc(v);
  rows.push([
    v.id,
    `https://youtube.com/watch?v=${v.id}`,
    v.views,
    hhmmss(v.secs),
    v.priority,
    v.currentTitle,
    v.title,
    desc,
    v.tags,
    v.tags.length,
    chapterProvenance(v),
    v.problem,
    v.thumb,
  ].map(q).join(','));
}

const out = path.join(__dirname, 'anzidmtg-seo.csv');
fs.writeFileSync(out, rows.join('\n') + '\n', 'utf8');
console.log(`wrote ${out} (${V.length} rows)`);
console.log('tag block lengths:', V.map((v) => `${v.id}=${v.tags.length}`).join(' '));
