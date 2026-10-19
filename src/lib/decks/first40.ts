// The written half of a First 40 carousel, condensed from the show's own
// scripts in `video review/7-31 F40 Instagram/RESOURCES/First 40 - <Name>.pdf`.
//
// The section spine here IS the script's spine — hook, three strengths, two
// weaknesses, the three battlefields and their roles, core cards, the rest of
// the deck, maybeboard, community question — so the carousel and the video make
// the same argument in the same order.
//
// The copy is CONDENSED, not rewritten: every claim traces to a line in the
// script, in the script's own voice. Where a script omitted a section (Zed and
// Kennen have no community question; Akali's hook line was left unfinished),
// the field is null and the slide degrades rather than inventing one — except
// where marked `NEEDS APPROVAL`, which flags copy written to fill a gap.

export interface F40Point {
  title: string;
  body: string;
}

export interface F40Battlefield {
  card: string;
  /** "Blind Battlefield" / "Going Second" / "Going First". */
  role: string;
  body: string;
}

export interface F40Group {
  title: string;
  /** Cards to show art for, in order. */
  cards: string[];
  body: string;
}

/**
 * Where the legend's cut-out sits on the cover.
 *
 * The art is a full-body transparent PNG from `public/legends/` (thousands of
 * pixels square, one per legend), composited between the cover's background
 * and foreground plates. Placement is per-deck because the cut-outs are tight
 * to their own bounding boxes and the characters are posed differently: Akali
 * leaps horizontally, Ambessa stands tall, so no single box frames them all.
 *
 * The framing is a PORTRAIT: the head fills roughly the top 40% of the canvas
 * and the body bleeds off every edge, matching the reference cover. Derived per
 * deck rather than eyeballed — measure the head's height as a fraction of the
 * PNG, scale so it lands at ~38% of 1350px, then offset so the face centre sits
 * at (50%, 27%) of the canvas. That is why `height` runs into the hundreds of
 * percent and the offsets are large and negative.
 */
export interface F40Cover {
  /** Filename under public/legends. */
  file: string;
  height: string;
  left: string;
  top: string;
  /**
   * Mirror the cut-out horizontally.
   *
   * The series convention is that the legend faces INTO the empty right half of
   * the cover, where the name and hook sit below. Most cut-outs already do;
   * Nasus faces left, so his is flipped. `cover_crop.py --flip` mirrors the
   * measured head box before the offset arithmetic, so `left` here is already
   * correct for the flipped image.
   */
  flip?: boolean;
}

/**
 * The at-a-glance identity board (slide 2).
 *
 * Replaces a 107-word wall of prose that measured worst-in-class: 17 likes
 * against the cover's 57, and the slide Jupeson named. A cold viewer needs to
 * know what kind of deck this is in about a second, so this is the only place
 * in the carousel written as fragments rather than sentences. The long-form
 * strengths still exist below and now feed the caption.
 */
export interface F40Identity {
  /** Two words at most: "AGGRO SWARM", "LATE-GAME VALUE". */
  archetype: string;
  /** How hard it is to pilot well. */
  difficulty: "Easy" | "Medium" | "Tricky";
  /** Three strengths as 4-to-6-word phrases. No card names without art. */
  short: [string, string, string];
  /**
   * Overrides the SPEED stat, which otherwise derives from the main deck's mean
   * energy cost.
   *
   * Leave it unset by default: the derived value cannot drift from the
   * decklist, and that is the point. Set it only where the curve genuinely lies
   * about how the deck plays. Renekton is the case it exists for: a 3.6 mean
   * reads Slow, while the Legend's whole gimmick is cheating those six-drops
   * out on turn 2.
   */
  speed?: "Fast" | "Steady" | "Slow";
}

export interface First40Content {
  slug: string;
  /** The at-a-glance board that opens the carousel body. */
  identity: F40Identity;
  /** Legend's epithet — "Master of Shadows". The name comes from the decklist. */
  epithet: string;
  /** Where the legend cut-out sits on the cover. */
  cover: F40Cover;
  /**
   * One-sentence hook, straight off the top of the script. Null when the script
   * never wrote one.
   */
  hook: string | null;
  /** True when `hook` was written here rather than taken from the script. */
  hookNeedsApproval?: boolean;
  strengths: F40Point[];
  weaknesses: F40Point[];
  battlefields: F40Battlefield[];
  core: F40Group[];
  deck: F40Group[];
  maybeboard: { card: string; body: string }[];
  /** The script's closing question to the audience. Null when it wrote none. */
  question: string | null;
}

export const FIRST40: Record<string, First40Content> = {
  "f40-zed": {
    slug: "f40-zed",
    epithet: "Master of Shadows",
    identity: {
      archetype: "Aggro swarm",
      difficulty: "Easy",
      short: ["One card becomes two bodies", "Discarding is a benefit", "Refills itself from the trash"],
    },
    cover: { file: "Zed.png", height: "298%", left: "-142%", top: "-55%" },
    hook: "If you're looking to summon an infinite army of shadows, look no further. Vendetta brings us Zed, Master of Shadows.",
    strengths: [
      {
        title: "Very aggressive",
        body: "Zed hits fast and hits hard. Flooding the board puts up absurd amounts of might, and the deck has plenty of ways to overwhelm an opponent early and run away with the game.",
      },
      {
        title: "Generates card advantage",
        body: "Atypical for an aggro deck. Vendetta's trash synergy (flow, burn and recursion) means Last Rites, Undying Legion and the Legend keep playing cards from outside your hand. It never runs out of gas.",
      },
      {
        title: "High consistency",
        body: "Recursion plus Chaos filtering, from Traveling Merchant and Stacked Deck, makes the swarming plan achievable every game. The Zed player should always feel like they're in the driver's seat.",
      },
    ],
    weaknesses: [
      {
        title: "Somewhat linear",
        body: "Zed pushes might and races to 8 points. Plenty of gas, but little flexibility beyond throwing units at the problem.",
      },
      {
        title: "Weak at holding",
        body: "A large portion of your might comes from Assault, so it's tough to pivot when the matchup asks you to hold.",
      },
    ],
    battlefields: [
      {
        card: "Seat of Power",
        role: "Blind Battlefield",
        body: "Perfect for go-wide aggression: it rewards double conquering with card draw and keeps your hand healthy.",
      },
      {
        card: "Minefield",
        role: "Going Second",
        body: "Fills the trash so you find the value pieces: Undying Legion and Death Mark.",
      },
      {
        card: "Zaun Warrens",
        role: "Going First",
        body: "The replacement for Arena's Greatest. Extra discard and draw lands Seals and Flame Chompers on turn 2 with your champion, and once your hand is empty it's a second copy of your Legend ability.",
      },
    ],
    core: [
      {
        title: "Zed + Chompers + Seals",
        cards: ["Zed, From the Shadows", "Flame Chompers", "Seal of Rage"],
        body: "You usually don't run copies of a chosen champion, but Zed is the exception. He turns a card in hand into \"0 Energy: create a Shadow Clone\", pushing board control as early as turn 2. That's 8 might across two bodies, and with Seals and Flame Chompers you discard your hand productively while keeping the energy to recur from the trash.",
      },
      {
        title: "The recursion core",
        cards: ["Death Mark", "Undying Legion", "Last Rites", "Rek'Sai, Breacher"],
        body: "Death Mark, Undying Legion and Last Rites keep bodies coming back. Rek'Sai is deceptively powerful: giving Accelerate to units played from anywhere but hand works with Shadow Clones, with Undying Legion, and with anything Last Rites returns.",
      },
    ],
    deck: [
      {
        title: "The nine two-drops",
        cards: ["Traveling Merchant", "Shadow Order Disciple", "Gust Monk"],
        body: "Merchant and SOD enable the discard synergy and filter to what you need, with SOD doubling as 3 might on offense. Gust Monk is Cleave on a body that also turns on your Legend.",
      },
      {
        title: "Pushing might",
        cards: ["Noxus Hopeful", "Darius, Trifarian"],
        body: "Both work with how Seals activate Legion. Hopeful on turn 2 next to another two-drop is a massive amount of might, and Seal of Rage into Darius sneaks in a 7 might unit your opponent never sees coming.",
      },
      {
        title: "More filtering",
        cards: ["Stacked Deck"],
        body: "Some pieces are irreplaceable in what they do (Last Rites, Rek'Sai, Seals), so extra ways to improve consistency are always a boon.",
      },
      {
        title: "Pump and removal",
        cards: ["Cleave", "Falling Star"],
        body: "The deck's only pump and removal, and both make the cut on raw efficiency. Cleave pushes 3 might on offense for 1 energy; Falling Star's 6 damage for 2 energy is devastating to their development.",
      },
      {
        title: "Mobility, used sparingly",
        cards: ["Flash", "Ride the Wind"],
        body: "These preserve might. Spells should be rare in this shell, because you want to empty your hand and push might, so keeping the spell count low means your hand never clogs.",
      },
    ],
    maybeboard: [
      {
        card: "Rhasa the Sunderer",
        body: "The king of cards for trash decks, but Zed wants to go very aggressive very fast and Rhasa needs time to come online.",
      },
      {
        card: "Endless Riches",
        body: "One of my favourite cards from the new set, a giga Progress Day for an aggressive deck, but better suited to a shell that doesn't already have this much recursion.",
      },
    ],
    question: null,
  },

  "f40-akali": {
    slug: "f40-akali",
    epithet: "Rogue Assassin",
    identity: {
      archetype: "Tempo tricks",
      difficulty: "Tricky",
      short: ["Moving draws you cards", "Calm that can finally attack", "Ambushes out of nowhere"],
    },
    cover: { file: "Akali.png", height: "354%", left: "-216%", top: "-63%" },
    // NEEDS APPROVAL — the script's hook line was left unfinished (it reads
    // only "[One Sentence Hook + Player Profile] Riftbound"). Written from the
    // strengths section; swap in the real line before publishing.
    hook: "Akali, Rogue Assassin turns movement into everything you need: cards, energy and might. She is also the proof that Calm can finally swing in.",
    hookNeedsApproval: true,
    strengths: [
      {
        title: "Immense movement-based value",
        body: "If you thought Stellacorn Herder was good in Irelia, this is an extra draw every turn, and more with the empowered Legend. Jhin, Murderous Artist funds the energy and power to play it all while keeping your rune count high.",
      },
      {
        title: "Powerful offense",
        body: "Calm historically struggles with swinging in. Akali is the exception because she brings Fury as the paired domain. With Calm's staple pump spells and Defy as backup, you take control of battlefields easily.",
      },
      {
        title: "Tricky gameplay",
        body: "With so many movement options, Akali exploits ambush units and attack triggers in ways other decks can't. Rengar, Pouncing and Twilight Reveler are particularly surprising for opponents.",
      },
    ],
    weaknesses: [
      {
        title: "Struggles to push might",
        body: "Your units aren't large by themselves, generally topping out around 4 might on defense, so gear and pump spells have to bolster them.",
      },
      {
        title: "Weak at holding",
        body: "Swinging in is easy because of how the Legend interacts with units like your chosen champion, but you don't have those options on defense.",
      },
    ],
    battlefields: [
      {
        card: "Star Spring",
        role: "Blind Battlefield",
        body: "Extra options to generate value from Stellacorn and Jhin, on top of being a great battlefield to pivot them out of dangerous holding positions.",
      },
      {
        card: "Back-Alley Bar",
        role: "Going Second",
        body: "Turns our mobility into might, and it's a battlefield very few other decks can abuse the way Akali can.",
      },
      {
        card: "Targon's Peak",
        role: "Going First",
        body: "The combat tricks let this battlefield bolster our otherwise weak defense, and the extra energy for our opponent doesn't mean as much when Akali has so many ways to take it.",
      },
    ],
    core: [
      {
        title: "The crux of the deck",
        cards: ["Akali, Silent", "Jhin, Murderous Artist", "Stellacorn Herder"],
        body: "These three units form the crux of the deck, all of them turning our movement into the key resources the deck can leverage: might, energy and cards.",
      },
      {
        title: "The gear",
        cards: ["Mask of Foresight", "Long Sword", "Sterak's Gage"],
        body: "Might, especially on defense, is what this deck needs, and the gear supplements it nicely. They provide might on our opponent's turn as well as ours, and all reach the break points that win crucial mid-to-late battles.",
      },
    ],
    deck: [
      {
        title: "The two-drops",
        cards: ["Scuttle Crab", "Mournful Witness"],
        body: "These dictate how we approach the game. Crab contributes no might but sets up powerful mid-game plays, while Mournful Witness is often a 2 energy 4 might unit that contests the early game.",
      },
      {
        title: "Ambush",
        cards: ["Inferna", "Rengar, Pouncing", "Twilight Reveler"],
        body: "One of Akali's most powerful plays is sending in weaker units like Crab and Witness, then using them to ambush in something bigger. Inferna and Rengar crash in with Assault, and Twilight Reveler's attack trigger works with the Legend to ready a unit you played that turn.",
      },
      {
        title: "Removal",
        cards: ["Charm", "Falling Star"],
        body: "Power-hungry spells interact nicely with Jhin, since they're heavily discounted. Base removal is impactful too, because leaving their base in disrepair stops them sieging on the turn our units are vulnerable.",
      },
      {
        title: "The last piece of mobility",
        cards: ["Shuriken Flip"],
        body: "Alongside enabling our mobility, the flow cost means we can often make powerful midgame plays that wipe both battlefields while still pulling our important units out and keeping them safe.",
      },
      {
        title: "Calm staples",
        cards: ["Discipline", "En Garde", "Defy"],
        body: "Efficient, flexible spells that give might on offense or defense to supplement the gear. And Defy is Defy: one of the best cards in the game, and for Akali it makes decks nearly impossible to hold against.",
      },
    ],
    maybeboard: [
      {
        card: "Ferrous Forerunner",
        body: "Potential as a sideboard card, since it bolsters Akali's hold and the might issue, but it's kind of just a stat stick. Often that's enough, though more synergistic units provide more than numbers.",
      },
      {
        card: "Kai'Sa, Survivor",
        body: "A potential alternative to Stellacorn Herder, since 4 might is often relevant and her conquer effect does similar work. She just doesn't interact well enough with our mobility and tricks, and Stellacorn is more budget friendly.",
      },
    ],
    question:
      "With one of the most mechanically in-depth champions in League arriving as a Legend, Akali the Rogue Assassin is true to her kit both on and off the Rift. With all the mobility and tricks the first Fury and Calm deck brings, what spice are you looking to include in your Akali deck?",
  },

  "f40-ambessa": {
    slug: "f40-ambessa",
    epithet: "Matriarch of War",
    identity: {
      archetype: "Midrange power",
      difficulty: "Medium",
      short: ["Empower one, empower everything", "Ready units for extra swings", "Pushes the most raw might"],
    },
    cover: { file: "Ambessa.png", height: "560%", left: "-169%", top: "-139%" },
    hook: "If you value strength and power, then Ambessa, Matriarch of War is the Legend for you.",
    strengths: [
      {
        title: "Explosive gameplay",
        body: "Accelerating out units was always a subtheme of Body, but Ambessa's Legend embraces it and lets you send powerful units at your opponent before they know what hit them.",
      },
      {
        title: "Gas, gas, gas",
        body: "Empower is a core mechanic here, which means a lot of gas over the long run, because each empower unit does double duty as an early-to-mid play while scaling late as a sink for energy and power.",
      },
      {
        title: "Pushes a lot of might",
        body: "Might is often right when battlefield fights come down to a clash of numbers. Body offers the most powerful ways to push it, Punch First especially, with empower adding more, and Order's kill effects cover even the tallest walls.",
      },
    ],
    weaknesses: [
      {
        title: "Resource hungry",
        body: "A lot of the premium units and spells cost power, and empowering often costs power too. Combined with the Legend, you won't have a large rune count any time soon.",
      },
      {
        title: "Little to no draw",
        body: "The deck has plenty of gas but no draw, filtering or card selection, so finding the specific card you need is difficult.",
      },
    ],
    battlefields: [
      {
        card: "Risen Altar",
        role: "Blind Battlefield",
        body: "A unilateral benefit, since most decks don't run empower to this density. It generates card and might advantage by powering up the units already on board.",
      },
      {
        card: "Treasure Hoard",
        role: "Going Second",
        body: "Shores up the hefty power costs. It's hard for an opponent going first to spare the extra energy, but easy for us to curve a 3-drop into 4-drop Ambessa and create a gold on the second turn.",
      },
      {
        card: "Zaun Warrens",
        role: "Going First",
        body: "Covers another weakness: the lack of filtering. Other draw options exist, but Zaun Warrens has no hoops to jump through, which matters when our pieces are redundant and we want to find sideboard cards.",
      },
    ],
    core: [
      {
        title: "The empower core",
        cards: ["Kayle, Justified", "Ambessa, The Wolf", "Solari Sunhawk", "Legion Marauder"],
        body: "The bread and butter. Legion Marauder is an on-rate 2-drop with an empower cost cheap enough to always turn on the Legend, and Ambessa, The Wolf as chosen champ is consistent, resilient to removal and a 7 might threat. Kayle and Solari Sunhawk are midrange beaters.",
      },
      {
        title: "The top end",
        cards: ["Rengar, Trophy Hunter", "Yone, Blademaster", "Gangplank, Naval"],
        body: "Large, impactful, and excellent targets for our ready effects. Rengar arrives with 6 might accelerated for 5 energy, Gangplank turns resilient once empowered, and Yone punishes opponents for avoiding combat.",
      },
    ],
    deck: [
      {
        title: "The other two-drops",
        cards: ["Honest Broker", "Noxian Emissary"],
        body: "Honest Broker funds our hefty power costs while being a 2 might unit. Noxian Emissary is another empower unit, especially good on the Risen Altar game, and it generically provides value through the number of bodies it produces.",
      },
      {
        title: "A very unique unit",
        cards: ["Profiteer"],
        body: "An on-rate 4-for-4 with extra utility: it cheats out extra empowerments by transferring cheap ones, like Legion Marauder's, onto the more expensive units in the deck.",
      },
      {
        title: "Removal",
        cards: ["Sabotage", "Public Execution", "Hidden Blade", "Rampage"],
        body: "Sabotage is a cheap way to gain hand knowledge and limit their options. Public Execution is backline removal we can Flow back late. Hidden Blade is the silver bullet for the rare unit with too much might to deal with otherwise.",
      },
      {
        title: "Generating might",
        cards: ["Punch First", "Onslaught", "Guttural Roar"],
        body: "Body has the best ways to generate might, and these let us punch into any battlefield we want. Punch First is an all-star for the pressure it represents at 1 energy. Onslaught is a 1-of, offense only, but no power cost and it flows from the trash. Guttural Roar is often 4 might for 2 energy and no power.",
      },
    ],
    maybeboard: [
      {
        card: "Irresistible Faefolk",
        body: "Another two-drop worth considering. The current roster values efficiency and on-rate might, but Faefolk's utility fits a more removal-heavy shell.",
      },
      {
        card: "Challenge",
        body: "Removal is extremely good in this game and Challenge has historically been very good in Body. Rampage currently replaces it for the lower power cost and flexibility, but Challenge is worth it in refined lists where the 1 energy matters.",
      },
    ],
    question:
      "So much power has been seen from Legends able to generate huge amounts of might and out-manoeuvre their opponents. Ambessa is looking to be one of the most powerful decks in Vendetta, so what are you most excited for when it comes to building the Matriarch of War?",
  },

  "f40-kennen": {
    slug: "f40-kennen",
    epithet: "Heart of the Tempest",
    identity: {
      archetype: "Late-game value",
      difficulty: "Tricky",
      short: ["Your trash is a resource", "The big threat gets cheaper", "Loops the same threat forever"],
    },
    cover: { file: "Kennen.png", height: "233%", left: "-178%", top: "-21%" },
    hook: "Here comes the storm. If you missed Miracle in Spiritforged, it's back and better than ever with Kennen, Heart of the Tempest.",
    strengths: [
      {
        title: "Value on value on value",
        body: "If this deck reaches the mid-game in one piece there's not much an opponent can do once the Rhasa engine starts turning. Combine that with recursion through flow and Fizz, Trickster and they're often just locked out of the game.",
      },
      {
        title: "Incredibly consistent",
        body: "An improved Stacked Deck as a signature spell, alongside Fizz and filtering battlefields, means the deck finds the exact pieces it needs.",
      },
      {
        title: "Unique Miracle gameplay",
        body: "Miracle hasn't been in the game since the ban of Called Shot, but with all of Vendetta's support for trash synergy this deck takes advantage of it better than any other.",
      },
    ],
    weaknesses: [
      {
        title: "Slow to get going",
        body: "Because the deck is focused on Rhasa the Sunderer and other trash synergies, it gives up the early game to make sure those synergies are online going into turns 3 and 4.",
      },
      {
        title: "Very few tricks",
        body: "Besides the Legend there aren't many ways to augment might in combat. The tricks are mainly mobility and bounce spells, with no real way to push might early.",
      },
    ],
    battlefields: [
      {
        card: "Zaun Warrens",
        role: "Blind Battlefield",
        body: "Extra filtering alongside a way to fill the trash makes this perfect going into the game pre-sideboard. It also supports the one-ofs and two-ofs this deck carries.",
      },
      {
        card: "Minefield",
        role: "Going Second",
        body: "Burning cards into the trash is an effect few decks can use, but filling the trash for Rhasa and enabling Flow, Fizz and Rites makes this a no-brainer.",
      },
      {
        card: "The Candlelit Sanctum",
        role: "Going First",
        body: "Unlike Minefield, Candlelit's effect is powerful for any deck, so Kennen wants first dibs. It fixes hands going into the third turn and is an extra way to enable Nocturne.",
      },
    ],
    core: [
      {
        title: "The engine",
        cards: ["Rhasa the Sunderer", "Last Rites", "Fizz, Trickster", "Kennen, Storm of Shuriken"],
        body: "Rhasa is THE card this deck is trying to abuse. Once the trash is full, Kennen starts pushing out absurd amounts of might. Clearing the Rhasas is a monumental task when the deck runs Last Rites to loop them. Fizz and Kennen, Storm of Shuriken recur spells, turning a full trash into a toolbox of whatever the deck needs.",
      },
      {
        title: "The fuel",
        cards: ["Lightning Rush", "Seal of Discord", "Stacked Deck"],
        body: "If the core cards were the engine, this is the fuel. Stacked Deck and Lightning Rush are efficient ways to find core pieces, and Lightning Rush does double duty: cast naturally from the trash, and better at filling it than any other card in the game. The engine is power hungry for Chaos, so Seals of Discord are the backbone.",
      },
    ],
    deck: [
      {
        title: "Only six two-drops",
        cards: ["Traveling Merchant", "Shadow Order Disciple"],
        body: "The deck forfeits early-game consistency to make its plays in the mid-game. Both work double time, filling the trash while being early units that contest the board and carry Last Rites well.",
      },
      {
        title: "The most unique unit here",
        cards: ["Nocturne, Horrifying"],
        body: "There are so many \"look at the top cards\" effects that the deck finds him easily. 4 Might and Ganking for 0 Energy is an incredible way to cheat early tempo, and since the deck already runs Seals to fund Rhasas and spells, there's little deramp from playing him out.",
      },
      {
        title: "Might now, hold later",
        cards: ["Vex, Apathetic", "Atakhan"],
        body: "Vex pushes might early, but her real strength is enabling a late hold once the deck starts pumping out Rhasas and bounce effects that neutralize the opponent's chances of conquering back. Atakhan is another 0 energy unit off Rhasas, for when 6 might vanilla just doesn't cut it.",
      },
      {
        title: "Mobility",
        cards: ["Ride the Wind", "Flash"],
        body: "Rhasas at face value are simply 6 might units that lack Ganking, so these unlock the mobility that secures the midgame if the deck is forced to hold on one field.",
      },
      {
        title: "The removal package",
        cards: ["Star-Crossed", "Wind and Ghosts", "Salvage", "Hidden Blade"],
        body: "All of these are low cost, which lets Fizz replay them. Being able to freely toss the spells the deck doesn't need means it can reach the important ones at a whim.",
      },
    ],
    maybeboard: [
      {
        card: "Baited Hook",
        body: "There are Kennen variants that run Baited Hook as a value engine, but that's a much more high-rolly build that relies less on Rhasas and Last Rites. It acts almost like an Aurora deck using the Hook to play out Soul Gorgers and Harnessed Dragons.",
      },
      {
        card: "Tail-Cloaked Matriarch",
        body: "The lesser-known swarm variant. It still has room in many lists as extra ways to replay our chosen champion or Fizz, but it's best in decks relying on a full early-to-midgame strategy with units like Vanguard Captain to push out might.",
      },
    ],
    question: null,
  },

  "f40-nasus": {
    slug: "f40-nasus",
    epithet: "Curator of the Sands",
    identity: {
      archetype: "Midrange ramp",
      difficulty: "Medium",
      short: ["Unrivaled after turn four", "Every draw is live", "Cards punch above their cost"],
    },
    // cover_crop.py --face 0.24 0.20 0.43 0.37 --head-fraction 0.56 --flip
    // Flipped because the cut-out faces left and the series has the legend
    // looking into the empty right half, where the name and hook sit.
    cover: { file: "Nasus.png", height: "329%", left: "-134%", top: "-68%", flip: true },
    // The recorded cold open, not the docx's written hook. The video opens on
    // the tournament result and frames the whole piece as Lao Wan's top-4 list
    // rather than a house brew, which the docx never mentions.
    hook: "Nasus made top four at our CN versus the World tournament. This is the list Lao Wan got there with, and the ramp deck that finally makes it to the late game.",
    strengths: [
      {
        title: "Unparalleled late-game",
        body: "Unless your name is Dazzling Aurora, Nasus has no rivals once the game makes it past turn 4. The list runs a huge number of bombs that impact the game the moment they land, and every one of them makes winning an uphill climb for the opponent.",
      },
      {
        title: "Consistent",
        body: "A slow midrange deck playing one big card a turn, with enough draw to find them, means you run nearly the same game plan every single game. Getting to the end game is rarely the question. Getting there unscathed is.",
      },
      {
        title: "You get to be greedy",
        body: "Because the Legend rebates runes on your expensive turns, you still get to cast your cheap spells afterwards. That rebate is what lets the deck load up on high-end threats where another deck would have to pick and choose.",
      },
    ],
    weaknesses: [
      {
        title: "Needs time to scale",
        body: "Decks that score very quickly, especially ones with high-tempo bounce effects, can be a real problem. Being in Calm gives you good tools to fight back, but if they land enough units to genuinely contest your might totals, things get difficult fast.",
      },
      {
        title: "Lackluster Legend package",
        body: "The Legend ability was underrated early and has proven strong, and the signature spell is good in a vacuum though it struggles in multiples. It is the champions that let the package down: the blue one is not really worth playing, and the green one is slow and vulnerable for what it costs.",
      },
    ],
    battlefields: [
      {
        card: "Altar of Blood",
        role: "Blind Battlefield",
        body: "Once the large units are out in force, backbreaking for the opponent: the best and strongest unit lives whenever this battlefield is contested, and the triple power cost is easy to bite with this much mana to spare in the late game.",
      },
      {
        card: "The Papertree",
        role: "Going Second",
        body: "Extra runes and ramp are always nice for a deck that uses mana more efficiently than its opponents. Holding here is painful for them at every stage of the game, but they're forced to if they want to keep scoring before Nasus takes over.",
      },
      {
        card: "Sunken Temple",
        role: "Going First",
        body: "With so much of the top end Mighty, this battlefield turns developing those units into cards to back them up. An extra draw or two in the late game makes all the difference.",
      },
    ],
    core: [
      {
        title: "The seven-drops",
        cards: ["Thousand-Tailed Watcher", "Tasty Faefolk", "Astral Heron"],
        body: "The cards that turn on the Legend. Watcher and Faefolk both Accelerate, which is how you get back on board in the late game if you have fallen behind. Astral Heron is an absolute house and one of the best cards out of Vendetta: while it is at a battlefield your second card each turn costs 2 energy and 2 runes less, and that is every turn, not just yours.",
      },
      {
        title: "Ramp and value",
        cards: ["Retreat", "Find Your Center", "Premonition"],
        body: "Find Your Center is the bread and butter for ramping. Retreat is the flexible one: cheap runes, but also a way to pick an early unit back up and cash its enter-play draw a second time. Premonition has been bad in the past and Astral Heron unlocked it. Heron onto a battlefield, ready two runes, then Premonition for a single power is the line that refills your hand for free.",
      },
    ],
    deck: [
      {
        // Not "the two-drops": Steel Paws costs 1. Cas calls them the early
        // drops and that is also the only accurate name for the group.
        title: "The early drops",
        cards: ["Steel Paws", "Scuttle Crab", "Clockwork Keeper"],
        body: "These prioritize card advantage over early impact, because Nasus is not really contesting those turns. Retreat re-uses Crab, or Clockwork Keeper in a pinch. Steel Paws is the clever one: its Empower costs 7, so it triggers Curator of the Sands late, and an early 0-might body turns into a +7 Deflect unit instead of a dead draw.",
      },
      {
        title: "The chosen champion",
        cards: ["Nasus, Ascended"],
        body: "Not the most impactful unit next to Heron or Watcher, but Deflect 2 makes him a menace to remove, and Discipline and Zhonya's Hourglass keep him alive on top of that. The real reason he is here: once you are knocking on the door, empowering him means you go from 6 points to 8 by conquering a single battlefield, so your opponent cannot just double hold.",
      },
      {
        title: "The spell package",
        cards: ["Defy", "Stupefy", "Discipline", "Emperor's Divide"],
        body: "Defy, Stupefy and Discipline are the classic Calm and Mind staples you would run in any deck in these domains. Emperor's Divide is the unexpected one: big units force opponents to swing for the fences, so you bait the resources out, move your units home in response, and win the crack back once their spells have timed out.",
      },
      {
        title: "The removal suite",
        cards: ["Charm", "Bellows Breath", "Siphoning Strike"],
        body: "Not many slots given to removal, though the metagame can argue for more. Charm drags a backline unit out to be eaten by something bigger. Bellows Breath combos with Watcher to clear a board of small units, which is how you answer a deck like Zed. Siphoning Strike handles the genuinely big ones, and 4 damage is a solid breakpoint, but it clunks in multiples so it stays a single copy.",
      },
      {
        title: "Protection and answers",
        cards: ["Zhonya's Hourglass", "Disarming Rake", "Crumbling Sands"],
        body: "Zhonya's keeps your expensive units alive, and being Hidden it plays beautifully with Astral Heron: a card played from Hidden still triggers the discount, so you untap into several defensive spells. Disarming Rake is the main-deck gear hate on a body, and Crumbling Sands punishes the second spell in a turn for a single energy.",
      },
    ],
    // Not a maybeboard: this deck is a tournament list and carries a real
    // sideboard, which Cas says explicitly on camera ("we usually would do a
    // maybe board but instead we have a full sideboard for this deck"). The
    // docx's maybeboard (Sprite Burst, Guardian of Knowledge) was written for
    // the generic brew this piece was going to be before it became Lao Wan's
    // list, and Sprite Burst appears nowhere in the recorded video. These two
    // are the sideboard cards Cas actually reasons about; the rest of the
    // sideboard is second copies of the main-deck removal.
    maybeboard: [
      {
        card: "Helm of Suppression",
        body: "The spell hate, and it is nasty out of the sideboard. Going in, your opponent has only seen Zhonya's Hourglass, and Zhonya's is hard to answer anyway because it is usually played from Hidden. So they often bring no gear hate at all, and then the Helm lands and the heavy spell decks simply cannot function.",
      },
      {
        card: "Decree of Insight",
        body: "Brought in for Master Yi and the other Body decks. Partly just respect for how powerful the Decree spells are, and partly because this list had the spare sideboard slots to afford it.",
      },
    ],
    question:
      "Lao Wan took this list to top four. Now show us what you would change.",
  },

  // Renekton's copy is condensed from the RECORDING, not the docx. The doc is
  // an earlier draft that the recording reverses on its central claim (the doc
  // lists "High Agency" as a strength; on camera the first weakness is "very
  // low agency"), and the doc's weaknesses section was never written at all.
  // Transcript: RESOURCES/Renekton/transcripts/MultiCorder7 ... 11-53-30 AM
  // ... .txt, produced with scripts/shorts/transcribe.ts.
  "f40-renekton": {
    slug: "f40-renekton",
    epithet: "Butcher of the Sands",
    identity: {
      archetype: "Turbo aggro",
      // "Very difficult rune management ... creates a pretty difficult
      // gameplay loop" is weakness two in the recording.
      difficulty: "Tricky",
      // Overridden (owner-directed 2026-08-05). The 3.6 mean energy cost derives
      // to "Slow", which is exactly backwards for this deck: the expensive curve
      // is the point, and the Legend pays for it a turn or two early. The
      // recording opens on not wanting "to wait as many turns".
      speed: "Fast",
      short: ["Trades runes for raw tempo", "Six-drops on turn two", "Ambush units double as tricks"],
    },
    // cover_crop.py --face 0.60 0.12 0.89 0.44 --head-fraction 0.40
    cover: { file: "Renekton.png", height: "125%", left: "-99%", top: "-9%" },
    hook: "You like playing big boys but don't want to wait as many turns to do so? Jump in with Renekton, Butcher of the Sands.",
    strengths: [
      {
        title: "Very aggressive",
        body: "You can essentially cheat out energy early: a Ferrous Forerunner on the board a turn ahead, or a two-drop and a Noxus Hopeful out as early as turn 1 to look for a double conquer. There are a lot of ways to cheat bigger units onto the board earlier than you're supposed to, and that makes those threats very difficult to deal with.",
      },
      {
        title: "Very proactive gameplay",
        body: "Renekton is constantly tapping out and jamming big units onto the board. It goes hand in hand with the aggression: you always have big threats coming, but you are tapping out to do so, which makes it a strength and a weakness in the same breath.",
      },
      {
        title: "Quality and consistency",
        body: "The deck runs a lot of redundant big units, because the Legend ability is entirely about units: it can't pay for spells. So instead of spells you play more units, some with ambush as your combat tricks, and you'll be putting a strong unit on the board pretty much every turn.",
      },
    ],
    // The recording's weaknesses, which the docx never wrote. The third doubles
    // as the reason this build is the ambush build.
    weaknesses: [
      {
        title: "Very low agency",
        body: "The flip side of the proactive plan: you're tapping out and running low on runes, so you rarely have spells to hold up, and you're at the whim of your opponent as to whether they can beat the game plan you've put forward.",
      },
      {
        title: "Difficult rune management",
        body: "The Legend burns or recycles two runes to make its energy, so setting up future turns is genuinely hard: deciding when to activate Renekton versus when to bank runes for a few turns is a difficult loop to manage.",
      },
      {
        title: "Still searching for an identity",
        body: "Vendetta wants him below four runes for payoffs, but lean too far into that and you don't have enough firepower or interaction. This build heads in the ambush direction instead, using Butcher of the Sands to make combat tricks out of units.",
      },
    ],
    battlefields: [
      {
        card: "Seat of Power",
        role: "Blind Battlefield",
        body: "There's not a lot of draw in the deck, and the plan is to double conquer repeatedly and then find a finisher, so Seat of Power is a great way to supplement that draw and find a little more help.",
      },
      {
        card: "Zaun Warrens",
        role: "Going Second",
        body: "A similar function: with an empty hand Zaun works as a straight draw, and the filtering finds the exact cards you need to try and finish the game.",
      },
      {
        card: "Startipped Peak",
        role: "Going First",
        body: "The deck is power hungry, and the extra rune each turn lets you burn runes with the Legend without fully deramping. The spicy part: Startipped channels its rune exhausted, and an exhausted rune still pays power costs, so it can pay for Renekton anyway. Not exactly one to one, but it's almost an extra rune the deck was never supposed to have.",
      },
    ],
    core: [
      {
        title: "The big three",
        cards: ["Ferrous Forerunner", "Rengar, Trophy Hunter", "Renekton, Rage Fueled"],
        body: "The units the Legend cheats out. Ferrous lands a turn ahead, though the power cost is a real one for this deck and it's weak into bounce effects. Rage Fueled has no power cost, so it comes down from four runes, or accelerates in at five to push over the top of any loose hold. And Trophy Hunter threatens offense and defense both: hold three open runes with Butcher available and opponents simply don't see him coming.",
      },
      {
        title: "Ambush as combat tricks",
        cards: ["Nidalee, Cat Form", "Rengar, Pouncing"],
        body: "Power costs are something this deck avoids wherever it can, and these are the exception because the impact is worth it. With Butcher paying the energy, a single open rune threatens either of them, and that optionality enables some cheeky offensive plays: an opponent defends light, and Rengar crashes in with assault.",
      },
    ],
    deck: [
      {
        title: "The two-drops",
        cards: ["Gem Jammer", "Irresistible Faefolk", "Pit Rookie"],
        body: "Gem Jammer is the standout: when you're cheating out big units, a cheap way to hand one ganking and move it across is quite powerful. Pit Rookie is one of the more efficient orange two-drops, and Faefolk cleans up threatening backline units. They don't need to win fights alone, not with what stands behind them.",
      },
      {
        title: "The fours",
        cards: ["Noxus Hopeful", "Oasis Raider", "Kai'Sa, Survivor"],
        body: "Hopeful discounts itself when you've played another card, landing beside a two-drop as early as turn 1 to look for a double conquer. Oasis Raider is always attacking as a 6 might unit, because you're always on fewer runes, and it picks up ganking when it holds. Kai'Sa supplements the draw and accelerates in to recover tempo.",
      },
      {
        title: "The weird inclusion",
        cards: ["Towering Pairofant"],
        body: "Never-used draft chaff that turns out quite effective here. Any unit dying this turn readies it, theirs included, so threatening one side lets the Pairofant enter ready on the other: 7 might with assault, playable from four runes with the Legend.",
      },
      {
        title: "The refill",
        cards: ["Dunebreaker"],
        body: "Renekton churns through his hand quickly with little draw to refill it, so Dunebreaker's ready condition is often online. Cheated out early, it's also more likely to get the hold trigger and draw 2 for the final push.",
      },
      {
        title: "The finisher",
        cards: ["Dominus"],
        body: "A 1-of for now, though two copies may end up right: it's strong but clunky to double-draw. Doubling a unit's might with a ready attached is the deck's best finisher, and the 4 energy is the hard part, because the Legend's energy can only pay for units.",
      },
      {
        title: "The removal",
        cards: ["Sabotage", "Rampage"],
        body: "Rampage handles removal, chosen over the power-hungry alternatives because power is the resource this deck can least spare. Sabotage matters more than it looks: on a game plan this proactive, knowing the opponent's hand informs every attack you make.",
      },
      {
        title: "The pump spell",
        cards: ["Grim Resolve"],
        body: "Chosen for the curve. The runes you hold up can become an ambush unit or, if you don't need the full might, a Grim Resolve instead, so you never deramp for nothing. An efficient +3 might that keeps the plan modular instead of all units.",
      },
    ],
    maybeboard: [
      {
        card: "Punch First",
        body: "Still one of the best cards in orange, but the double power cost wants a Renekton build that runs the orange Seals, and with this little draw the Seals never quite fit. Grim Resolve takes the slot because it sits in the curve so much better.",
      },
      {
        card: "Ruin Runner",
        body: "A sideboard card and a meta call. Into bounce-heavy spell decks it earns a slot, but Renekton has no way to grow its might, and a flat 5 is often not enough even against the decks it's aimed at.",
      },
      {
        card: "Renekton, Brute",
        body: "The chosen champion I didn't get enough testing time on, and one players should experiment with. He synergizes beautifully with the signature spell: pay one to make him a five, double it to ten, then ready him and gank over for both battlefields in one turn. If you run him, more copies of Dominus are warranted.",
      },
    ],
    // Two sentences, landing on the joke (owner-directed 2026-08-05). The
    // recording's closing runs four sentences and repeats the ask twice; the
    // Aurora line is the memorable beat, so it goes last and everything that
    // dilutes it goes.
    question:
      "Renekton is still hunting for an identity, so show us what you're brewing: Dragonstorm, this ambush build, or some scuffed Lucian clone. If it's Aurora, don't tell me, I don't care.",
  },

  // Mel's copy is condensed from the RECORDING, not a script doc: no
  // `First 40 - Mel` doc exists in RESOURCES. Transcript:
  // `video review/8-18 Mel FIrst 40/transcripts/First40 Mel-0-end.txt`.
  //
  // Like Nasus, this is a tournament list rather than a house brew (Twisted
  // TCG, 18th at Ottawa), so `maybeboard` carries the real sideboard plus the
  // three cards the episode argues about but does not run.
  // Jayce, 8-27 batch. Condensed from the EPISODE, not the script doc: where
  // the two disagree the video wins, and they disagree a lot. The doc's
  // going-first battlefield is Paper Tree (video: Dragon Roost, framed as a
  // go-second or blind field), and the doc builds core-card copy around
  // Singularity and Sumpworks Map, neither of which is in the list. The doc's
  // third strength is "Strongest Late Game of ANY Archetype"; on screen it
  // reads "of any archetype of Aurora", the narrower claim, and that is the
  // one used here.
  //
  // Battlefield roles come from the video alone and it supplies exactly one of
  // each. Sigil of the Storm is called the blind battlefield and Dragon Roost
  // "the perfect example of a go second battlefield", both explicitly. That
  // leaves Forgotten Monument going first, which is also what the video implies
  // by calling it the de facto replacement for Aspirant's Climb. The doc
  // instead labels Forgotten Monument going second and gives going first to
  // Paper Tree, a battlefield this build does not play.
  "f40-jayce": {
    slug: "f40-jayce",
    epithet: "Defender of Tomorrow",
    identity: {
      archetype: "Aurora combo",
      difficulty: "Tricky",
      short: [
        "Dazzling Aurora as early as turn two",
        "Blue removal no other Aurora gets",
        "Elder Dragons that never run out",
      ],
    },
    // cover_crop.py --face 0.375 0.185 0.475 0.325 --head-fraction 0.36
    cover: { file: "Jayce.png", height: "257%", left: "-113%", top: "-40%" },
    hook: "Aurora on turn two, not turn three.",
    strengths: [
      {
        title: "Incredible highroll potential",
        body: "Promising Future has each player look at the top five of their deck, pick one, and play it ignoring its energy cost. You are looking for Dazzling Aurora, and your opponent's free card is very unlikely to match it. Going second, or off an early Mobilize, that is Aurora on turn two.",
      },
      {
        title: "Removal heavy",
        body: "Access to blue is what separates this from the purple and orange Aurora decks. Bellows Breath, Sprite Burst, and Deadly Flourish out of the board all reach the backline in ways the purple version simply cannot, so it is far harder to push tempo through Jayce.",
      },
      {
        title: "The strongest late game of any Aurora",
        body: "The backline removal plus how efficiently this deck recycles Elder Dragons means it is very hard to beat once it is online. It also generates more energy than any Aurora deck before it, so it reaches numbers other builds never get to.",
      },
    ],
    weaknesses: [
      {
        title: "One dimensional and easy to target",
        body: "Gear hate hurts, and not just one piece of it. Destroying the Aurora is the obvious line, but the supporting gear matters too, so repeated and stacked gear hate is what actually beats this deck rather than a single answer.",
      },
      {
        title: "Non-games can happen",
        body: "True of any Aurora deck. You draw the wrong half, or you finally land the Aurora after missing all your ramp and it is destroyed immediately, or you draw all the dragons and no way to deploy them. This build is more consistent than Aurora has been, but the floor is still the floor.",
      },
    ],
    battlefields: [
      {
        card: "Sigil of the Storm",
        role: "Blind Battlefield",
        body: "The classic slow-deck battlefield. You are not pushing units out early, so the deramp does not touch you: by the time you are on battlefields you no longer care about runes. Meanwhile your opponent has to keep conquering it, and every unit you remove makes them do it again.",
      },
      {
        card: "Forgotten Monument",
        role: "Going First",
        body: "The de facto replacement for Aspirant's Climb. It moves the point math: your opponent cannot score here until their third turn, so a deck that wanted two points on its second turn does not get them. That is one more turn to assemble the combo.",
      },
      {
        card: "Dragon Roost",
        role: "Going Second",
        body: "New in Vendetta and initially slept on. Any player may pay two power as an additional cost to play a dragon, and it enters here. Off your Aurora that puts an Elder straight onto a battlefield to score, to reposition, or to contest a stacked field where a revealed Elder would not otherwise stop them winning on the pass.",
      },
    ],
    core: [
      {
        title: "The engine that finds Aurora",
        cards: ["Promising Future", "Dazzling Aurora", "Clairvoyance"],
        body: "Promising Future digs five. Miss the Aurora and you take Clairvoyance instead, playing a seven-cost card for free, then dig five more with Predict: stack Aurora on top to draw it now, or one down so a Sabotage cannot take it. Ten cards deep across the pair is why the old Aurora non-games mostly stopped happening.",
      },
      {
        title: "Ramp the Legend readies",
        cards: ["Mobilize", "Catalyst of Aeons", "Platewyrm Egg"],
        body: "Every Aurora deck plays this package, Platewyrm Egg included. What Jayce adds is the Legend on top of it: one energy readies a gear, two of them once Empowered, and each Egg taps for two. Stack a few Eggs behind an Empowered Jayce and the same cards produce silly amounts of energy, enough to cast Clairvoyance, find the Aurora, and play it in the same turn for sixteen.",
      },
    ],
    deck: [
      {
        title: "Keeping the board clear",
        cards: ["Sprite Burst", "Bellows Breath"],
        body: "Sprite Burst contests the early board and denies points. Bellows Breath does the same job early, then becomes the late-game partner for Elder Dragon: it reaches any location on the board and applies the Elder's debuff, so any amount of damage kills.",
      },
      {
        title: "The only unit that matters",
        cards: ["Elder Dragon"],
        body: "Three copies, and you play it purely because the deck finds it every game. It pairs with Bellows Breath and Flurry of Blades so the opponent keeps nothing on board. Ramping past twelve energy is also much easier here than in other Aurora decks, so hard-casting one from hand is a real line.",
      },
      {
        title: "The recycling loop",
        cards: ["Garbage Grabber", "Gutter Palace"],
        body: "Running an opponent out of units is the other way to beat Aurora, and blue's Garbage Grabber shuts that door: it recycles three from the trash, which can be all three Elders in one activation. Two copies, so gear destruction on the first does not end it. Gutter Palace covers the other failure case: an Elder stranded in hand with no way to reach twelve runes gets discarded, and the Grabber puts it back in the deck for the Aurora to find.",
      },
      {
        title: "The rest of the 40",
        cards: ["Dredge Up", "Downstage Dramatics", "Flurry of Blades", "Sabotage"],
        body: "The cheap draw that keeps the hand stocked with ramp and combo pieces, plus Flurry as the second sweeper alongside an Elder, and Sabotage for the mirror and for decks leaning on spell-based gear hate.",
      },
    ],
    // The sideboard the pilot brought for this metagame, plus the mid-range
    // Jayce cards the episode argues for but does not run.
    maybeboard: [
      {
        card: "Deadly Flourish",
        body: "Three copies, for decks playing smaller units where killing something beats ramping. It picks up the most equity in the early game against the faster decks.",
      },
      {
        card: "Temporal Breach",
        body: "Another way to flicker the Elder Dragon for a second on-play, and a stop sign for large buffed units running you over. Hidden next to an Elder on a battlefield it also protects it from targeted removal like Star-Crossed.",
      },
      {
        card: "Turn to Dust",
        body: "Primarily the mirror, plus anything with a big piece of gear worth killing: a Hook, a Gutter Palace, and the odd deck built around one.",
      },
      {
        card: "Acceleration Gate",
        body: "Not in this list, and the reason the episode is a little wistful. The signature spell readies up to four units, gear, and runes for three energy and a power, which does nothing for an Aurora game plan but is the obvious build-around for a mid-range Jayce.",
      },
      {
        card: "Tools of Empire",
        body: "The other mid-range piece. Plus two might, plus four if Empowered, and the Legend readies gear, so a single activation can hand a unit eight might on an attack. The episode has no answer yet for how that deck holds, which is exactly the open question.",
      },
    ],
    question:
      "Mid-range Jayce is unsolved. Acceleration Gate, Jayce Hammer in Hand, Tools of Empire, a full Vendetta gear suite: is there a build in there that does not need Aurora at all? If you are a tinkerer, show us.",
  },
  // Shen, 8-27 batch. The script doc is for a DIFFERENT BUILD and is not used
  // for card copy: it runs Sona Harmonious, Honeyfruit, Find Your Center,
  // Disciple of Shen, Soulspinner and Svellsongur over the battlefields
  // Ravenbloom Conservatory and Grove of the God Willow, none of which are in
  // the list the episode actually shows. The episode demotes most of those to
  // the closing "try this yourself" segment, which is where they appear below.
  //
  // The doc also lists three strengths ending in "Mid to Late Game
  // Powerhouse" and two weaknesses. On screen it is "Good at dictating the
  // terms of combat" and THREE weaknesses, the third being "Incomplete legend
  // identity". Screen wins.
  //
  // Battlefield roles: the episode labels only Fortified Position, as the
  // going-first field. Kinkou Temple as Going Second comes from the doc, which
  // the video does not contradict; Amateur Recital is then the blind pick by
  // elimination, and the video's description of it fits that.
  "f40-shen": {
    slug: "f40-shen",
    epithet: "Eye of Twilight",
    identity: {
      archetype: "Hold control",
      difficulty: "Tricky",
      short: [
        "Tank makes every combat awkward",
        "Six Charm effects to pick fights",
        "The underdog deck of the format",
      ],
    },
    // cover_crop.py --face 0.35 0.065 0.53 0.19 --head-fraction 0.34
    cover: { file: "Shen.png", height: "272%", left: "-31%", top: "-9%" },
    hook: "The underdog hold deck nobody has solved.",
    strengths: [
      {
        title: "Deceptively strong Legend ability",
        body: "Not on raw numbers, which are unimpressive, but on the awkward combats it creates. Your opponent sends a small unit at your small unit, so you give tank to the bigger one and it just dies. They send a big unit at something that matters, so you give tank to a small body and the damage never lands.",
      },
      {
        title: "Good at dictating the terms of combat",
        body: "Tank tells the opponent where damage has to go, which means you get to build the board state you want. Add Charm out of Calm alongside Shadow Dash and you are choosing the fights far more often than they are.",
      },
      {
        title: "Great holds",
        body: "Green is deep in reactive options, and Shen Kinkou in the champion zone is an ambush unit with Shield 2 and tank on itself. Played at reaction speed as a defender it is a five might tank protecting whatever you were holding with, and a standing threat every turn you leave runes up.",
      },
    ],
    weaknesses: [
      {
        title: "Poor conquering",
        body: "You are built for holds and for Charm, so you want Shield, slower cards and stuns, all on smaller might. That is the wrong set of tools for taking a large battlefield back, and it is the reason a defensive battlefield can turn into a liability.",
      },
      {
        title: "Weak card quality",
        body: "Calm and Order have struggled for a long time. Azir is the edge case that flatters the pairing, and only because his card pool is effectively separate: he plays one-cost gear that reads differently for him than for anyone else, thanks to the sand soldiers off the Legend.",
      },
      {
        title: "Incomplete Legend identity",
        body: "Tank fits the two-units-at-a-battlefield motif, but nothing reliably protects that setup from being disrupted, and holding exactly two units every turn is hard. Too many of the cards that would support it look like Leona or Azir support instead, so the archetype never quite arrives.",
      },
    ],
    battlefields: [
      {
        card: "Fortified Position",
        role: "Going First",
        body: "Defend here and a unit gets Shield 2 for the combat, which looks automatic for a hold deck and is not: Shen conquers badly, so if you are not on it early it becomes a weakness. Going first is how you land a two-drop on it, and Charm plus Shadow Dash is how you take it back if you lose it. Once you own it, Shield plus tank makes every trade unprofitable.",
      },
      {
        card: "Kinkou Temple",
        role: "Going Second",
        body: "Units here with tank get plus one. Not Shield, so it counts on offense too, which turns the Legend into a combat trick for retaking this battlefield and pushes you over breakpoints while making equitable trades harder to find.",
      },
      {
        card: "Amateur Recital",
        role: "Blind Battlefield",
        body: "The pivot tool. Move a unit at a battlefield to its base: yours, to swing at a conquer somewhere else, or theirs, to break up a strong hold so a unit sitting in your base can retake the field. Exactly what a deck that camps one side all game needs for the turn it finally moves.",
      },
    ],
    core: [
      {
        title: "Picking the fights",
        cards: ["Charm", "Shadow Dash"],
        body: "Six Charm effects between them, and this is the whole question of playing Shen: keep units on the board long enough to leverage the removal and you are a nightmare for anything that cannot protect its units. Shadow Dash is the signature spell, moving an enemy unit to a battlefield where you have units and giving each of yours plus one if there are exactly two. Its Flow cost of five energy and two power is steep, until something discounts it.",
      },
      {
        title: "The top end",
        cards: ["Astral Heron", "Vi, Peacekeeper"],
        body: "Astral Heron sits at a battlefield and makes your second card each turn cost two energy and two power less, which is what makes a recurred Shadow Dash affordable and Clockwork Keeper's draw free, since his additional cost is exactly the two energy it takes off. Vi is the offense: an ambush unit that rides the Amateur Recital pivot into the enemy battlefield for the stun and the conquer.",
      },
    ],
    deck: [
      {
        title: "The early board",
        cards: ["Scuttle Crab", "Clockwork Keeper", "Affectionate Poro", "Kennen, Keeper of Balance"],
        body: "Only seven two-drops, so the three-drops carry the curve and going second you essentially never miss. Clockwork Keeper digs later in the game. Affectionate Poro is the draw engine: give it tank with the Legend so combats resolve without it taking damage and it replaces itself. Kennen adds the on-attack stun and more hidden cards.",
      },
      {
        title: "Stuns that make the math work",
        cards: ["Back Off"],
        body: "A relatively low might board benefits more from stunning than from trading, and the stuns compound: with Kennen already out you do not pay the two for his stun because Vi supplies it, which also makes him a four might unit. That is nine might on offense, usually enough to find the conquer.",
      },
      {
        title: "The hidden package",
        cards: ["Emperor's Divide", "Hidden Blade"],
        body: "Each one bluffs for the others. Back Off and Hidden Blade make even the strongest attack look like a bad idea, and Emperor's Divide either walks you out of a combat you no longer want or repositions a unit to gank the other battlefield.",
      },
      {
        title: "The rest of the 40",
        cards: ["Defy", "Discipline", "Stellacorn Herder", "Desert's Call"],
        body: "Green's premier reaction-speed interaction. Defy protects your game plan and disrupts theirs, Discipline is two energy for two might and a card, and the cheap bodies round out a curve that wants to be on the board first and holding by turn three.",
      },
    ],
    // The sideboard as brought to the LA event, then the cards the episode
    // hands to the viewer at the end rather than running itself.
    maybeboard: [
      {
        card: "Ashe, Focused",
        body: "For Aurora decks and for the Lux loop, disrupting a combo before it comes online by looking at the hand and taking the piece that matters.",
      },
      {
        card: "Decree of Unity",
        body: "Arguably the best Decree in the format right now, purely because of how much Kennen is around: the chosen champion, the Nocturnes and the Rhaasts are all purple, so it kills basically anything in that deck, and it answers Last Rites, which is the card that actually matters.",
      },
      {
        card: "Salvage",
        body: "The second gear-destruction plan, for Aurora and anything else built on gear.",
      },
      {
        card: "Vilemaw",
        body: "A single copy that punishes any deck which cannot regularly push a single unit over eight might. Without outside interference they simply cannot conquer where Vilemaw sits.",
      },
      {
        card: "Sona, Harmonious",
        body: "The historical green hold card, left out here over the power cost. If you like holding, tank protects her in a way other decks cannot, which is the argument for trying her again.",
      },
      {
        card: "Shen, Kinkou",
        body: "The champion this list runs, and the episode's other two options are both worth a look. Shen, Leader of the Kinkou Order scores an extra point when you hold with exactly one other unit, which is the two-units archetype played straight. Svellsongur alongside it leans all the way into the extra-point plan.",
      },
    ],
    question:
      "Shen went 4-3 and won best-of-Shen at the event, though he was the only Shen there. Sona, Shen Leader of the Kinkou Order, Svellsongur, a Baited Hook build: nobody has found the best version yet. How are you building him?",
  },
  // Ekko, 2026-10-11, the first Radiance deck in the series. No script doc
  // exists for this episode: every line below condenses the recording
  // (`video review/10-11 First40s Radiance/2026-10 F40 Ekko.txt`), and card
  // claims were checked against the printed text in the catalog. The
  // recording's three weaknesses are kept as three.
  "f40-ekko": {
    slug: "f40-ekko",
    epithet: "Boy Who Shattered Time",
    identity: {
      archetype: "Flicker tempo",
      difficulty: "Tricky",
      short: [
        "Cheats accelerate units out early",
        "Replays every on-play effect",
        "Red and blue's best removal",
      ],
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. cover_crop.py --face 0.44 0.08 0.65 0.30 --head-fraction 0.40
    cover: { file: "Ekko.png", height: "182%", left: "-42%", top: "-9%" },
    hook: "Cheat it out early, bounce it, do it again.",
    strengths: [
      {
        title: "Powerful on-play effects, early and often",
        body: "Disempower the Legend and the next unit costs two energy and a power less, with Kill me at end of turn attached. That is the cheat: units with big on-play effects land turns early, and the flicker tools pick them up before the clause kills them, ready to go again.",
      },
      {
        title: "Accelerate at a discount",
        body: "Red has the best accelerate units in the game and blue has Thousand-Tailed Watcher at the top. Pyke's extra Fury is an additional cost, so the Legend reduces it: a one energy, four might accelerate unit on turn one. Might totals that break boards earlier than anyone expects.",
      },
      {
        title: "Red and blue control tools",
        body: "Falling Star and the Temporal Breach removal package out of Kai'Sa, and the breaches do double duty here: they re-trigger your own on-plays as well as killing theirs on Rockfall Path.",
      },
    ],
    weaknesses: [
      {
        title: "Negative tempo",
        body: "Bouncing units for value costs board presence, and the game plan asks you to do it constantly. The same problem Pyke had on release and still has.",
      },
      {
        title: "Power hungry spells",
        body: "Falling Star and Bellows Breath are the spells you most want to cast and both eat power. The Legend gives some back on units, never on spells, so late game lines get expensive.",
      },
      {
        title: "Hard to build might",
        body: "A board that keeps bouncing never stacks up. Against decks that go tall you lean on sweepers, and Watcher is the one real answer in blue.",
      },
    ],
    battlefields: [
      {
        card: "Rockfall Path",
        role: "Blind Battlefield",
        body: "Units can't be played here, so a Temporal Breach on an enemy unit at Rockfall Path cannot replay it: it just dies. Your own flicker spell becomes hard removal, which keeps three breaches main-deckable and leaves room to side them out where they underperform.",
      },
      {
        card: "Frozen Fortress",
        role: "Going First",
        body: "The least confident pick. Going first it either forces your opponent into a battlefield that pings their units every turn, or sets up the end game: Brynhir Thundersong here with a hidden Temporal Breach, replaying her so your opponent cannot play cards again.",
      },
      {
        card: "Ripper's Bay",
        role: "Going Second",
        body: "The curve-out. A unit to Ripper's Bay, Ekko from the champion zone picking it up, pay one to channel the rune, pay one to empower the Legend. Every other bounce in the deck keeps feeding runes to an energy hungry late game.",
      },
    ],
    core: [
      {
        title: "Empower, disempower, repeat",
        cards: ["Pyke, Dockside Butcher", "Ekko, Ingenious"],
        body: "Disempower the Legend and the next unit costs two energy and a power less, with Kill me at end of turn attached. Pyke's extra Fury is an additional cost, so he lands as a one energy, four might accelerate unit on turn one. Conquer, then Ekko from the champion zone picks him up for later.",
      },
      {
        title: "The flicker package",
        cards: ["Chronobreak", "Temporal Breach"],
        body: "Chronobreak banishes any number of your units and replays them for free: the kill clause disappears, the on-play triggers again, an accelerate unit conquers twice. Temporal Breach does it to one unit, yours or theirs, and it is hidden.",
      },
    ],
    deck: [
      {
        title: "The early board",
        cards: ["Legion Rearguard", "Plundering Poro", "Lecturing Yordle", "Grim Apothecary"],
        body: "Only six two-drops, on purpose: turn one is usually just empowering the Legend. Rearguard accelerates and loves being bounced, Poro makes gold for the expensive spells, Lecturing Yordle draws every time it is replayed, and Grim Apothecary is the ambush bounce that saves a unit about to die.",
      },
      {
        title: "The accelerators",
        cards: ["Sharkling", "Vayne, Hunter"],
        body: "Sharkling always accelerates. Vayne only does when your opponent controls a battlefield, but she bounces herself when she conquers. The split is still being tested.",
      },
      {
        title: "Removal and recursion",
        cards: ["Falling Star", "Stupefy", "Retreat", "Portal Rescue"],
        body: "Falling Star is the premium removal, Stupefy digs for the pieces, and Retreat and Portal Rescue are extra flickers at reaction and action speed.",
      },
      {
        title: "The top end",
        cards: ["Thousand-Tailed Watcher", "Bellows Breath", "Riptide Rex", "Brynhir Thundersong", "Parallel Convergence"],
        body: "Watcher gives enemy units minus three and Bellows Breath finishes them; reduced by the Legend and replayed by Chronobreak, the Watcher accelerates twice and the minus six clears units nothing else in the format can. Riptide Rex fires six damage every time it is replayed. Brynhir stops their responses so the breaches are always removal. Parallel Convergence is five damage for two energy and a bounce you wanted anyway.",
      },
    ],
    // The MAYBE BOARD plate: nine singles the episode hands to the viewer.
    maybeboard: [
      {
        card: "Raging Firebrand",
        body: "Play it reduced, then a big spell for five less, then Chronobreak it back and do it again. The build for it is not there yet.",
      },
      {
        card: "Clocktower Guardian",
        body: "Cheat it out, let it die, play something huge off the top for free. Wants a much taller deck than this one.",
      },
      {
        card: "Cloud Drake",
        body: "A big yordle with a draw. No dragon synergy in these colours yet.",
      },
      {
        card: "Riptide Mage",
        body: "Another reduced accelerator: minus three on entry, and again on every flicker.",
      },
      {
        card: "Kai'Sa, Rebel",
        body: "Chronobreak at reaction speed to dodge removal and replay the unit. Too slow and clunky in testing, but not unplayable.",
      },
      {
        card: "Industrious Mechsmith",
        body: "Two energy for a three might mech even if it dies, more if you bounce it. A little too weak at two.",
      },
      {
        card: "Firebrand Raider",
        body: "Everything enters ready, which is double score territory with a wide board. Unsolved.",
      },
      {
        card: "Ekko, Revolutionary",
        body: "A discard, a power and an energy to reset, and it still dies to anything else. Too much cost for the squeeze.",
      },
      {
        card: "Unlicensed Armory",
        body: "Kill me at end of turn is not Temporary, so the Armory saves the unit for a power and a discard. Needs a hand full of cards.",
      },
    ],
    question:
      "That is the first 40 for Ekko. What did I miss in the early building, and what are you building around the Boy Who Shattered Time?",
  },
  "f40-mel": {
    slug: "f40-mel",
    epithet: "Soul's Reflection",
    identity: {
      archetype: "Spell tempo",
      difficulty: "Tricky",
      short: [
        "An answer for every strategy",
        "Cantrips that replace themselves",
        "The best counterspell in the game",
      ],
    },
    // cover_crop.py --face 0.645 0.030 0.785 0.190 --head-fraction 0.42 --flip
    // Flipped: the cut-out sweeps its outstretched hand to the left, so
    // unflipped she opens away from the empty right half where the name and
    // hook sit.
    cover: { file: "Mel.png", height: "288%", left: "-31%", top: "-6%", flip: true },
    hook: "Control? Tempo? Something in between!",
    strengths: [
      {
        title: "Endlessly versatile",
        body: "Like every blue and purple Legend before her, the card pool between Mind and Chaos is vast and has answers to just about any strategy in the game. Deckbuilding here is a matter of picking which decks you want to beat, not hunting for tools that exist.",
      },
      {
        title: "Consistent",
        body: "The colors are full of cantrips, cards that replace themselves the moment you play them. You see a lot of your deck in a given game, which is how you find the specific answer the matchup asks for instead of the one you happened to draw.",
      },
      {
        title: "Rebuttal",
        body: "One energy and one power, at reaction speed, to counter a spell costing four or less. Pay one more power and you take the spell instead, making new choices for it. One of the strongest cards ever printed and on its own a reason to pick Mel over Ezreal or Diana.",
      },
    ],
    weaknesses: [
      {
        title: "Jack of all trades, master of none",
        body: "Good at controlling, good at tempo, not perfect at either. Ezreal draws so much that he simply never runs out of answers, and Mel is far more likely to run dry. Diana gets an extra energy every turn she enters a showdown, so she plays the tempo game a step faster. Mel does both jobs a little worse than the specialist does.",
      },
      {
        title: "The Legend package asks a lot",
        body: "The Legend ability is underwhelming out of the gates: you have to empower something else first, then disempower and exhaust her, and the payoff is still chained to a battlefield. The blue chosen champion has a power cost that drops her out of the top tier, and the purple one costs five energy for four might.",
      },
    ],
    battlefields: [
      {
        card: "Ravenbloom Conservatory",
        role: "Going First",
        body: "This deck is dense in spells and would like more card draw, so the Conservatory kills two birds. Get a unit here as early as you can and deny it to the opponent, then force them to swing into a board where your removal and your Legend ability punish anything they commit.",
      },
      {
        card: "Abandoned Hall",
        role: "Blind Battlefield",
        body: "You are casting a lot of spells and you have Ravenbloom Students to pump, and blue and purple simply uses this battlefield better than anyone else in the format. Aurelia is the only real competition for it.",
      },
      {
        card: "Threshold of the Gray",
        role: "Going Second",
        body: "The bet is that you spend energy better than your opponent does, and a one energy counterspell is how you win that bet. Even tapped out, walking into the Threshold means you have access to Rebuttal again, so this one earns value on almost any turn cycle.",
      },
    ],
    core: [
      {
        title: "Rebuttal and what it protects",
        cards: ["Rebuttal", "Applied Researchers", "Zed, Without a Sound"],
        body: "The deck plays very few high value units and every one of them is a real investment, whether that is paying for empower or paying five for Zed. None of them have Deflect or any natural protection. So the best use of the game's best counterspell is not trading spells, it is making sure the units you spent your turn on actually survive to do something.",
      },
      {
        title: "Finding the answer you need",
        cards: ["Traveling Merchant", "Up from the Deep", "Dredge Up"],
        body: "Mel has nothing like Ezreal's draw, so value gets manufactured instead. Up from the Deep and Dredge Up both have Flow, so Merchant discarding one is effectively a free extra card: Merchant draws, and the discarded card is still castable from the trash later. Draw them without a Merchant and you still get to use them twice.",
      },
    ],
    deck: [
      {
        title: "The free Shock Blast",
        cards: ["Shock Blast", "Star-Crossed"],
        body: "You choose the order reductions apply, and neither of these floors at one. Empower an Applied Researchers, take a power and an energy off Shock Blast to make it cost two, then take two more off because you control something empowered. Shock Blast costs nothing. Star-Crossed is the other tempo tool, keeping large units off the board while you keep pushing for points.",
      },
      {
        title: "The clone swing",
        cards: ["Zed, Without a Sound", "Ride The Wind"],
        body: "Zed plus Ride The Wind creates a massive amount of might out of nowhere in shadow clones. That is also why the deck wants a full trash: Merchant discards and Stacked Deck are filling the yard with units for those clones to copy.",
      },
      {
        title: "The cantrips",
        cards: ["Stacked Deck", "Stupefy"],
        body: "The consistency engine. They replace themselves, so they cost you nothing but energy to see more of your deck, and Stupefy doubles as might reduction that stacks with what the Legend already does to a unit at a battlefield.",
      },
      {
        title: "The rest of the 40",
        cards: ["Ravenbloom Student", "Smoke Screen", "Sprite Fountain", "Fizz, Trickster", "Gust", "Gust Monk"],
        body: "The cheap bodies and cheap interaction that let a tempo build actually be a tempo build: units on the board early, points on the board fast, and enough one-off answers left over that you are never fully tapped out when Rebuttal matters.",
      },
    ],
    // A real sideboard, built for what Twisted expected at Ottawa, plus the
    // three cards the episode argues about but does not run.
    maybeboard: [
      {
        card: "Kha'Zix, Mutating Horror",
        body: "In for Master Yi. These decks struggle to win combat against Yi because there is very little buffing or might reduction outside of the Legend herself, and Yi's own ability mitigates even that. Kha'Zix turns Yi's habit of leaving units alone into a liability: four energy for a six might swing.",
      },
      {
        card: "Pickpocket",
        body: "In for Kennen. Pickpocket destroys seals while generating gold for you, and it picked up a lot of steam in the miracle meta for exactly that. The best deck in the format is playing seals again, so it is back.",
      },
      {
        card: "Ravenbloom Prefect",
        body: "Aurora hate, alongside Decree of Insight, for the orange decks. The extra copy of Gust in the board is the answer to anything low to the ground like LeBlanc that wants to pressure early points.",
      },
      {
        card: "Singularity",
        body: "For the Diana matchup and for other Mel decks built like this one, where picking off an Applied Researchers plus another real threat is a blowout. Thousand-Tailed Watcher is the last slot, there to break holds against board-flooding decks like Rengar.",
      },
      {
        card: "Questionable Tome",
        body: "Not in this list, but the card a controlling Mel wants. Empower the Tome and it empowers Mel, so you shrink a unit at a battlefield by two. Next turn pay an energy and draw. Then repeat. Every other turn is a minus two or a card, which is real value over a long game and exactly what a tempo list has no time for.",
      },
      {
        card: "Hwei - Brooding Painter",
        body: "The alternative to Zed, and they do similar jobs slightly differently. Hwei is the bigger attacking threat and churns you through the deck. Zed puts more effective might on the board sooner and does not cost a power to de-ramp you, so the faster build takes Zed.",
      },
      {
        card: "Ahri, Inquisitive",
        body: "The spicy one, meant to synergize with Mel, Newly Awakened. The problem is the deck already leans on cards that cost power, and in a Falling Star meta a three might body with a power cost stapled on is a liability.",
      },
    ],
    question:
      "Is there a space between tempo and control that only Mel can occupy, that neither Ezreal nor Diana can reach? Nobody has solved this deck yet. Show us your build.",
  },
  // Jarvan IV, added 2026-10-11, second Radiance First 40. No script doc and no
  // decklist txt exist for this episode: the copy is condensed from the whisper
  // transcript of `video review/10-11 First40s Radiance/JARVANIV/2026-10 Jarvan
  // IV F40.mp4` and the card text read off the MAIN BOARD and MAYBE BOARD
  // plates at full resolution. Where the two disagree the card wins.
  "f40-jarvan": {
    slug: "f40-jarvan",
    epithet: "Exemplar of Demacia",
    identity: {
      archetype: "Deploy midrange",
      difficulty: "Medium",
      short: [
        "Gear that moves your units",
        "Plus two on every attack",
        "Pivots battlefields, breaks holds",
      ],
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. cover_crop.py --face 0.42 0.23 0.60 0.37 --head-fraction 0.40
    cover: { file: "JarvanIV.png", height: "286%", left: "-59%", top: "-60%" },
    hook: "Plant the flag, drag your units in, swing for more.",
    strengths: [
      {
        title: "Pivots battlefields at will",
        body: "Play a Deploy gear, exhaust the Legend, pay a power, and a friendly unit moves to that battlefield. Set up a hold on one side and shift to the other when they counter stack, or send one unit to one side and gear it to the other for a double conquer. Big units with no mobility of their own suddenly get around.",
      },
      {
        title: "A value engine you pay for once",
        body: "Demacian Standard gives one attacker plus two might every time you swing into its battlefield, and your opponent has to fully hold to kill it. Pay the two energy and a power once, then collect the buff on every attack after. Three Standards on one battlefield is plus six.",
      },
      {
        title: "Combat tricks for free",
        body: "Pillaged Armory and Pit Rookie hand out buffs all game, and Call to Glory spends a buff instead of its cost: plus three for zero energy when you are tapped out, which people still walk into.",
      },
    ],
    weaknesses: [
      {
        title: "Power hungry",
        body: "The Legend ability costs power, the Standard costs power, and these are the Punch First colours. The big spells you want to cast all eat into the same resource base.",
      },
      {
        title: "Good at everything, best at nothing",
        body: "A well rounded orange and yellow deck: good might but not the most, mobile but not the most mobile, decent resilience but none of it built into the Legend the way Sett, The Boss has it.",
      },
      {
        title: "Deploy is slow speed",
        body: "Without Jarvan IV, Martial Paragon on the board the gear only goes down on your turn, so usually one unit moves per gear. Royal Heir drags a second one along, but he costs seven.",
      },
    ],
    battlefields: [
      {
        card: "Hunters' Circle",
        role: "Blind Battlefield",
        body: "For each player, the first unit or gear they play here on their turn costs one less. Your one cost Deploy gear is free and Demacian Standard is one energy and one power, and no deck makes better use of that than this one.",
      },
      {
        card: "Emperor's Dais",
        role: "Going First",
        body: "Conquer, pay one, pick your unit back up and leave a two might Sand Soldier in its place. Pit Rookie, First Mate and Kinkou Initiate all have on-play effects worth repeating in a deck without much card draw.",
      },
      {
        card: "Monastery of Hirana",
        role: "Going Second",
        body: "Spend a buff when you conquer here to draw a card. Not many decks want to conquer onto the Monastery, and this one makes buffs all game, so the draw is always on.",
      },
    ],
    core: [
      {
        title: "Flag and drag",
        cards: ["Demacian Standard", "Jarvan IV, Martial Paragon"],
        body: "Deploy the Standard to a battlefield, exhaust the Legend and pay a power to move a unit there, and it attacks with plus two. Leave the flag down: your opponent has to fully hold to kill it, and every attack after is plus two for free. Martial Paragon gives Deploy gear Action, so the whole trick works in showdowns and on their turn.",
      },
      {
        title: "The search engine and the two drop",
        cards: ["Trifarian Captain", "Overloaded Traveler"],
        body: "Trifarian Captain looks at the top four and draws a cheap unit or gear, which here means the Deploy gear that makes everything else run; miss, and the unit density means she still replaces herself. Overloaded Traveler is plus one beside any Deploy gear, so a two drop swinging into a Standard is five might.",
      },
    ],
    deck: [
      {
        title: "The early board",
        cards: ["Pit Rookie", "Kinkou Initiate", "First Mate", "Pillaged Armory"],
        body: "Pit Rookie buffs another unit on play, Kinkou Initiate draws when your other units add up to five might, First Mate readies a unit, and Pillaged Armory is the other Deploy gear worth the slot: a buff when it lands and another every time you conquer there. On Hunters' Circle it is free.",
      },
      {
        title: "Tricks and removal",
        cards: ["Call to Glory", "Punch First", "Rampage", "Sabotage"],
        body: "Call to Glory is plus three, paid with a buff instead of energy. Punch First is plus five at action speed. Rampage is the removal, a fight between your unit and theirs with plus two if you pay the power. Sabotage reveals their hand and recycles a spell, which matters against the spell heavy decks.",
      },
      {
        title: "The champions",
        cards: ["Lucian, Merciless", "Vi, Peacekeeper", "Rengar, Trophy Hunter"],
        body: "Lucian readies the first time he conquers each turn, so he swings into the Standard, takes the plus two and goes again. Vi ambushes in and stuns an enemy unit when she attacks. Rengar is the finisher, six might that can be played straight onto a battlefield full of enemy units.",
      },
      {
        title: "The top end",
        cards: ["Onslaught", "Dragon Form"],
        body: "Onslaught is plus six to break a heavy hold, and it flows back from the trash. Dragon Form sets a unit's base might to five, and every buff, Deploy bonus and Standard trigger stacks on top: a one might Trifarian Captain or a two drop Traveler becomes eight or nine. Not proven, but it works more often than it should.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer.
    maybeboard: [
      {
        card: "Concert Poster",
        body: "A Deploy gear that makes Recruit tokens. Wrong for this list, right for a token build of Jarvan that would look nothing like it.",
      },
      {
        card: "Portable Portal",
        body: "Deploy, pay a power to ready a unit, and Ganking for everyone there. More mobility, but the Legend already moves units and this adds no might.",
      },
      {
        card: "Dockside Lock-Up",
        body: "Deploy, banish the unit holding there, move your own in. Neat lines, and action speed with Martial Paragon, but six energy and two power in a deck with power issues.",
      },
      {
        card: "Corina Veraza",
        body: "Three Recruit tokens every time she moves, and the Legend moves her. She has to survive two attacks first.",
      },
      {
        card: "Graves, Blasting Through",
        body: "Play him, Standard him in, six damage to every enemy unit there. Too matchup dependent for the main deck; first card into the sideboard against wide holds.",
      },
      {
        card: "Irresistible Faefolk",
        body: "A Deploy gear moves her to any battlefield, even one you hold, and she drags an enemy unit with her. Always on the radar in orange.",
      },
      {
        card: "Jarvan IV, Royal Heir",
        body: "The better card: an eight might attacker with Tank that pulls a second unit along. Martial Paragon won the slot for playing Deploy at action speed.",
      },
      {
        card: "Sett, Brawler",
        body: "Stack the buffs, make him twelve might, move him around. Not fast enough here, and the pseudo accelerate costs too much power.",
      },
      {
        card: "Skystrike Squadron",
        body: "Bounce a Deploy gear to make him three energy for four might with Deflect, then replay the gear for another Legend trigger. Dead when the gear does not line up.",
      },
      {
        card: "Hold 'Em",
        body: "Plus three at action speed, one energy if you played a unit or gear to a battlefield this turn. Punch Worse, for now; not given up on.",
      },
    ],
    question:
      "That is the first 40 for Jarvan IV. What have you been trying in Jarvan, and what cards did I miss?",
  },
  // Seraphine, added 2026-10-11, third Radiance First 40. No script doc and no
  // decklist txt exist for this episode: the copy is condensed from the whisper
  // transcript of `video review/10-11 First40s Radiance/SERAPHINE/2026-10
  // Seraphine F40.mp4` and the card text read off the MAIN BOARD and MAYBE
  // BOARD plates at full resolution. Where the two disagree the card wins.
  "f40-seraphine": {
    slug: "f40-seraphine",
    epithet: "Starry-Eyed Songstress",
    identity: {
      archetype: "Token combo",
      difficulty: "Tricky",
      short: [
        "Tokens pay for your big spells",
        "Board wipes from seven runes",
        "Expendable bodies take conquers freely",
      ],
      // The 3.4 mean derives to Slow, but the episode is explicit that the deck
      // plays "extremely low to the ground" (0:49) with "explosive plays on low
      // rune counts" (4:27): the Legend discounts the seven drops and Jayce
      // cheats the gear. Same case as Renekton, so the curve is overridden.
      speed: "Steady",
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. cover_crop.py --face 0.21 0.01 0.41 0.16 --head-fraction 0.38
    cover: { file: "Seraphine.png", height: "253%", left: "-26%", top: "4%" },
    hook: "Cheat out big gear, fire off big spells, swarm the board with tokens.",
    strengths: [
      {
        title: "Removal for tall and for wide",
        body: "Cull the Weak trades a token for their one tall unit. Bellows Breath with Thousand-Tailed Watcher or Imperial Decree wipes a wide board, and Decree handles a tall unit too when you have recruits all over the board. It takes a combination, or an opponent with no Cull the Weak fodder, but the deck wipes boards.",
      },
      {
        title: "Wide, expendable units",
        body: "Recruit tokens take conquers for free. Losing a recruit you can replace next turn is a fine place to be, and it is the tempo game Viktor has always played well.",
      },
      {
        title: "Explosive plays on low rune counts",
        body: "Watcher plus Bellows Breath normally wants eight or nine runes. Exhaust the Legend and three units and it fires from seven, Imperial Decree the same, and Jayce, Man of Progress cheats a seven cost gear out on top of it.",
      },
    ],
    weaknesses: [
      {
        title: "Low might",
        body: "Like Viktor before her, a board of one might tokens gets held against by not even that large a hold. Mid committal holds are the problem: you do not want to spend big resources breaking them and your small resources do not do the trick.",
      },
      {
        title: "An A plus B deck",
        body: "The cards want to line up. If you cannot find the B, the A is not very useful, and the reverse. Encore digging two cards deep helps late, but when the pieces do not line up the deck feels nothing like as good.",
      },
      {
        title: "High power costs",
        body: "Decree, Watcher, Raucous Anthem and the signature spell all want power. Stacking runes and recycling a lot in one turn to win in a single moment comes up often, and the gold from Poro, Broker and Treasure Hoard is there to make it happen.",
      },
    ],
    battlefields: [
      {
        card: "Forbidding Waste",
        role: "Blind Battlefield",
        body: "A unit defending alone has minus two might. Your opponent's mid level hold commits stop being a problem for a one might board, which is an edge in game one.",
      },
      {
        card: "Treasure Hoard",
        role: "Going First",
        body: "Pay one when you conquer to make a gold. The power costs are the deck's problem, so an extra gold in the early game smooths the curve into multiple explosive turns instead of one.",
      },
      {
        card: "Trifarian War Camp",
        role: "Going Second",
        body: "Plus one might for every unit here, including attackers. A token swarm gets more out of it than the opponent most of the time, and most of your removal is not countered by the plus one. The one thing to watch is Bellows Breath against another token deck.",
      },
    ],
    core: [
      {
        title: "Sing for a discount",
        cards: ["Encore", "Seraphine, Inspiring"],
        body: "Exhaust the Legend and three friendly units and a spell costs two less. Encore is the turn one play going second: deal two to their two drop and make two recruits for a double conquer. Later, look at the top two and draw one. Seraphine, Inspiring draws a card once a turn when you exhaust three units at the same time, so every discount replaces itself.",
      },
      {
        title: "The finishers",
        cards: ["Raucous Anthem", "Bellows Breath", "Thousand-Tailed Watcher", "Imperial Decree"],
        body: "Score early with tokens, then wipe the board: Bellows Breath after Watcher's minus three, or with Imperial Decree killing anything damaged. Raucous Anthem is the one card out. Exhaust your units to make it five and a power, and on resolution they all ready with plus three.",
      },
    ],
    deck: [
      {
        title: "Jayce and the gear",
        cards: ["Jayce, Man of Progress", "Vanguard Armory", "Dockside Lock-Up", "Concert Poster"],
        body: "Jayce kills a friendly gear, a Gold token or a Concert Poster, and plays a gear up to seven energy for free. Vanguard Armory makes exactly three recruits, so one activation is a Legend discount every turn after. Dockside Lock-Up banishes a unit and leaves a body. Concert Poster makes recruits early and is Jayce fodder later.",
      },
      {
        title: "The early game",
        cards: ["Trifarian Captain", "Vanguard Captain", "Plundering Poro", "Honest Broker"],
        body: "Trifarian Captain looks at four and draws a two drop or a Poster; might does not matter here, you want bodies. Vanguard Captain is three units for three energy, which is next turn's discount or a double conquer. Poro and Broker make the gold that pays the power costs and feeds Jayce.",
      },
      {
        title: "Gold and cards",
        cards: ["Wages of Pain", "Cull the Weak", "Shadow's Call", "Fanfare"],
        body: "Wages of Pain deals three and makes a gold. Cull the Weak trades a token for their best unit. Shadow's Call turns a recruit that just conquered into two cards, since it was going to die anyway. Fanfare draws three off an Armory activation. One of each: the deck is undecided between them, so you decide.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer.
    maybeboard: [
      {
        card: "Applied Researchers",
        body: "Empowered, your spells cost one energy and one power less. For a spellier Seraphine with fewer units and bigger spells, where a Time Warp for eight becomes a real plan.",
      },
      {
        card: "Malzahar, Fanatic",
        body: "Kill a friendly unit or gear and exhaust him for two power at action speed. Recruits are food and the power costs are steep, but he was too slow for the tempo this list wants.",
      },
      {
        card: "Dragon Form",
        body: "Base might five on a one might token breaks a mid level hold, Flow helps the draw problem, and the Legend makes it one energy. Probably belongs in the main deck as a one of.",
      },
      {
        card: "For Demacia!",
        body: "Shield 2 for a whole battlefield at reaction speed. Exhaust ready recruits after a hold and it costs one, a massive swing, but game states where you have already held with a pile of tokens were hard to replicate.",
      },
      {
        card: "Heimerdinger, Academy Instructor",
        body: "Every unit token you play while he is at a battlefield is a three might Mech instead. An Armory activation becomes nine might, plus six on what you were already doing. Not cracked yet.",
      },
      {
        card: "Rousing Display",
        body: "Two recruits, four if you show off a seven cost card, and the Legend makes it three energy. With Heimerdinger on the board that is four Mechs for a nine energy combo turn.",
      },
      {
        card: "Gutter Palace",
        body: "It has the phrase you win the game. The deck already floods units and discounts spells, so Time Warp from eight energy puts the win turn in reach. A Gutter Palace Seraphine deck surely exists.",
      },
      {
        card: "Gravity Field",
        body: "Taxes every retake while you keep killing what they conquer with, and draws when it dies. More gear for Jayce, but over indexing on gear leaves you holding clunky cards at full price.",
      },
      {
        card: "Spirit of the Forge",
        body: "Pick up a Dockside Lock-Up and he is a ten might unit that enters ready for six and one, with the Lock-Up to replay. It needed three Lock-Ups to line up, and the turn after he holds for four.",
      },
      {
        card: "Time Warp",
        body: "You play it for eight. Kind of good, kind of decent. Maybe, just maybe, you should be playing it.",
      },
    ],
    question:
      "That is the first 40 for Seraphine. If I missed a lot, or you have a Seraphine brew, what are you doing with her?",
  },
  // Mordekaiser, added 2026-10-11, fourth Radiance First 40. No script doc and no
  // decklist txt exist for this episode: the copy is condensed from the Premiere
  // transcript of `video review/10-11 First40s Radiance/MORDEKAISER/2026-10
  // Mordekaiser F40.mp4` (whisper cross-checked) and the card text read off the
  // MAIN BOARD and MAYBE BOARD plates at full resolution. Where the two disagree
  // the card wins.
  "f40-mordekaiser": {
    slug: "f40-mordekaiser",
    epithet: "Iron Revenant",
    identity: {
      archetype: "Midrange",
      difficulty: "Medium",
      short: [
        "Power costs paid from the trash",
        "Big units from turn three",
        "Removal on almost every body",
      ],
      // The 3.8 mean energy cost derives to Slow, but the episode is explicit
      // that this is "the new king of midrange" (0:00) playing "a big unit each
      // turn" (7:01) from turn three, because the Legend pays every power cost.
      // Same case as Renekton and Seraphine, so the curve is overridden.
      speed: "Steady",
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. cover_crop.py --face 0.38 0.15 0.61 0.44 --head-fraction 0.40
    cover: { file: "Mordekaiser.png", height: "138%", left: "-30%", top: "-15%" },
    hook: "The Master of Metal has arrived in Radiance as the new king of midrange.",
    strengths: [
      {
        title: "The power costs are free",
        body: "Banish a unit or gear from your trash and the Legend pays a power cost, for units and gear only. Ferrous Forerunner is six energy for six might and two Mechs when it dies, and without the power cost it is broken. Scale to the end game bombs while keeping runes up for interaction.",
      },
      {
        title: "Removal on the bodies, not just the spells",
        body: "Fury and Order have strong kill effects, and here they ride on units: Harnessed Dragon kills on play, Mordekaiser, Dominating kills a unit or gear when he is played and again every time he attacks. The deck deals with threat after threat over a game.",
      },
      {
        title: "Just a lot of might",
        body: "He floods the board with might, and Realm of Death turns that might into removal: minus two on theirs, plus two on yours, and they fight. The strengths compound: more might, more power efficiency, more removal.",
      },
    ],
    weaknesses: [
      {
        title: "Dies to Star-Crossed",
        body: "Big midrange units are weak to bounce and to direct removal of the one thing you spent the turn on. Deathgrip and Sacrifice exist to make their spell fizzle, but the vulnerability never fully goes away.",
      },
      {
        title: "Fury and Order do not draw",
        body: "No easy cantrips like blue or green. Kai'Sa, Survivor draws on conquer, Sacrifice draws two off a Mighty unit, Rift Herald digs on the move, and a long game can still run dry.",
      },
      {
        title: "Low agency",
        body: "A big unit every turn means tapping out, or holding up a single point of interaction. You present threats and ask them to answer; the high agency decks with lots of draw and tools get to find those answers.",
      },
    ],
    battlefields: [
      {
        card: "Ruined Monastery",
        role: "Blind Battlefield",
        body: "When you conquer here, discard one and channel a rune exhausted. Not many decks want to pay that. This one does: a two drop conquers, the discard fills the trash, and the extra rune puts an eight drop on the table on turn three. Your opponent gets little from it.",
      },
      {
        card: "Forgotten Monument",
        role: "Going First",
        body: "Nobody scores here until their third turn. Get onto their battlefield first, sometimes stack it for a turn two hold they cannot score through, and let the game run long: the late game is where the big units take over.",
      },
      {
        card: "Cosmic Vista",
        role: "Going Second",
        body: "Hold here with an empty rune deck and score a point. Early testing had this deck sitting on twelve runes far more often than expected, because the Legend is so efficient with power, so the spare runes become points in the mid to late game. Still on trial.",
      },
    ],
    core: [
      {
        title: "The power is on the house",
        cards: ["Ferrous Forerunner", "Harnessed Dragon", "Rift Herald", "Mordekaiser, Dominating"],
        body: "Every one of these has a power cost, and the Legend pays it from the trash. Ferrous Forerunner leaves two three might Mechs behind. Harnessed Dragon kills a unit on play. Rift Herald draws a unit when it moves and plays one from hand for free when it dies. Mordekaiser, Dominating discards one to kill a unit or gear on play, then again every attack, and nine energy is easier to reach than it looks.",
      },
      {
        title: "Realm of Death and the fizzle",
        cards: ["Realm of Death", "Deathgrip", "Sacrifice"],
        body: "Two energy and a power: an enemy unit gets minus two, a friendly unit gets plus two, and they deal damage equal to their Mights to each other. Defiant Dance and Rampage had a baby, and with big units on your side it kills almost anything. Deathgrip and Sacrifice answer their answer: respond to a bounce or a kill spell by killing your own big unit, get its Deathknell, draw cards, and their spell fizzles.",
      },
    ],
    deck: [
      {
        title: "Two drops that want to die",
        cards: ["Soaring Scout", "Carrion Dredger", "Gem Jammer", "Escaped Grayback"],
        body: "Soaring Scout channels a rune when it dies, Carrion Dredger leaves a Bird behind, Gem Jammer gives a unit Ganking and is the one two drop you are happy to draw late. Escaped Grayback kills one of your own for plus two, so the early bodies reach the trash on schedule and the Legend is live on turn three.",
      },
      {
        title: "The rest of the top end",
        cards: ["Darius, Trifarian", "Kai'Sa, Survivor", "Vi, Peacekeeper", "Dunebreaker"],
        body: "Darius and Kai'Sa accelerate, and the Legend can pay the accelerate cost too. Kai'Sa draws on conquer, in colours that do not draw. Vi, Peacekeeper ambushes in and stuns on attack. Dunebreaker is seven energy for seven might, enters ready when your hand is nearly empty, which in red yellow it often is, and draws two on hold.",
      },
      {
        title: "The one ofs",
        cards: ["Shady Spectacles", "Undying Legion", "Dockside Lock-Up", "Lost to the Sands"],
        body: "Shady Spectacles copies Ferrous Forerunner, and with this many runes the repeated equip is finally affordable. Undying Legion comes back from the trash for three and a Fury: discard fodder for Dominating, a body for the Spectacles. Dockside Lock-Up banishes the unit holding your battlefield, and banish gets around the usual protection. Lost to the Sands deals four or kills a gear.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer. Vanguard
    // Captain and Rek'Sai are discussed but are not on the plate, so they live in
    // the bodies rather than as entries.
    maybeboard: [
      {
        card: "Baited Hook",
        body: "The hook deck is a real Mordekaiser build. Hook units are strong for their cost because of their power costs, and Baited Hook cheats the power cost entirely. Miss the Hook and the Legend still plays them efficiently.",
      },
      {
        card: "Spectral Matron",
        body: "Brings back a three cost from the trash, ignoring its power cost. The Legend pays her own power cost too, so four energy and one power for Matron plus a free unit is pretty damn efficient. Vanguard Captain belongs in the same package.",
      },
      {
        card: "Trifarian Captain",
        body: "The all star of the set. Two energy: look at four, draw a unit or gear costing three or less with at most one power, recycle the rest. Hook decks can finally tutor the Hook, and the consistency helps the draw problem too.",
      },
      {
        card: "Immortal Phoenix",
        body: "When you kill a unit with a spell, pay one and a Fury to play him from the trash. The Legend pays the Fury, so every kill spell comes with a free three might Assault body. An Immortal Phoenix Iron Revenant build could exist.",
      },
      {
        card: "Falling Star",
        body: "Two energy and two Fury: deal three, twice. The kill spell that keeps replaying Immortal Phoenix, with Vengeance alongside it, in a build that spends power on removal while the Legend pays for the units.",
      },
      {
        card: "Commander Ledros",
        body: "Kill your own units as you play him and he costs a power less for each. Eight might with Deflect and Ganking as early as turn three, if the meta is light on purple. A pet card for a while; this might finally be the build.",
      },
      {
        card: "Forbidden Technique",
        body: "Two energy: ready a unit. When you play a card costing seven or more, play it from the trash for one and two Fury, then banish it. Play Dominating, kill something, ready him from the bin, attack and kill again.",
      },
      {
        card: "Jarvan IV, Royal Heir",
        body: "When he attacks, move a unit you control to his battlefield. Play Jarvan a turn early, play Dominating for the on play kill, then attack with Jarvan and bring Mord along for the attack trigger. Two kills in one turn.",
      },
      {
        card: "Firebrand Raider",
        body: "Other units enter ready. Raider on the board a turn early means Dominating enters ready: kill on play, move in, attack, kill again. The same idea as Jarvan without needing an attack to carry him.",
      },
      {
        card: "Burn Away",
        body: "Three energy and a power: banish a unit with three might or less, or a gear, and Burn 2. Flexible, answers gear, and the two cards milled keep the trash stocked for the Legend. The devs clearly wanted this one in Mordekaiser.",
      },
    ],
    question:
      "That is the first 40 for Mordekaiser. What brews are you working on, what did I nail, what did I miss, and what would you try next?",
  },
  // Ziggs, added 2026-10-16, fifth Radiance First 40. No script doc and no
  // decklist txt exist for this episode: the copy is condensed from the whisper
  // transcript of the 10-14 recording (`video review/10-14 F40 Ziggs/
  // transcripts/ziggs-verbatim.txt`; the show runs 06:32 to 28:35 of the source
  // and every timestamp below is source time) and the card text read off the
  // MAIN BOARD and MAYBE BOARD plates. Where the two disagree the card wins.
  "f40-ziggs": {
    slug: "f40-ziggs",
    epithet: "Hexplosives Expert",
    identity: {
      archetype: "Bomb control",
      // "This deck does require your cards to line up pretty significantly"
      // (12:31): most answers are a two or three card combination, Deflect
      // taxes every bomb separately, and the signature spell is "clunky" (9:29)
      // outside its moment.
      difficulty: "Tricky",
      short: [
        "Removal for wide and tall",
        "Draws through the deck quickly",
        "Four drop that defends at six",
      ],
      // The 2.1 mean energy cost derives to Fast, but that mean is three
      // zero-cost Seals and a pile of one-cost gear and gear removal, not
      // pressure. The episode's plan is to "get ahead on board and try and
      // slowly choke out your opponent" (15:03) with one might two drops, and
      // low might is a stated weakness (12:05). The curve lies in the opposite
      // direction to Renekton's, so it is overridden.
      speed: "Steady",
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. cover_crop.py --face 0.37 0.12 0.76 0.65 --head-fraction 0.48
    cover: { file: "Ziggs.png", height: "91%", left: "-22%", top: "-9%" },
    hook: "Do you like decks chock full of hard removal? Then check out the Hexplosives Expert.",
    strengths: [
      {
        title: "Chock full of removal",
        body: "Bombs are separate instances of two damage, so they split across a wide board or stack onto one big unit: kill one bomb and every other bomb you have there goes off with it. Shimmering Swimmer splits it further, two from the bomb at one battlefield and two on the back line, so the deck answers wide and tall alike.",
      },
      {
        title: "Deck velocity",
        body: "Detonate draws two off a gear you were happy to kill, Runeblade Anvil plays the top card of the deck when it lands and again when it leaves, and Treasure Trove draws when it goes. The deck pushes through itself quickly, which is how it finds the pieces that have to combo together.",
      },
      {
        title: "The chosen champion is insane",
        body: "Ziggs, Explosive is a four drop that defends at six by killing a friendly gear, the pattern of the now banned Draven, Vanquisher, and the gear it kills is often a bomb that takes their unit with it. Ziggs probably never reaches Draven's level, because the Legend is not as strong, but the champion alone is reason enough to think about playing him.",
      },
    ],
    weaknesses: [
      {
        title: "Deflect and spell immunity",
        body: "Bombs go off one at a time, so each one pays into Deflect separately. If they kill your bombs you are not forced to pay, but the damage is lost when the only target there has Deflect. Units that cannot be chosen by spells are worse still, because most of the deck deals its damage that way.",
      },
      {
        title: "Low might",
        body: "The spell heavy build's early units are small, there to work with the bombs, the gear and the spells rather than to fight. Ziggs, Explosive defending at six is the exception, and six is still not large in the grand scheme of Riftbound.",
      },
      {
        title: "The cards have to line up",
        body: "Everything combos with everything, which helps the pieces line up, but a given board usually needs a specific mix of two or three cards rather than one card that gets the job done. Even with the deck velocity, some hands just cannot answer what is in front of them.",
      },
    ],
    battlefields: [
      {
        card: "Void Gate",
        role: "Blind Battlefield",
        body: "Spells and abilities that hit a unit here deal one bonus damage. A damage removal deck gets far more from that than the opponent does, because your units are small enough to die to their spells either way. It works going first or second: they can play to the other side early, but anyone who wants to score fast enough eventually has to walk into it.",
      },
      {
        card: "Forbidding Waste",
        role: "Going First",
        body: "A unit defending alone here has minus two might. Conquer the battlefield they chose and leave the Waste for them to walk into, which sets up easy conquers later. With low might units you are not planning to hold often anyway, and the minus two drops bigger defenders into range of a bomb and your damage removal.",
      },
      {
        card: "Rakelstake",
        role: "Going Second",
        body: "The first time each player plays a unit or gear here each turn, they Predict. A bomb counts, so you Predict nearly every turn, which sets up the cards you draw and dig into and finds the specific combination the deck needs.",
      },
    ],
    core: [
      {
        title: "Gear worth blowing up",
        cards: ["Amateur Demolitionist", "Ziggs, Explosive", "Treasure Trove", "Runeblade Anvil"],
        body: "Bombs come from the Legend, the champion and Amateur Demolitionist: stack several on one battlefield for a big target, or pop a single one on something small. Treasure Trove draws a card and gives back a rune when it leaves, which keeps the hand healthy through the early power costs. Runeblade Anvil is a late game card that plays the top of your deck, and killing it with your own gear removal skips its cost.",
      },
      {
        title: "Ways to blow it up",
        cards: ["Shimmering Swimmer", "Detonate", "Acceptable Losses"],
        body: "Shimmering Swimmer is the best of them: kill a gear to deal two, so bomb plus Swimmer kills a four might unit, or a two drop that conquered plus something on the back line. Detonate kills a gear at slow speed and its controller draws two, the heart of the draw engine. Acceptable Losses makes each player kill a gear at action speed: pop a bomb mid combat to change the math, or take out their only gear.",
      },
    ],
    deck: [
      {
        title: "Pack of Wonders picks up everything",
        cards: ["Pack of Wonders", "Bewitching Spirit", "Bilgewater Tracker", "The List"],
        body: "Pack returns another friendly gear, unit or hidden card to hand, and in this deck that is everything. Bewitching Spirit is the classic pairing, a discard every replay to cull their hand. Amateur Demolitionist makes another bomb, Runeblade Anvil fires its leave trigger, Shimmering Swimmer blows up another bomb. The List names a tag and gives minus two, then a replay retargets it or doubles up, and Bilgewater Tracker deals one to each of two units to pick off tokens and small units alongside it.",
      },
      {
        title: "The top end",
        cards: ["Ekko, Revolutionary", "Morgana, Vindictive", "Detonation Amplifier", "Hexplosive Minefield"],
        body: "Ekko, Revolutionary is the finisher: he enters ready, conquers a battlefield your spells cleared, then discards one and pays one and a Fury to banish himself and replay at base, ready to conquer the other side. Morgana, Vindictive ambushes in and deals damage equal to the damage already marked on a unit, so a Falling Star into something too big for six becomes twelve, and her five might matters when a matchup comes down to might. Detonation Amplifier makes friendly Deathknells there trigger twice, doubling every bomb, and draws a card. One Hexplosive Minefield: kill all your bombs at once, then get them all back at end of turn. Clunky in multiples, massive when it lines up.",
      },
      {
        title: "Seals and the one ofs",
        cards: ["Seal of Rage", "Falling Star", "Piercing Light", "Satchel Charge"],
        body: "Eight Fury runes and three Seals pay the red power costs. Falling Star is the full three of, self explanatory in a damage removal deck. One Piercing Light deals two and two, repeatable for two energy and a Fury, which handles the four might units in the format, two drops and tokens. Satchel Charge is the cheeky one: when they attack into Ziggs, Explosive, kill a gear for plus two, then move him with Satchel Charge to find another fight with a fresh bomb, or drop in as a surprise defender against a greedy attack.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer. The
    // Miracle package (Rhasa, Battering Ram) is mentioned at 23:01 as something
    // any red purple deck can play and is deliberately not on the plate.
    maybeboard: [
      {
        card: "Noxus Hopeful",
        body: "Four might that costs two less once you have played another card. Outside a full Miracle shell there is spare energy in the mid game, and the extra beef helps against Deflect decks when the spell minigame stalls.",
      },
      {
        card: "Iron Ballista",
        body: "Exhaust to deal two to a unit at a battlefield, every turn, alongside the bombs and without spending cards from hand. Entering exhausted is a big detriment, and it ends up a little too slow.",
      },
      {
        card: "Whirlwind",
        body: "Each player may return a unit to hand, starting with the next player. Nothing is targeted, so it bounces the units your spells cannot choose and helps against the anti spell decks.",
      },
      {
        card: "Fizz, Trickster",
        body: "Replays a spell of three or less from your trash. The spell density is there, but the deck is gear focused, and a purple power cost fights the heavy red eight and four split the Falling Stars and Seals want.",
      },
      {
        card: "Switcheroo",
        body: "Swap the might of two units at one battlefield. You want to play it from hand more than hide it, and with this many small units and two purple power to pay it is hard to play here. One for a more purple deck.",
      },
      {
        card: "Lotus Trap",
        body: "Double all damage a unit takes this turn: bombs, Falling Stars and combat. Morgana, Vindictive does a similar job slightly better, but if the format gets taller, this marks a big unit for death.",
      },
      {
        card: "Star-Crossed",
        body: "An easy slam dunk for the sideboard that might belong in the main deck. Plenty of your units are worth bouncing, it buys time against a big unit, and it pairs with Bewitching Spirit.",
      },
      {
        card: "Shadows of the Past",
        body: "Return two units from the trash. The cheap units you sacrifice for points come back late, when the Seals have you on high rune counts, and two of them can combo, especially around Shimmering Swimmer.",
      },
      {
        card: "Lingering Animus",
        body: "Enters ready if a friendly unit or gear died this turn, and wiping their board usually kills a bomb. Two energy to punish with a score, and with Pack of Wonders it can score both battlefields after a wipe. A niche one of over the two drop count.",
      },
      {
        card: "An Offer You Can't Refuse",
        body: "Two energy at action speed: kill a gear and its controller gets an exhausted Gold. A more pointed Acceptable Losses for a format full of gear, and it still pops your own bomb mid combat. Refused here, maybe wrongly.",
      },
    ],
    question:
      "That is the first 40 for Ziggs. Did I miss something, and what are you cooking up with the Hexplosives Expert?",
  },
  // Orianna, added 2026-10-16, sixth Radiance First 40. No script doc exists for
  // this episode: the copy is condensed from Cas's verbatim mic transcript of
  // the 10-16 recording (`video review/10-16 F40 Orianna/transcripts/
  // orianna-verbatim.txt`; the show runs 06:08 to 30:54 of the source and every
  // timestamp below is source time) and the card text read off the MAIN BOARD
  // and MAYBE BOARD plates. Where the two disagree the card wins.
  "f40-orianna": {
    slug: "f40-orianna",
    epithet: "Lady of Clockwork",
    identity: {
      archetype: "Gear midrange",
      // No line in the episode rates the difficulty. Medium rather than Tricky:
      // the Legend is one decision a turn (pay one, animate a gear) and the
      // champion is a big early body; the depth is in the reaction-speed tricks
      // (the Heron and Battle Preparations line at 16:27, the Cloth Armor bluff
      // at 22:02) and in playing around a telegraphed Ball (12:48).
      difficulty: "Medium",
      short: [
        "Every gear doubles as a unit",
        "Three drop that defends at seven",
        "Signature gear that replaces itself",
      ],
      // The 2.5 mean energy cost derives to Steady, which matches a list that
      // plays for holds around a seven-drop Heron (29:47), so no override.
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. She turns to her right (the viewer's left), so she is
    // mirrored to face into the empty right half. cover_crop.py --face 0.36 0.00
    // 0.59 0.16 --head-fraction 0.38 --flip
    cover: { file: "Orianna.png", height: "238%", left: "-60%", top: "7%", flip: true },
    hook: "Want to animate your gear and send them in as units? This is the Legend for you.",
    strengths: [
      {
        title: "Every gear plays double duty",
        body: "At the start of your Main Phase, pay one and a friendly gear becomes a unit with might equal to its energy cost. Every gear still does what its text says, and in a pinch it becomes a unit to conquer with, or to push over a hold when you have no accelerate unit. That lets the deck run far more gear than any deck normally would.",
      },
      {
        title: "Strong early holds",
        body: "Orianna, Exquisite is three energy for four might with Shield, so she defends at five. She deals no combat damage unless a friendly gear is at her battlefield, but an Equipment attached to her counts. Pair her with any attachment and she holds for seven or more very early, which lets you control the pace of the game and keeps aggressive decks from running you over.",
      },
      {
        title: "Flexible game plans",
        body: "Play her aggressively, or play a slower, hold-centric late game around Astral Heron, with The Ball drawing a card every time it moves to keep your hand stocked. Nobody has settled on the best way to build Orianna yet, which makes her an exciting deck building puzzle.",
      },
    ],
    weaknesses: [
      {
        title: "Repeatable gear removal",
        body: "Calm protects gear well, with Defy and Not So Fast. The problem is removal that keeps coming: a Brittle Steel that comes back from the trash, or an Adaptatron that kills a gear every time it conquers. In a deck built on gear, losing them all puts you heavily on the back foot.",
      },
      {
        title: "Telegraphed power plays",
        body: "The Ball has to be deployed one turn before it can be animated the next, so it sits at a battlefield in plain sight. If they contest that battlefield heavily, animating it starts a showdown you can lose, and leaving it alone risks them holding there, which kills a Deploy gear anyway. The Ball is strong enough to be worth it; you just have to find ways around the counterplay.",
      },
    ],
    battlefields: [
      {
        card: "Ornn's Forge",
        role: "Blind Battlefield",
        body: "While you control it, the first gear you play each turn costs one less. Good for this deck going first or second, and often little use to most other decks. Strongest with the champion holding it early, where a one cost Equipment becomes free, but a two drop still gets value.",
      },
      {
        card: "Forge of the Fluft",
        role: "Going First",
        body: "While you control it, your Legend can exhaust to attach an Equipment you control to a unit you control. This list equips again and again, even moving Equipment that pays off the turn it attaches, and the Legend's ability never exhausts her. It scales, so it could go blind, but it shines going first.",
      },
      {
        card: "Veiled Temple",
        role: "Going Second",
        body: "When you conquer here, you may ready a friendly gear. Ready the animated gear that just conquered to send it back to base, or, with Ganking, on to conquer the other side. Going second, it sets up pushes over an opponent who went there, and double conquers all game.",
      },
    ],
    core: [
      {
        title: "The Ball and what to animate",
        cards: ["The Ball", "Frigid Jewel", "Mask of Foresight"],
        body: "The Ball is the bread and butter. Deploy it to a battlefield and it replaces itself: when you play or move it, draw one or deal two to enemy units there. Next turn, animate it and Ganking moves it for another draw, or two damage across a stacked battlefield. Frigid Jewel and Mask of Foresight are the early targets: the Jewel gives plus two when you draw your second card each turn, and an animated Mask fights alone as a three.",
      },
      {
        title: "Seven might on defense",
        cards: ["Orianna, Exquisite", "Cloth Armor"],
        body: "Orianna, Exquisite is three energy for four might with Shield, so she defends at five, but deals no combat damage unless a friendly gear is at her battlefield. An Equipment attached to her counts. Cloth Armor costs one, attaches at reaction speed with Quick-Draw and adds Shield 2, so she defends at seven. Holding the blind battlefield makes it free, so an attack into her is a blowout even when you look tapped out, and once people know, you can bluff it.",
      },
    ],
    deck: [
      {
        title: "Astral Heron and Battle Preparations",
        cards: ["Astral Heron", "Battle Preparations", "Sterak's Gage", "Brutalizer"],
        body: "Astral Heron is why this is a Heron build: while it is at a battlefield, the first card you play each turn makes your next card cost two energy and two power less. Play a hidden card to trigger it, then Battle Preparations for free: show off a gear, which as Orianna you always have, give plus two, and ready two runes for more interaction. Sterak's Gage adds plus three, attaches at reaction speed on defense and re-equips to whatever you animate. Brutalizer gives plus three the turn it attaches, so you can conquer when you need to.",
      },
      {
        title: "Finding the right gear",
        cards: ["Command: Attack", "Patched Porobot", "Zhonya's Hourglass", "Back Off"],
        body: "Command: Attack does two jobs. It moves a Deploy gear to a battlefield, so with two Balls out, move the one you did not animate for two damage, then move the animated one for two more. Or it looks at the top five and draws a gear: Brutalizer for plus three, Mask of Foresight for plus one, Sterak's Gage, or The Ball itself. Patched Porobot is the lone two drop unit, and with three other gear out it draws a card. Zhonya's Hourglass and Back Off are the hidden cards that switch Astral Heron on: the Hourglass protects the Heron or the Ball, and Back Off stuns and draws when played from hand.",
      },
      {
        title: "Three of the best, and a Helm",
        cards: ["Defy", "Discipline", "Stupefy", "Helm of Suppression"],
        body: "Defy, Discipline and Stupefy at three each: three of the best cards in the game, and hard to leave out. Discipline and Stupefy each draw a card, which triggers Frigid Jewel, so an early animated gear can swing for a lot of might. Defy protects your gear, though the right count may depend on the meta. One Helm of Suppression makes opponents' spells cost one more, or one energy and one power more once empowered: an easy cut in some formats, and very tough for spell heavy decks.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer,
    // ordered here the way Cas groups them (pre-show 2:28 to 3:37, maybe board
    // 24:54 to 30:15). Orianna, Mechanical Marvel is discussed as the other
    // champion (9:00) and is not on the plate.
    maybeboard: [
      {
        card: "Ornn, Forge God",
        body: "Go further into gear with units that hold up on their own. Deflect 2, plus one might for each friendly gear, and Weaponmaster equips one of your Equipment to him on play at a discount. Hard to deal with, even for the gear destruction decks.",
      },
      {
        card: "Plaza Guardian",
        body: "Ten energy for eight might with Deflect, costing one less for each gear you control. Stack enough gear on your back line and it lands cheaply, and like Ornn, Forge God it is a hard unit to answer.",
      },
      {
        card: "Spirit of the Forge",
        body: "Return a friendly gear to hand as you play it and it enters ready with plus might equal to that gear's energy cost. Pick up an unanimated Ball and it is a ready nine might unit for six and a power, and the Ball's play trigger comes back. A pet card that may finally have a home.",
      },
      {
        card: "Thousand-Tailed Watcher",
        body: "Accelerate, and every enemy unit gets minus three might this turn, to a minimum of one. The control package with Bellows Breath for big wide boards like Kennen's, and moving a Ball afterwards deals two to every enemy unit there.",
      },
      {
        card: "Bellows Breath",
        body: "Deal one to up to three units at the same location, with Repeat to do it again. Alongside Thousand-Tailed Watcher it answers the wide boards that were hard to deal with before.",
      },
      {
        card: "Jayce, Man of Progress",
        body: "Kill a friendly gear when he enters, then play a gear costing up to seven from hand that turn, ignoring its energy cost. Blue green has none of the biggest gear to cheat, but trading a Gold, a Cloth Armor or a Porobot about to die for an early Ball is a cheeky one or two of.",
      },
      {
        card: "Card Sharp",
        body: "You and each opponent may make an exhausted Gold, and you get another for every opponent who does. Gold for Jayce, plus a funny turn one play going second: the Legend turns the Gold into a unit next turn for a double conquer. Probably not often, but fun.",
      },
      {
        card: "Guardian Angel",
        body: "Equip it to the animated Ball: if the Ball would die, Guardian Angel dies instead and the Ball is healed, exhausted and recalled. Other units can share the board without Zhonya's Hourglass misfiring, and it even saves the Ball from Thermo Beam.",
      },
      {
        card: "Hush",
        body: "Counter a spell with a power cost of two or more. That includes Thermo Beam, which red will reach for if Orianna turns out to be good.",
      },
      {
        card: "Ornn, Blacksmith",
        body: "When you play him or when he holds, look at the top four and draw a gear. A Heron list plays for holds, so he keeps drawing. A world exists where he fits this exact list; it came down to slots.",
      },
    ],
    question:
      "That is the first 40 for Orianna. What did I miss, and what are you cooking up with the Lady of Clockwork?",
  },
  // K'Sante, added 2026-10-17, seventh Radiance First 40. No script doc exists
  // for this episode: the copy is condensed from Cas's verbatim mic transcript
  // of the 10-17 recording (`video review/10-17 F40 KSante/transcripts/
  // ksante-verbatim.txt`; the show runs 0:35 to 26:58 of the source, every
  // timestamp below is source time, and the off-script stretches and the first
  // outro take, 25:10 to 26:09, are ignored) and the card text read off the
  // MAIN BOARD and MAYBE BOARD plates. Where the two disagree the card wins.
  // The catalog's rules text for Irresistible Faefolk is wrong (it carries a
  // "choose two units" fight effect); the printed card, on the plate, reads
  // "When I move to a battlefield, you may move an enemy unit to that
  // battlefield", and the copy follows the print.
  "f40-ksante": {
    slug: "f40-ksante",
    epithet: "Pride of Nazumah",
    identity: {
      // "a lot more of a tempo-focused K'Sante build that wanted to play a lot
      // more aggressively" (17:42), built to "lean into the legend ability"
      // (6:29) by turning Shield into Assault.
      archetype: "Shield tempo",
      // No line in the episode rates the difficulty. Tricky rather than Medium:
      // the plan is positional (pull enemies into a tank wall, steer damage with
      // Tank, pivot units home and back in to re-trigger Armored Tusker and
      // Irresistible Faefolk), the Legend has to pick one unit a turn, and the
      // thin card draw (6:04) punishes a misstep.
      difficulty: "Tricky",
      short: [
        "Big defense that attacks too",
        "Pulls enemies into a tank wall",
        "Champion that swings for ten",
      ],
      // The 2.44 mean energy cost derives to Steady, just over the 2.4 line for
      // Fast. Cas calls the build tempo-focused, but it plays for holds behind
      // Shield units (Grove going first, 7:28), so no override.
    },
    // Riot render from overlaysoftware/RESOURCES/LEGENDS-LARGE-CENTERED, cropped
    // to its alpha box. He already turns toward the viewer's right, into the
    // empty half, so no flip. cover_crop.py --face 0.605 0.085 0.735 0.23
    // --head-fraction 0.36
    cover: { file: "KSante.png", height: "248%", left: "-135%", top: "-13%" },
    hook: "Is the best offense a good defense, or the other way around? K'Sante tries to do both.",
    strengths: [
      {
        title: "Defense that turns into offense",
        body: "The Legend pays one and exhausts to give a friendly unit Assault equal to its Shield. Defensive cards like Block, which gives Shield 3 and Tank, are above rate already, and now that Shield retakes battlefields on offense too, something Master Yi, the earlier Calm and Body Legend, always struggled with. The extra energy is the cost, but a deck that draws few cards often has energy to spare.",
      },
      {
        title: "Checkmate board states",
        body: "Plenty of strong defensive options, and plenty of cards that pull enemy units to your boards. When you defend with that much might, pulling units in and clearing them away is very hard for the opponent to play around, and it sets up attacks that are hard to answer. Calm's counterspells stop the spells that would break it up.",
      },
      {
        title: "A champion that snowballs",
        body: "K'Sante, Dauntless doubles the Shield of a unit at his battlefield when he attacks or defends, so even a little extra Shield snowballs. Give him a Nazuman Ntofo and his Shield goes from one to three, doubled to six: he defends at ten might, and with the Legend he attacks at ten too.",
      },
    ],
    weaknesses: [
      {
        title: "Damage based removal",
        body: "Units with high Shield tend to have low base might, and Shield does nothing against damage based removal, so spells like Falling Star take them out easily.",
      },
      {
        title: "One big attacker",
        body: "The Legend pumps one unit at a time, so K'Sante wants to attack with a single big unit rather than a wide board. That leaves him very exposed to single target answers: Star-Crossed, Rebuke, kill spells and stuns.",
      },
      {
        title: "Card draw",
        body: "The classic weakness of Calm and Body: drawing cards is something you have to find a way to supplement.",
      },
    ],
    battlefields: [
      {
        card: "Amateur Recital",
        role: "Blind Battlefield",
        body: "When you hold here, you may move a unit at a battlefield to its base. The big Shield units protect themselves while they hold, then come home and attack the next turn with the Legend's ability, and every move home is one more trigger for the deck's on-move effects.",
      },
      {
        card: "Grove of the God-Willow",
        role: "Going First",
        body: "When you hold here, draw 1. Card draw is the usual problem for Calm and Body, and going first this deck wants to move in early and confirm holds, so a card for every hold makes a ton of sense.",
      },
      {
        card: "Kinkou Temple",
        role: "Going Second",
        body: "Units here with Tank have plus one might. With eight Tank units and a spell that hands out more, the bonus lands nearly every game, and basically no other deck gets any use out of it. A decent starting point among several ideas for going second.",
      },
    ],
    core: [
      {
        title: "Shield, turned into Assault",
        cards: ["K'Sante, Dauntless", "Nazuman Ntofo", "Ntofo Strikes"],
        body: "The Legend pays one and exhausts to give a friendly unit Assault equal to its Shield. Nazuman Ntofo is nearly K'Sante's signature gear: Shield 2, equipped for an energy instead of a power. On K'Sante, Dauntless, who doubles a unit's Shield when he attacks or defends, that is ten might either way. Ntofo Strikes adds Shield 2 at action speed, then deals damage equal to its Shield to an enemy unit.",
      },
      {
        title: "Pull them into the wall",
        cards: ["Mutated Mouser", "Irresistible Faefolk", "Blitzcrank, Impassive", "Armored Tusker"],
        body: "Tank steers the damage: Mutated Mouser, Armored Tusker and Blitzcrank, Impassive all carry it. Irresistible Faefolk pulls an enemy unit along when it moves to a battlefield, and Blitzcrank pulls one in when played to a battlefield, then returns to hand when he holds. Armored Tusker deals damage equal to its Shield whenever it moves, even home: three on its own, five with a Nazuman Ntofo.",
      },
    ],
    deck: [
      {
        title: "More Shield, more Tank",
        cards: ["Towering Combatant", "Block", "Charm", "Nidalee, Cat Form"],
        body: "Towering Combatant is another Shield 2 Tank body. Block is hidden, gives Shield 3 and Tank at action speed, and decides where their damage goes, or turns into Assault on offense. Charm is the cheap spell that moves an enemy unit into the wall. Nidalee, Cat Form is the card draw answer: ambush her into a fight behind the tanks, which take the damage first, and she wins the combat and draws.",
      },
      {
        title: "Pivots and card flow",
        cards: ["Stoic Ferryman", "First Mate", "Scuttle Crab", "Discipline"],
        body: "Stoic Ferryman is an above rate four drop that defends at five and attacks for five with the Legend. Played to a battlefield, it sends a big unit there home to conquer the other side, or resets Irresistible Faefolk to pull again. First Mate readies another unit, so even after they hold or clear your board, play a unit and push it straight in. Scuttle Crab and Discipline each draw a card, which this deck always wants.",
      },
      {
        title: "A counter and the one ofs",
        cards: ["Defy", "Back Off", "Onslaught", "Punch First"],
        body: "Defy is the Calm counterspell that protects the setup. One Back Off adds hidden diversity next to Block: stun a unit, and draw when played from hand. One Onslaught for plus six to break larger boards, and its Flow makes it two cards in one. One Punch First: incredibly strong, but its two Body power fights a deck that needs five or six Calm runes to land K'Sante, Dauntless on turn two.",
      },
    ],
    // The MAYBE BOARD plate: ten singles the episode hands to the viewer,
    // ordered here the way Cas walks them (16:59 to 25:10). K'Sante, Courageous
    // is discussed as the other champion (3:20) and is not on the plate.
    maybeboard: [
      {
        card: "Astral Heron",
        body: "Worth considering in any K'Sante build, leaning a little heavier on hidden cards to switch it on, with Zhonya's Hourglass alongside the Heron package. The best K'Sante builds may well end up built around it.",
      },
      {
        card: "Rengar, Trophy Hunter",
        body: "A classically strong Body card: Ambush, and he can be played to a battlefield with enemy units even when you have none there. A way back onto the board when you fall behind, and any Body deck should at least consider him.",
      },
      {
        card: "Not So Fast",
        body: "Feels almost necessary, in the sideboard or the main deck. It answers the damage removal the deck is weak to, like Falling Star, and the cards that beat a single big unit: Rebuke, Switcheroo and Star-Crossed. Probably a slam dunk.",
      },
      {
        card: "Ruin Runner",
        body: "Five might for six that cannot be chosen by enemy spells and abilities, so it dodges the removal and single target answers the deck is weak to. Even to an extent, a card for any K'Sante build.",
      },
      {
        card: "Hunting Blind",
        body: "One of Radiance's new Deploy gear: when you play it, move an enemy unit to its battlefield, and friendly units there have Shield 2 for as long as it stays. A pseudo charm that sticks around, but a deck that draws few cards gets into trouble drawing Blinds without enough units. Could be a one of.",
      },
      {
        card: "Iascylla",
        body: "When she holds, at the start of your next Main Phase, move an enemy unit to her battlefield: hide her behind the tanks and pull something in every turn. Too often a worse Blitzcrank, Impassive, though. Seven energy for six might falls behind on tempo, so she is for locking out a game you are already winning.",
      },
      {
        card: "Yuumi, Magical Cat",
        body: "When she attacks or defends, another unit there gets plus three might and Tank, so a big Shield unit without Tank, like K'Sante, Dauntless, becomes the wall. The power cost is what kills her, and four energy with no power cost would have been the better deal.",
      },
      {
        card: "Staunch Survivor",
        body: "Assault 2 and Shield 2 on a two drop, so with the Legend she swings for six. Spending power on turn one is hard, so in a lower curve tempo K'Sante she is a turn two or three play that builds might on board while you keep energy up for tricks.",
      },
      {
        card: "Consult the Heavens",
        body: "One energy at reaction speed for Shield 2, which turns into Assault on offense, and Predict smooths the draws. But a deck that draws few cards and already runs Defy and Charm runs out of steam on a hand of one energy tricks.",
      },
      {
        card: "Stalwart Goatherd",
        body: "A main deck answer to gear: Shield 2, and when you play it, kill a gear costing four or less, which covers almost any Equipment and plenty of the format's best gear. Still an on-rate unit for K'Sante on offense and defense.",
      },
    ],
    question:
      "That is the first 40 for K'Sante. What did I miss, and what does the best Pride of Nazumah build look like to you?",
  },
};

export function first40For(slug: string): First40Content | undefined {
  return FIRST40[slug];
}
