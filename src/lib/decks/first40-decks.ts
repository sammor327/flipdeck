// The "First 40" decks for the 7-31 Vendetta release, transcribed from
// `video review/7-31 F40 Instagram/RESOURCES/`.
//
// Source of truth per deck is the AUTODECK PLATE rendered for the video, which
// for Akali, Ambessa and Kennen matches their `<Name>Decklist.txt` exactly.
//
// ZED IS THE EXCEPTION. `ZedDecklist.txt` is a different build entirely from
// both the plate and the script — the txt runs Blood Rush, Endless Riches, Up
// from the Deep, Invert Timelines, Rhasa and Rockfall Path, while the plate and
// script run Flame Chompers, Seals, Undying Legion, Darius, Stacked Deck and
// Seat of Power. The script's own Maybeboard section explicitly rules OUT Rhasa
// and Endless Riches, which the txt main-decks.
//
// CONFIRMED by the owner 2026-08-01: the plate/script list below is correct and
// ZedDecklist.txt is stale. Do not "fix" this back to the txt.

import type { AuthoredDeck } from "./decklists";

export const FIRST40_DECKS: AuthoredDeck[] = [
  {
    slug: "f40-zed",
    name: "Zed",
    legend: "Zed, Master of Shadows",
    champion: "Zed, From the Shadows",
    battlefields: ["Zaun Warrens", "Minefield", "Seat of Power"],
    runes: [
      ["Fury", 8],
      ["Chaos", 4],
    ],
    main: [
      ["Flame Chompers", 3],
      ["Noxus Hopeful", 3],
      ["Seal of Rage", 3],
      ["Stacked Deck", 3],
      ["Traveling Merchant", 3],
      ["Shadow Order Disciple", 3],
      ["Gust Monk", 3],
      ["Death Mark", 3],
      ["Cleave", 2],
      ["Undying Legion", 2],
      ["Falling Star", 1],
      ["Ride the Wind", 1],
      ["Flash", 1],
      ["Last Rites", 1],
      // The script calls this out: you rarely run copies of your chosen
      // champion, and Zed is the deliberate exception.
      ["Zed, From the Shadows", 2],
      ["Rek'Sai, Breacher", 3],
      ["Darius, Trifarian", 2],
    ],
    sideboard: [],
  },

  {
    slug: "f40-akali",
    name: "Akali",
    legend: "Akali, Rogue Assassin",
    champion: "Akali, Silent",
    battlefields: ["Back-Alley Bar", "Targon's Peak", "Star Spring"],
    runes: [
      ["Fury", 7],
      ["Calm", 5],
    ],
    main: [
      ["Defy", 3],
      ["Discipline", 3],
      ["Stellacorn Herder", 3],
      ["Inferna", 3],
      ["Scuttle Crab", 3],
      ["Twilight Reveler", 3],
      ["Falling Star", 2],
      ["Charm", 2],
      ["En Garde", 2],
      ["Mask of Foresight", 2],
      ["Long Sword", 2],
      ["Mournful Witness", 2],
      ["Shuriken Flip", 2],
      ["Sterak's Gage", 1],
      ["Rengar, Pouncing", 3],
      ["Jhin, Murderous Artist", 3],
    ],
    sideboard: [],
  },

  {
    slug: "f40-ambessa",
    name: "Ambessa",
    legend: "Ambessa, Matriarch of War",
    champion: "Ambessa, The Wolf",
    battlefields: ["Zaun Warrens", "Treasure Hoard", "Risen Altar"],
    runes: [
      ["Body", 8],
      ["Order", 4],
    ],
    main: [
      ["Punch First", 3],
      ["Guttural Roar", 3],
      ["Legion Marauder", 3],
      ["Profiteer", 3],
      ["Solari Sunhawk", 3],
      ["Noxian Emissary", 3],
      ["Public Execution", 3],
      ["Sabotage", 2],
      ["Honest Broker", 2],
      ["Rampage", 2],
      ["Hidden Blade", 1],
      ["Onslaught", 1],
      ["Rengar, Trophy Hunter", 3],
      ["Kayle, Justified", 3],
      ["Yone, Blademaster", 2],
      ["Gangplank, Naval", 2],
    ],
    sideboard: [],
  },

  // Nasus, added 2026-08-05. Source of truth is the SCRIPT's decklist section
  // (`First 40 - Nasus.docx`) — the only autodeck plates rendered for this
  // video show the MAYBE BOARD, not the main 40. The script list, the
  // maybe-board plate's sideboard cards, the BATTLEFIELDS1 plate and the rune
  // count on the plate all agree. Two plate takes exist; the 12:43 take shows
  // stale battlefields (Sigil of the Storm / Risen Altar) superseded by the
  // 12:52 take (Sunken Temple / Altar of Blood), which BATTLEFIELDS1 confirms.
  //
  // The maybe-board plate's CHAMPION slot shows Nasus, Guardian of Knowledge —
  // that is the maybeboard's ALTERNATIVE champion (the script discusses it as
  // such). The chosen champion is Nasus, Ascended, per the script's list and
  // its own [The Deck] section.
  {
    slug: "f40-nasus",
    name: "Nasus",
    legend: "Nasus, Curator of the Sands",
    champion: "Nasus, Ascended",
    battlefields: ["Sunken Temple", "The Papertree", "Altar of Blood"],
    runes: [
      ["Calm", 6],
      ["Mind", 6],
    ],
    main: [
      ["Defy", 3],
      ["Find Your Center", 3],
      ["Discipline", 3],
      ["Stupefy", 3],
      ["Scuttle Crab", 3],
      ["Steel Paws", 3],
      ["Clockwork Keeper", 2],
      ["Tasty Faefolk", 2],
      ["Zhonya's Hourglass", 2],
      ["Retreat", 2],
      ["Thousand-Tailed Watcher", 2],
      ["Emperor's Divide", 2],
      ["Premonition", 2],
      ["Astral Heron", 2],
      ["Charm", 1],
      ["Disarming Rake", 1],
      ["Bellows Breath", 1],
      ["Crumbling Sands", 1],
      ["Siphoning Strike", 1],
    ],
    sideboard: [
      ["Disarming Rake", 2],
      ["Helm of Suppression", 2],
      ["Charm", 1],
      ["Zhonya's Hourglass", 1],
      ["Not So Fast", 1],
      ["Bellows Breath", 1],
      ["Decree of Insight", 1],
      ["Siphoning Strike", 1],
    ],
  },

  {
    slug: "f40-kennen",
    name: "Kennen",
    legend: "Kennen, Heart of the Tempest",
    champion: "Kennen, Storm of Shuriken",
    battlefields: ["The Candlelit Sanctum", "Zaun Warrens", "Minefield"],
    runes: [
      ["Chaos", 8],
      ["Order", 4],
    ],
    main: [
      ["Stacked Deck", 3],
      ["Traveling Merchant", 3],
      ["Rhasa the Sunderer", 3],
      ["Seal of Discord", 3],
      ["Shadow Order Disciple", 3],
      ["Lightning Rush", 3],
      ["Ride the Wind", 2],
      ["Last Rites", 2],
      ["Star-Crossed", 2],
      ["Atakhan", 2],
      ["Wind and Ghosts", 2],
      ["Hidden Blade", 1],
      ["Salvage", 1],
      ["Flash", 1],
      ["Nocturne, Horrifying", 3],
      ["Fizz, Trickster", 3],
      ["Vex, Apathetic", 2],
    ],
    sideboard: [],
  },

  // Renekton's autodeck plate and the decklist at the bottom of
  // `First 40 - Renekton.docx` agree exactly, so no Zed-style conflict here.
  // Sideboard supplied by the owner 2026-08-05; it is the ten cards the
  // recording's maybeboard segment walks through.
  {
    slug: "f40-renekton",
    name: "Renekton",
    legend: "Renekton, Butcher of the Sands",
    champion: "Renekton, Rage Fueled",
    battlefields: ["Startipped Peak", "Zaun Warrens", "Seat of Power"],
    runes: [
      ["Fury", 7],
      ["Body", 5],
    ],
    main: [
      ["Noxus Hopeful", 3],
      ["Gem Jammer", 3],
      ["Ferrous Forerunner", 3],
      ["Grim Resolve", 3],
      ["Irresistible Faefolk", 3],
      ["Oasis Raider", 3],
      ["Rampage", 3],
      ["Pit Rookie", 2],
      ["Towering Pairofant", 2],
      ["Sabotage", 1],
      ["Dunebreaker", 1],
      ["Dominus", 1],
      ["Kai'Sa, Survivor", 3],
      ["Nidalee, Cat Form", 3],
      ["Rengar, Trophy Hunter", 3],
      ["Rengar, Pouncing", 2],
    ],
    sideboard: [
      ["Confront", 1],
      ["Punch First", 1],
      ["Ruin Runner", 1],
      ["Lucian, Merciless", 1],
      ["Ruthless Strike", 1],
      ["Perfect Execution", 1],
      ["Eclipse Dragon", 1],
      ["Ambessa, The Wolf", 1],
      ["Gangplank, Naval", 1],
      ["Renekton, Brute", 1],
    ],
  },

  // Mel is a TOURNAMENT LIST, not a house brew: Twisted TCG's 18th place deck
  // from Ottawa, transcribed from the autodeck plate rendered for the 8-18
  // episode (the `MEL` save in decklist-saves.json, plated to
  // out/decklist/batch/f40-mel.png). The `MEL-OTHERCARDS` save is the same
  // sideboard re-plated on its own, not a second build.
  {
    slug: "f40-mel",
    name: "Mel",
    legend: "Mel, Soul's Reflection",
    champion: "Mel, Newly Awakened",
    battlefields: ["Ravenbloom Conservatory", "Threshold of the Gray", "Abandoned Hall"],
    runes: [
      ["Chaos", 6],
      ["Mind", 6],
    ],
    main: [
      ["Applied Researchers", 3],
      ["Ravenbloom Student", 3],
      ["Rebuttal", 3],
      ["Shock Blast", 3],
      ["Stacked Deck", 3],
      ["Stupefy", 3],
      ["Traveling Merchant", 3],
      ["Up from the Deep", 3],
      ["Dredge Up", 2],
      ["Ride The Wind", 2],
      ["Smoke Screen", 2],
      ["Sprite Fountain", 2],
      ["Star-Crossed", 2],
      ["Zed, Without a Sound", 2],
      ["Fizz, Trickster", 1],
      ["Gust", 1],
      ["Gust Monk", 1],
    ],
    sideboard: [
      ["Kha'Zix, Mutating Horror", 2],
      ["Pickpocket", 2],
      ["Ravenbloom Prefect", 2],
      ["Decree of Insight", 1],
      ["Gust", 1],
      ["Singularity", 1],
      ["Thousand-Tailed Watcher", 1],
    ],
  },
  // Jayce and Shen, from the 8-27 batch. Source of truth for both is the
  // autodeck plate rendered into the episode (the `JAYCE` and `SHEN` saves in
  // decklist-saves.json), read off the video at 11:40 and 10:10 respectively.
  //
  // Both scripts disagree with their own video and LOSE. The Jayce script's
  // going-first battlefield is Paper Tree and it discusses Singularity and
  // Sumpworks Map; the plate runs Dragon Roost and neither card. The Shen
  // script is a different build again (Sona Harmonious, Honeyfruit, Find Your
  // Center, Disciple of Shen, Soulspinner, Svellsongur, and the battlefields
  // Ravenbloom Conservatory / Grove of the God Willow); the plate runs none of
  // those. `SHEN-PASTRY` is a third, unrelated Shen list at 44 main cards.
  {
    slug: "f40-jayce",
    name: "Jayce",
    legend: "Jayce, Defender of Tomorrow",
    champion: "Jayce, Brilliant Inventor",
    battlefields: ["Sigil of the Storm", "Forgotten Monument", "Dragon Roost"],
    runes: [
      ["Body", 7],
      ["Mind", 5],
    ],
    main: [
      ["Bellows Breath", 3],
      ["Catalyst of Aeons", 3],
      ["Clairvoyance", 3],
      ["Dazzling Aurora", 3],
      ["Downstage Dramatics", 3],
      ["Dredge Up", 3],
      ["Elder Dragon", 3],
      ["Mobilize", 3],
      ["Platewyrm Egg", 3],
      ["Promising Future", 3],
      ["Flurry of Blades", 2],
      ["Garbage Grabber", 2],
      ["Sabotage", 2],
      ["Sprite Burst", 2],
      ["Gutter Palace", 1],
    ],
    sideboard: [
      ["Deadly Flourish", 3],
      ["Temporal Breach", 2],
      ["Turn to Dust", 2],
      ["Flurry of Blades", 1],
      ["Sabotage", 1],
      ["Sprite Burst", 1],
    ],
  },
  {
    slug: "f40-shen",
    name: "Shen",
    legend: "Shen, Eye of Twilight",
    champion: "Shen, Kinkou",
    battlefields: ["Fortified Position", "Amateur Recital", "Kinkou Temple"],
    runes: [
      ["Calm", 7],
      ["Order", 5],
    ],
    main: [
      ["Affectionate Poro", 3],
      ["Astral Heron", 3],
      ["Back Off", 3],
      ["Charm", 3],
      ["Clockwork Keeper", 3],
      ["Defy", 3],
      ["Discipline", 3],
      ["Kennen, Keeper of Balance", 3],
      ["Scuttle Crab", 3],
      ["Shadow Dash", 3],
      ["Stellacorn Herder", 3],
      ["Emperor's Divide", 2],
      ["Vi, Peacekeeper", 2],
      ["Desert's Call", 1],
      ["Hidden Blade", 1],
    ],
    sideboard: [
      ["Ashe, Focused", 3],
      ["Decree of Unity", 3],
      ["Salvage", 3],
      ["Vilemaw", 1],
    ],
  },
  // Ekko, added 2026-10-11 for the Radiance launch. Source of truth is the
  // MAIN BOARD autodeck plate on screen in `video review/10-11 First40s
  // Radiance/2026-10 F40 Ekko.mp4` (clean from 9:00 to 9:30), read card by
  // card at full resolution. No decklist txt and no script doc exist for this
  // episode. The transcript cross-checks: "only playing six two drops"
  // (Rearguard 3 + Poro 3), Watcher "at two", Sharkling over Vayne with the
  // split still open, one Parallel Convergence. Runes read off the plate's
  // footer: 7 Mind, 5 Fury. The MAYBE BOARD plate shows nine singles (the
  // episode says "ten cards"; the plate wins), carried as the maybeboard copy
  // in first40.ts rather than as a sideboard, since none of them is sided in.
  {
    slug: "f40-ekko",
    name: "Ekko",
    legend: "Ekko, Boy Who Shattered Time",
    champion: "Ekko, Ingenious",
    battlefields: ["Rockfall Path", "Frozen Fortress", "Ripper's Bay"],
    runes: [
      ["Mind", 7],
      ["Fury", 5],
    ],
    main: [
      ["Falling Star", 3],
      ["Lecturing Yordle", 3],
      ["Legion Rearguard", 3],
      ["Plundering Poro", 3],
      ["Pyke, Dockside Butcher", 3],
      ["Stupefy", 3],
      ["Temporal Breach", 3],
      ["Bellows Breath", 2],
      ["Chronobreak", 2],
      ["Grim Apothecary", 2],
      ["Retreat", 2],
      ["Riptide Rex", 2],
      ["Sharkling", 2],
      ["Thousand-Tailed Watcher", 2],
      ["Brynhir Thundersong", 1],
      ["Parallel Convergence", 1],
      ["Portal Rescue", 1],
      ["Vayne, Hunter", 1],
    ],
    sideboard: [],
  },
  // Jarvan IV, added 2026-10-11, second Radiance First 40. Source of truth is
  // the MAIN BOARD autodeck plate on screen in `video review/10-11 First40s
  // Radiance/JARVANIV/2026-10 Jarvan IV F40.mp4` (clean 7:27 to 7:40 and again
  // around 9:32), read card by card at full resolution; no decklist txt and no
  // script doc exist for this episode. Runes read off the plate footer: 8 Body,
  // 4 Order. The MAYBE BOARD plate (clean from 15:50) shows ten singles, carried
  // as maybeboard copy in first40.ts rather than as a sideboard.
  {
    slug: "f40-jarvan",
    name: "Jarvan IV",
    legend: "Jarvan IV, Exemplar of Demacia",
    champion: "Jarvan IV, Martial Paragon",
    battlefields: ["Hunters' Circle", "Monastery of Hirana", "Emperor's Dais"],
    runes: [
      ["Body", 8],
      ["Order", 4],
    ],
    main: [
      ["Call to Glory", 3],
      ["Demacian Standard", 3],
      ["Kinkou Initiate", 3],
      ["Overloaded Traveler", 3],
      ["Pillaged Armory", 3],
      ["Pit Rookie", 3],
      ["Punch First", 3],
      ["Rampage", 3],
      ["Rengar, Trophy Hunter", 3],
      ["Trifarian Captain", 3],
      ["Lucian, Merciless", 2],
      ["Sabotage", 2],
      ["Vi, Peacekeeper", 2],
      ["Dragon Form", 1],
      ["First Mate", 1],
      ["Onslaught", 1],
    ],
    sideboard: [],
  },
  // Seraphine, added 2026-10-11, third Radiance First 40. Source of truth is
  // the MAIN BOARD autodeck plate on screen in `video review/10-11 First40s
  // Radiance/SERAPHINE/2026-10 Seraphine F40.mp4` (clean 8:18 to 8:30 and again
  // around 9:42), read card by card at full resolution; no decklist txt and no
  // script doc exist for this episode. Runes read off the plate footer: 6 Mind,
  // 6 Order. The MAYBE BOARD plate (clean from 15:45) shows ten singles, carried
  // as maybeboard copy in first40.ts rather than as a sideboard.
  {
    slug: "f40-seraphine",
    name: "Seraphine",
    legend: "Seraphine, Starry-Eyed Songstress",
    champion: "Seraphine, Inspiring",
    battlefields: ["Trifarian War Camp", "Treasure Hoard", "Forbidding Waste"],
    runes: [
      ["Mind", 6],
      ["Order", 6],
    ],
    main: [
      ["Bellows Breath", 3],
      ["Concert Poster", 3],
      ["Cull the Weak", 3],
      ["Encore", 3],
      ["Imperial Decree", 3],
      ["Jayce, Man of Progress", 3],
      ["Plundering Poro", 3],
      ["Vanguard Armory", 3],
      ["Honest Broker", 2],
      ["Raucous Anthem", 2],
      ["Thousand-Tailed Watcher", 2],
      ["Trifarian Captain", 2],
      ["Vanguard Captain", 2],
      ["Wages of Pain", 2],
      ["Dockside Lock-Up", 1],
      ["Fanfare", 1],
      ["Shadow's Call", 1],
    ],
    sideboard: [],
  },
  {
    slug: "f40-mordekaiser",
    name: "Mordekaiser",
    legend: "Mordekaiser, Iron Revenant",
    champion: "Mordekaiser, Dominating",
    battlefields: ["Ruined Monastery", "Forgotten Monument", "Cosmic Vista"],
    runes: [
      ["Order", 7],
      ["Fury", 5],
    ],
    main: [
      ["Carrion Dredger", 3],
      ["Deathgrip", 3],
      ["Escaped Grayback", 3],
      ["Ferrous Forerunner", 3],
      ["Kai'Sa, Survivor", 3],
      ["Realm of Death", 3],
      ["Rift Herald", 3],
      ["Sacrifice", 3],
      ["Soaring Scout", 3],
      ["Darius, Trifarian", 2],
      ["Gem Jammer", 2],
      ["Harnessed Dragon", 2],
      ["Dockside Lock-Up", 1],
      ["Dunebreaker", 1],
      ["Lost to the Sands", 1],
      ["Shady Spectacles", 1],
      ["Undying Legion", 1],
      ["Vi, Peacekeeper", 1],
    ],
    sideboard: [],
  },
  // Ziggs, added 2026-10-16, fifth Radiance First 40. Source of truth is the
  // MAIN BOARD autodeck plate on screen in Output 1 of the 10-14 recording
  // (`video review/10-14 F40 Ziggs/`, plate at 18:07 of the source, grabbed
  // full resolution as work/assets/plate_main_1087.png), read card by card; no
  // decklist txt and no script doc exist for this episode. Runes read off the
  // plate footer: 8 Fury, 4 Chaos. The host's own counts agree where he gives
  // them: Falling Star "the full three of", one copy each of Piercing Light and
  // Hexplosive Minefield. The MAYBE BOARD plate (23:08) shows ten singles,
  // carried as maybeboard copy in first40.ts rather than as a sideboard.
  {
    slug: "f40-ziggs",
    name: "Ziggs",
    legend: "Ziggs, Hexplosives Expert",
    champion: "Ziggs, Explosive",
    battlefields: ["Void Gate", "Forbidding Waste", "Rakelstake"],
    runes: [
      ["Fury", 8],
      ["Chaos", 4],
    ],
    main: [
      ["Amateur Demolitionist", 3],
      ["Bilgewater Tracker", 3],
      ["Detonate", 3],
      ["Falling Star", 3],
      ["Pack of Wonders", 3],
      ["Seal of Rage", 3],
      ["Shimmering Swimmer", 3],
      ["Treasure Trove", 3],
      ["Acceptable Losses", 2],
      ["Bewitching Spirit", 2],
      ["Ekko, Revolutionary", 2],
      ["Runeblade Anvil", 2],
      ["The List", 2],
      ["Detonation Amplifier", 1],
      ["Hexplosive Minefield", 1],
      ["Morgana, Vindictive", 1],
      ["Piercing Light", 1],
      ["Satchel Charge", 1],
    ],
    sideboard: [],
  },
  // Orianna, added 2026-10-16, sixth Radiance First 40. Source of truth is the
  // MAIN BOARD autodeck plate on screen in Output 1 of the 10-16 3:53 PM
  // recording (`video review/10-16 F40 Orianna/`, plate at 23:00 of the source,
  // grabbed full resolution as work/assets/plate_1380.png), read card by card
  // into DECKLIST.txt beside it; no script doc exists for this episode. Runes
  // read off the plate footer: 8 Calm, 4 Mind. The host's own counts agree where
  // he gives them: Defy, Discipline and Stupefy at three each (24:10), one Helm
  // of Suppression (23:47). The MAYBE BOARD plate (25:00) shows ten singles,
  // carried as maybeboard copy in first40.ts rather than as a sideboard.
  {
    slug: "f40-orianna",
    name: "Orianna",
    legend: "Orianna, Lady of Clockwork",
    champion: "Orianna, Exquisite",
    battlefields: ["Ornn's Forge", "Forge of the Fluft", "Veiled Temple"],
    runes: [
      ["Calm", 8],
      ["Mind", 4],
    ],
    main: [
      ["Astral Heron", 3],
      ["Battle Preparations", 3],
      ["Cloth Armor", 3],
      ["Defy", 3],
      ["Discipline", 3],
      ["Patched Porobot", 3],
      ["Stupefy", 3],
      ["The Ball", 3],
      ["Back Off", 2],
      ["Brutalizer", 2],
      ["Command: Attack", 2],
      ["Frigid Jewel", 2],
      ["Mask of Foresight", 2],
      ["Sterak's Gage", 2],
      ["Zhonya's Hourglass", 2],
      ["Helm of Suppression", 1],
    ],
    sideboard: [],
  },
  // K'Sante, added 2026-10-17, seventh Radiance First 40. Source of truth is the
  // MAIN BOARD autodeck plate on screen in Output 1 of the 10-17 4:44 PM
  // recording (`video review/10-17 F40 KSante/`, plate at 15:00 of the source,
  // grabbed full resolution as work/plate_900.png), read card by card into
  // DECKLIST.txt beside it; no script doc exists for this episode. Runes read
  // off the plate footer: 6 Calm, 6 Body. The host's own counts agree where he
  // gives them: one each of Onslaught, Back Off and Punch First (14:59 to
  // 15:30), Nidalee trimmed from three (14:27). The MAYBE BOARD plate (23:00,
  // work/plate_1380.png) shows ten singles, carried as maybeboard copy in
  // first40.ts rather than as a sideboard.
  {
    slug: "f40-ksante",
    name: "K'Sante",
    legend: "K'Sante, Pride of Nazumah",
    champion: "K'Sante, Dauntless",
    battlefields: ["Amateur Recital", "Grove of the God-Willow", "Kinkou Temple"],
    runes: [
      ["Calm", 6],
      ["Body", 6],
    ],
    main: [
      ["Block", 3],
      ["Defy", 3],
      ["Discipline", 3],
      ["Irresistible Faefolk", 3],
      ["Mutated Mouser", 3],
      ["Nazuman Ntofo", 3],
      ["Ntofo Strikes", 3],
      ["Armored Tusker", 2],
      ["Charm", 2],
      ["First Mate", 2],
      ["Nidalee, Cat Form", 2],
      ["Scuttle Crab", 2],
      ["Stoic Ferryman", 2],
      ["Towering Combatant", 2],
      ["Back Off", 1],
      ["Blitzcrank, Impassive", 1],
      ["Onslaught", 1],
      ["Punch First", 1],
    ],
    sideboard: [],
  },
];
