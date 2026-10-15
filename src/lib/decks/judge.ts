// Judge's Corner carousel copy, authored per episode.
//
// SOURCING RULE, and it is the whole reason this file is hand-written rather
// than generated: every verdict below traces to Riot's published FAQ document,
// not to the transcript. The machine transcript is a good index of WHICH
// rulings the episode covers and where the emphasis went, but it garbles rules
// language ("key barrier", "crushing sands", "spell songer") and a judge
// speaking off the cuff compresses. Where the episode and the document differ
// in wording, the document wins, the same way the printed card wins over the
// script in the First 40 pipeline.
//
// Source document: "Vendetta Rules FAQ and Clarifications", Rules and
// Releases, 8/13/2026. Episode: judgereview-vendetta.mp4, recorded 8/14/2026.
// Line references in the comments are that document's own text.

export interface JudgeContent {
  slug: string;
  series: string;
  title: string;
  scope: string;
  hook: string;
  guest: { name: string; credential: string };
  cover: {
    kind: "legend" | "cutout" | "portrait";
    file: string;
    height: string;
    left: string;
    top: string;
    flip?: boolean;
  };
  board: {
    headline: string;
    stats: { label: string; value: string }[];
    short: string[];
    credits: { label: string; names: string }[];
  };
  rulings: {
    id: string;
    question: string;
    verdict: string;
    body: string;
    /** Set when `body` is quoted verbatim. See JudgeRuling.source. */
    source?: string;
    cards: string[];
  }[];
  roundup: { eyebrow: string; title: string; notes: { card: string; verdict: string; body: string }[] };
  outro: { line: string; ask: string };
}

export const JUDGE_EPISODES: JudgeContent[] = [
  {
    slug: "judge-vendetta-faq",
    // Locked series string. The packaging notes are explicit that exact,
    // unchanging series naming is what wins the search real estate, so this
    // does not drift to "Judge Corner" or "The Judge's Corner".
    series: "Judge's Corner",
    title: "The Vendetta Rules FAQ",
    scope: "Riftbound: Vendetta",
    hook: "Riot answered the arguments and walked back one of its own rulings. The five that change your next event.",
    guest: {
      // The chip is a credential stamp, not a headline, so it stays short:
      // "Level 3 Riftbound judge" ran two thirds of the cover's width and
      // competed with the title. The full credential lives on the board slide.
      name: "Grenton",
      credential: "Level 3 judge",
    },
    // The guest's own studio cut-out, supplied with alpha and cropped here to
    // its bounding box (public/judge/grenton-headshot.png, 1366x2421).
    //
    // Measured with the skill's cover_crop.py, not eyeballed:
    //   cover_crop.py public/judge/grenton-headshot.png \
    //     --face 0.335 0.025 0.615 0.245 --head-fraction 0.24
    //
    // The head fraction is deliberately below the First 40 range (0.28 to
    // 0.45). Those are full-body legend cut-outs that bleed off every edge; this
    // is a posed waist-up shot, and cropping it to a First 40 head size throws
    // away the suit and the Regional Qualifier badge, which are the credential
    // made visible. Left and top are then nudged off what the tool returns:
    // right, so the arrow cluster stays readable in the top left, and up, so
    // the badge clears the scrim while the clasped hands fall into it.
    // top is 3% rather than the 1% the head fraction wants: a legend cut-out is
    // supposed to bleed off the top, but a posed headshot with the crown
    // clipped just looks like a framing error.
    cover: { kind: "cutout", file: "grenton-headshot.png", height: "109%", left: "30%", top: "3%" },
    board: {
      headline: "Five rulings",
      stats: [
        { label: "SOURCE", value: "Riot FAQ" },
        { label: "PUBLISHED", value: "Aug 13" },
        // Was "RULED BY / L3 judge", which the credit block directly beneath it
        // now says at greater length. This carries the urgency instead:
        // Grenton opens by framing the FAQ's timing as giving players "about a
        // whole week" before the regional qualifier in Spain, where he is an
        // assistant head judge.
        { label: "BEFORE", value: "Barcelona" },
      ],
      // Fragments, not sentences. Slide 2 answers "what is in this" in about a
      // second; the rulings themselves do the explaining.
      short: [
        "Riot reversed one of its own",
        "A wrong order costs you damage",
        "Two cards quietly got better",
      ],
      // Real people, so these names are OWNER-CONFIRMED (2026-08-14) and do not
      // come from the transcript. Whisper hears the crew as "max link uh aim
      // and stephen doen" at 1:40 and "aim link max and uh steven duen" at
      // 63:08; both are mangled handles, and PACKAGING.md's description block
      // still carries the transcript's version. Do not "correct" these back
      // towards what the audio sounds like.
      credits: [
        { label: "Broken down by", names: "Grenton, Level 3 Riftbound judge" },
        { label: "Documents prepped with", names: "Doowan, Fevolant, Zelink42 and Maxamix" },
      ],
    },
    rulings: [
      {
        // Riot's own words, unedited. An earlier draft condensed this and got
        // it backwards: it said "attaching is a replacement effect", when the
        // FAQ says Svellsongur's ABILITY is the replacement effect, replacing
        // the attach event with that event plus the copy. On a layering ruling
        // published under a judge's name, the document's phrasing is the only
        // safe phrasing, so this slide quotes rather than condenses.
        id: "reversal",
        question: "Riot reversed its own answer",
        verdict: "Svellsongur on Aphelios does not trigger twice.",
        body: "These events are not simultaneous. The attach event executes first, and then whatever event is instructed by the replacement effect is executed. Thus, the answer in the Spiritforged FAQ is no longer true: if you attach Svellsongur to Aphelios, he will not trigger twice. Svellsongur doesn't have the copied effect text when the attach event executes.",
        source: "Riot Games, Vendetta Rules FAQ and Clarifications",
        cards: ["Svellsongur", "Aphelios, Exalted"],
      },
      {
        // Document: "You can order the replacement effects on your unit. If Ki
        // Barrier is first, your unit will take no damage and you will have 3
        // damage prevention remaining on your unit. If Lotus Trap is first,
        // your unit will take 1 damage and will have no damage prevention
        // remaining on your unit."
        id: "order",
        question: "There is a right order and a wrong one",
        verdict: "Ki Barrier first. You get to choose.",
        body: "Your 4 Might unit has both played on it and runs into a 4 Might defender. You control the unit, so you pick which replacement effect applies first. Ki Barrier first: no damage taken, 3 prevention still left. Lotus Trap first: the 4 doubles to 8, the barrier eats 7, and 1 damage gets through with nothing left over.",
        cards: ["Ki Barrier", "Lotus Trap"],
      },
      {
        // Rebuttal reads "gain control of it and you may make new choices for
        // it", which is not countering, so an Empowered Mel's uncounterable
        // clause never applies. The cost-4 ceiling is on the card and stays in
        // the copy: without it the line oversells.
        id: "mel",
        question: "The Mel mirror just got funky",
        verdict: "You cannot counter it. You can steal it.",
        body: "An Empowered Mel makes your spells and abilities uncounterable. Rebuttal does not counter: pay the Rune and you gain control of the spell and may make new choices for it. It only reaches spells costing 4 or less, and once you change one choice, every remaining choice on that spell has to be legal too.",
        cards: ["Mel, Newly Awakened", "Rebuttal"],
      },
    ],
    roundup: {
      eyebrow: "Also in the FAQ",
      title: "Two cards that quietly got better",
      notes: [
        {
          // Document: "Crumbling Sands uses the 'finalize' meaning of play …
          // even if that spell was countered … That means it can counter the
          // first spell played, as long as another spell was played by an
          // opponent after that one."
          card: "Crumbling Sands",
          verdict: "It can counter the first spell they played.",
          body: "It only needs an opponent to have finalized another spell this turn, and a spell that got countered still counts.",
        },
        {
          // Document: "In the case of Heisho, it doesn't specify any units
          // whose deflect to ignore, so you ignore all instances of deflect on
          // units." Applies only to the spell or ability that chose something
          // at Heisho.
          card: "Heisho, Shell of the World",
          verdict: "It turns deflect off everywhere, not just there.",
          body: "While that spell or ability chooses something at Heisho, you ignore every instance of deflect on units while paying for it.",
        },
      ],
    },
    outro: {
      line: "That is the Vendetta FAQ, ruled on by a Level 3 judge.",
      ask: "Got a ruling that is not in here? Ask in the comments. Grenton answers them himself.",
    },
  },
];

export function judgeFor(slug: string): JudgeContent | undefined {
  return JUDGE_EPISODES.find((e) => e.slug === slug);
}
