// Build the per-domain "max rarity" data for the domain guide graphics.
//
//   npx tsx scripts/cube/sync-domains.ts
//
// The sheet's Card List is the post-Unleashed, pre-Vendetta build; the Vendetta
// card swaps live only in the Change Log. This script holds both, applies the
// patch, and only then looks up rarity, so the guides describe the box as it is
// today rather than as it shipped. Riftbound's printed rarity ladder is
// Common < Uncommon < Rare < Epic (Promo and Showcase are printings, not
// rarities), so "max rarity" means each domain's Epics.
//
// Writes src/remotion/cube/domains.generated.ts and vendors art for every Epic
// to public/cube-cards/ (same pool the other cube graphics use).
import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const ART_DIR = path.join(process.cwd(), "public", "cube-cards");
const GENERATED = path.join(process.cwd(), "src", "remotion", "cube", "domains.generated.ts");

type Domain = "Fury" | "Calm" | "Mind" | "Body" | "Chaos" | "Order";

// ── The Card List, column by column (post-Unleashed base build) ─────────────

const BASE_LISTS: Record<Domain, string[]> = {
  Fury: [
    "Blood Rush", "Cleave", "Hextech Ray", "Vault Breaker", "Blast Corps Cadet", "Mischievous Marai",
    "Gem Jammer", "Incinerate", "Inferna", "Pouty Poro", "Void Hatchling", "Against the Odds",
    "Upstage Comedy", "Long Sword", "Piercing Light", "Vi, Destructive", "Bushwack", "Sudden Storm",
    "Falling Star", "Grim Apothecary", "Iron Ballista", "Pyke, Dockside Butcher", "Rek'Sai, Breacher",
    "Undying Legion", "Prepared Neophyte", "Immortal Phoenix", "Rengar, Pouncing", "Void Seeker",
    "Eager Drakehound", "Katarina, Reckless", "Draven, Vanquisher", "Kai'Sa, Survivor", "Noxus Hopeful",
    "Rell, Magnetic", "Square Up", "Vi, Hotheaded", "Assembly Rig", "Perched Grimwym",
    "Jhin. Murderous Artist", "Red Brambleback", "Rengar, Unseen", "Vayne, Hunter", "Battering Ram",
    "Arena Kingpin", "Blazing Scorcher", "Darius, Trifarian", "Draven, Showboat", "Brynhir Thudersong",
    "Ferrous Forerunner", "Raging Firebrand", "Revna the Lorekeeper", "Sky Splitter", "Inviolus Vox",
    "Kadregrin the Infernal", "Volibear, Furious",
  ],
  Calm: [
    "Combat Experience", "Doran's Shield", "En Garde", "Soul Sword", "Charm", "Defy", "Poro Snax",
    "Wuju Apprentice", "Apprentice Smith", "Brutalizer", "Clockwork Keeper", "Desert's Call",
    "Discipline", "Thwonk!", "Feral Strength", "Guardian Angel", "Honeyfruit", "Lonely Poro",
    "Mask of Foresight", "Mutated Mouser", "Scuttle Crab", "Stalwart Poro", "Not So Fast",
    "Skyward Strike", "Back Off", "Find Your Center", "Nami, Headstrong", "Solari Shieldbearer",
    "Heart of Dark Ice", "Janna, Savior", "Last Stand", "Mosstomper", "Svellsongur", "Sterak's Gage",
    "Wizened Elder", "Frisky Hunter", "Stellacorn Herder", "Aphelios, Exalted", "Herald of Spring",
    "Tricksy Tentacles", "Sona, Harmonious", "Irelia, Fervent", "Lillia, Protector of Dreams",
    "Blitzcrank", "Ivern, Nurturer", "Lee Sin, Ascetic", "Ornn, Blacksmith", "Monch", "Leona, Zealot",
    "Alpha Wildclaw", "Yasuo, Remorseful", "Tasty Faefolk", "Vilemaw", "Whiteflame Protector",
    "Master Yi, Unstoppable",
  ],
  Mind: [
    "Orb of Regret", "Cloth Armor", "Retreat", "Stupefy", "Bellows Breath", "Downstage Dramatics",
    "Frigid Touch", "Garbage Grabber", "Icevale Archer", "Keeper of the Mask", "Petal Pixie",
    "Plundering Poro", "Ravenbloom Student", "Turn to Dust", "Watchful Sentry", "Convergent Mutation",
    "Smoke Screen", "Sprite Fountain", "Card Sharp", "Chakram Dancer", "Diana, Lunari",
    "Eager Apprentice", "Eclipse", "Energy Conduit", "Teemo, Strategist", "Lecuring Yordle",
    "Lillia, Fae Fawn", "Pit Crew", "Sprite Call", "Wages of Pain", "World Atlas", "Temporal Portal",
    "Ahri, Inquisitive", "Crescent Strike", "Consult the Past", "Deadly Flourish", "Dropboarder",
    "LeBlanc, Everywhere at Once", "Blue Sentinel", "Ezreal, Dashing", "Rocket Barrage",
    "Sprite Mother", "Falling Comet", "Sprite Burst", "Ekko, Recurrent", "Hwei, Brooding Painter",
    "Ornn, Forge God", "Kai'sa, Evolutionary", "Progress Day", "Singularity", "Sprite Queen",
    "Thousand-Tailed Watcher", "Unchecked Power", "Dr. Mundo, Expert", "Time Warp",
  ],
  Body: [
    "Blood Rose", "Warmog's Armor", "Sabotage", "Punch First", "Cithria of Cloudfield",
    "Demacian Diplomat", "Gemhand Hunter", "Grim Resolve", "Mobilize", "Pit Rookie", "Sea Monkey",
    "Veteran Poro", "Dragonsoul Sage", "Challenge", "Show of Strength", "Arena Bar", "Boneshiver",
    "Crowd Favorite", "First Mate", "Kinkou Initiate", "Lucian, Merciless", "Marching Orders",
    "Fiora, Peerless", "Nidalee, Cat Form", "Nilah, Joyful Ascetic", "Akshan, Mischievious",
    "Catalyst of Aeons", "Master Yi, Tempered", "Trinity Force", "Wildclaw Shaman",
    "Herald of the Scales", "Kinkou Monk", "Primal Strength", "Qiyana, Victorius", "Spoils of War",
    "Poppy, Paragon", "Voracious Gromp", "Dune Drake", "Kha'Zix, Evolving Hunter",
    "Miss Fortune, Captain", "Rengar, Trophy Hunter", "Sett, Brawler", "Carnivorous Snapvine",
    "Ruin Runner", "Arachnoid Horror", "Udyr, Wildman", "Direwing", "Fae Dragon", "Master Yi, Honed",
    "Anivia, Primal", "Gentle Gemdragon", "Deadbloom Predator", "Mountain Drake", "Dazzling Aurora",
    "Elder Dragon",
  ],
  Chaos: [
    "Called Shot", "Evelynn, Entrancing", "Gust", "Stacked Deck", "Existential Dread", "Flash",
    "Hard Bargain", "Isolate", "Mister Root", "Mystic Poro", "Overzealous Fan", "Pack of Wonders",
    "The Syren", "Tideturner", "Traveling Merchant", "Treasure Hunter", "Windsinger",
    "Heedless Resurrection", "Ride the Wind", "Sinister Poro", "Rebuke", "Switcheroo",
    "Bewitching Spirit", "Boots of Swiftness", "Edge of Night", "Evershade Stalker",
    "Insightful Investigator", "Last Rites", "Lunar Boon", "Pyke, Returned", "Sneaky Deckhand",
    "Ezreal, Prodigy", "Fizz, Trickster", "Teemo, Scout", "Star-Crossed", "Twisted Fate, Gambler",
    "Vex, Apatheic", "Annie, Stubborn", "Blast Cone", "Cursed Sarcophagus", "Diana, No Longer Human",
    "Kha'Zix, Mutating Horror", "Miss Fortune", "Nocturne", "Sivir, Mercenary", "Ember Monk",
    "Conscription", "Draven, Audacious", "Angler Beast", "Vex, Cheerless", "Mindsplitter", "Downwell",
    "Soulgorger", "Rhasa the Sunderer", "Baron Nashor",
  ],
  Order: [
    "Eye of the Herald", "Sacrifice", "Carrion Dredger", "Daring Poro", "Deathgrip",
    "Enthralling Protector", "Honest Broker", "Rally the Troops", "Sacred Shears", "Shadow's Call",
    "Shepherd's Heirloom", "Soaring Scout", "Trifarian Gloryseeker", "Unsung Hero", "Cull the Weak",
    "Hidden Blade", "Salvage", "Call to Glory", "Heroic Charge", "Loyal Poro", "Galio, Indefeatable",
    "Karthus, Eternal", "LeBlanc, Fragmented", "Shen, Kinkou", "Xin Zhao, Vigilant",
    "Vanguard Captain", "Azir, Sovereign", "B.F Sword", "Fiora, Victorius", "Lux, Crownguard",
    "Leona, Determined", "Renata Glasc, Industrialist", "Sett, Kingpin", "Soraka, Wanderer",
    "Viktor, Leader", "Spectral Matron", "Ultrasoft Poro", "Drag Under", "Glasc Mixologist",
    "Machine Evangel", "Rek'Sai, Swarm Queen", "Ashe, Focused", "Vi, Peacekeeper", "Imperial Decree",
    "Recruit the Vanguard", "Karma, Collector", "Poppy, Defender of the Meek", "Corina Veraza",
    "Vanguard Armory", "Divine Judgment", "Rift Herald", "Harnessed Dragon", "Trove Golem",
    "The Ruination", "Atakhan",
  ],
};

// ── The Vendetta 7/17 card swaps, colour column mapped to domain ────────────
// Green=Calm, Blue=Mind, Orange=Body, Purple=Chaos, Yellow=Order, Red=Fury —
// verified by checking each removed card against the column it sits in.

const VENDETTA_SWAPS: { domain: Domain; add: string; remove: string }[] = [
  { domain: "Calm", add: "Mournful Witness", remove: "Clockwork Keeper" },
  { domain: "Calm", add: "Twilight Shroud", remove: "En Garde" },
  { domain: "Calm", add: "Hand Hammer", remove: "Feral Strength" },
  { domain: "Mind", add: "Cloud Drake", remove: "Dr. Mundo, Expert" },
  { domain: "Mind", add: "Dredge Up", remove: "Downstage Dramatics" },
  { domain: "Mind", add: "Questionable Tome", remove: "Temporal Portal" },
  { domain: "Mind", add: "Apprentice Mage", remove: "Eager Apprentice" },
  { domain: "Mind", add: "Grumpy Rockbear", remove: "LeBlanc, Everywhere at Once" },
  { domain: "Body", add: "Brutal Hunter", remove: "Spoils of War" },
  { domain: "Body", add: "Legion Marauder", remove: "Veteran Poro" },
  { domain: "Body", add: "Gutteral Roar", remove: "Marching Orders" },
  { domain: "Body", add: "Platewurm Egg", remove: "Show of Strength" },
  { domain: "Body", add: "Tools of Empire", remove: "Trinity Force" },
  { domain: "Chaos", add: "Kinkou Lifeblade", remove: "Miss Fortune" },
  { domain: "Chaos", add: "Shadow Order Disciple", remove: "Mystic Poro" },
  { domain: "Chaos", add: "Up from the Deep", remove: "Hard Bargain" },
  { domain: "Chaos", add: "Tornado Warrior", remove: "Sinister Poro" },
  { domain: "Order", add: "Dragon Form", remove: "Drag Under" },
  { domain: "Order", add: "Keeper of Law", remove: "Galio, Indefeatable" },
  { domain: "Order", add: "Masa, Crashing Thunder", remove: "Renata Glasc, Industrialist" },
  { domain: "Order", add: "Solari Sunhawk", remove: "Spectral Matron" },
  { domain: "Order", add: "Soulspinner", remove: "Unsung Hero" },
  { domain: "Fury", add: "Pendulum Blade", remove: "Iron Ballista" },
  { domain: "Calm", add: "Frostcoat Mother", remove: "Janna, Savior" },
  { domain: "Calm", add: "Palaa Protector", remove: "Frisky Hunter" },
  { domain: "Mind", add: "Covert Informant", remove: "Lecuring Yordle" },
  { domain: "Mind", add: "Applied Researchers", remove: "Ezreal, Dashing" },
  { domain: "Mind", add: "Clairvoyance", remove: "Singularity" },
  { domain: "Mind", add: "Shock Blast", remove: "Crescent Strike" },
  { domain: "Body", add: "Baccai Witherclaw", remove: "Fiora, Peerless" },
  { domain: "Body", add: "Profiteer", remove: "Mountain Drake" },
  { domain: "Body", add: "Onslaught", remove: "Primal Strength" },
  { domain: "Chaos", add: "Tail-Cloaked Matriarch", remove: "Sivir, Mercenary" },
  { domain: "Order", add: "Escaped Grayback", remove: "Loyal Poro" },
  { domain: "Order", add: "Noxian Emissary", remove: "Enthralling Protector" },
  { domain: "Fury", add: "Eclipse Dragon", remove: "Revna the Lorekeeper" },
  { domain: "Fury", add: "Rage Amplifier", remove: "Raging Firebrand" },
  { domain: "Fury", add: "Renekton Rage Fueled", remove: "Blazing Scorcher" },
  { domain: "Fury", add: "Twilight Reveler", remove: "Rell, Magnetic" },
  { domain: "Calm", add: "Akali Slient", remove: "Lillia, Protector of Dreams" },
  { domain: "Calm", add: "Riven Shattered", remove: "Last Stand" },
  // The sheet lists "Ezreal, Dashing" as the removed card twice; the first swap
  // above already took him out, so this one only adds.
  { domain: "Mind", add: "Nasus Guardian of Knowledge", remove: "Ezreal, Dashing" },
  { domain: "Body", add: "Ambessa The Wolf", remove: "Carnivorous Snapvine" },
  { domain: "Body", add: "Gangplank Naval", remove: "Gentle Gemdragon" },
  { domain: "Body", add: "Hextech Disc", remove: "Nidalee, Cat Form" },
  { domain: "Body", add: "Jayce Hammer in Hand", remove: "Qiyana, Victorius" },
  { domain: "Chaos", add: "Illaoi Prophet of the Great Kraken", remove: "Angler Beast" },
  { domain: "Chaos", add: "Mel Defiant Soul", remove: "Draven, Audacious" },
  { domain: "Chaos", add: "Zed Without a Sound", remove: "Downwell" },
  { domain: "Order", add: "Kayle Justified", remove: "Soraka, Wanderer" },
  { domain: "Order", add: "Kennen Keeper of Balance", remove: "Poppy, Defender of the Meek" },
  { domain: "Fury", add: "Akali Deadly Weapon", remove: "Eager Drakehound" },
  { domain: "Fury", add: "Endless Riches", remove: "Sky Splitter" },
  { domain: "Calm", add: "Nasus Ascended", remove: "Blitzcrank" },
  { domain: "Mind", add: "Mel Newly Awakened", remove: "Kai'sa, Evolutionary" },
  { domain: "Mind", add: "Bottled Constellation", remove: "Falling Comet" },
  { domain: "Body", add: "Renekton Brute", remove: "Herald of the Scales" },
  { domain: "Body", add: "Corrupted Dragon", remove: "Direwing" },
  { domain: "Chaos", add: "Kennen Storm of Shuriken", remove: "Diana, No Longer Human" },
  { domain: "Chaos", add: "Ocean Drake", remove: "Blast Cone" },
  { domain: "Chaos", add: "Kharox", remove: "Rhasa the Sunderer" },
  { domain: "Order", add: "Ambessa Respected and Feared", remove: "Rek'Sai, Swarm Queen" },
  { domain: "Calm", add: "Zhonya's Hourglass", remove: "Sterak's Gage" },
  { domain: "Chaos", add: "Yasuo Windrider", remove: "Cursed Sarcophagus" },
  { domain: "Calm", add: "Emperor's Divide", remove: "Not So Fast" },
  { domain: "Chaos", add: "Kayn Unleashed", remove: "Lunar Boon" },
  { domain: "Fury", add: "Recursive Bow", remove: "Assembly Rig" },
  { domain: "Fury", add: "Sharkling", remove: "Prepared Neophyte" },
  { domain: "Fury", add: "Monster Harpoon", remove: "Vault Breaker" },
];

/**
 * Sheet name → catalog base name, for the entries where normalisation alone
 * can't bridge a typo or spelling difference. Grown by running the script and
 * reading the unresolved list.
 */
const FIXUPS: Record<string, string> = {
  "Jhin. Murderous Artist": "Jhin - Murderous Artist",
  "Brynhir Thudersong": "Brynhir Thundersong",
  "Akshan, Mischievious": "Akshan - Mischievous",
  "Fiora, Victorius": "Fiora - Victorious",
  "Vex, Apatheic": "Vex - Apathetic",
  "Akali Slient": "Akali - Silent",
  Bushwack: "Bushwhack",
  "Perched Grimwym": "Perched Grimwyrm",
  "Recursive Bow": "Recurve Bow",
  "Palaa Protector": "Pakaa Protector",
  "Keeper of the Mask": "Keeper of Masks",
  "Gutteral Roar": "Guttural Roar",
  "Platewurm Egg": "Platewyrm Egg",
  // The sheet just says "Nocturne"; the only Chaos Nocturne printing.
  Nocturne: "Nocturne - Horrifying",
  // "Karma, Collector" on the sheet; the catalog's only Karma card. Flagged in
  // the sheet-housekeeping list as a probable misname.
  "Karma, Collector": "Karma - Channeler",
};

// ── Catalog plumbing (same approach as sync-cards.ts) ───────────────────────

interface Product {
  productId: number;
  name: string;
  imageUrl: string;
  extendedData?: { name: string; value: string }[];
  setCode?: string;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

const ext = (p: Product, key: string) => p.extendedData?.find((d) => d.name === key)?.value ?? "";
const baseName = (name: string) => name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
const norm = (s: string) =>
  s.toLowerCase().replace(/['’.]/g, "").replace(/[,\-–]/g, " ").replace(/\s+/g, " ").trim();

function rank(p: Product): number {
  const n = p.name;
  if (!/\(/.test(n)) return 0;
  if (/\(Signature\)/.test(n)) return 1;
  if (/\(Overnumbered\)/.test(n)) return 2;
  if (/\(Alternate Art\)/.test(n)) return 3;
  return 4;
}

function pick(candidates: Product[]): Product | null {
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => rank(a) - rank(b) || ext(a, "Number").localeCompare(ext(b, "Number")))[0];
}

const slugify = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, "").replace(/ /g, "-");

async function downloadArt(p: Product, slug: string): Promise<string> {
  const url = p.imageUrl.replace(/_\d+w\.jpg$/, "_in_1000x1000.jpg");
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${slug}: art HTTP ${res.status} (${url})`);
  writeFileSync(path.join(ART_DIR, `${slug}.jpg`), Buffer.from(await res.arrayBuffer()));
  return `${slug}.jpg`;
}

async function main() {
  mkdirSync(ART_DIR, { recursive: true });

  // Apply the Vendetta patch to each column.
  const lists: Record<Domain, string[]> = { ...BASE_LISTS };
  for (const domain of Object.keys(lists) as Domain[]) {
    let cards = [...BASE_LISTS[domain]];
    for (const swap of VENDETTA_SWAPS.filter((s) => s.domain === domain)) {
      const i = cards.findIndex((c) => norm(c) === norm(swap.remove));
      if (i >= 0) cards.splice(i, 1);
      else console.warn(`[${domain}] remove not found (already gone?): ${swap.remove}`);
      cards.push(swap.add);
    }
    lists[domain] = cards;
    if (cards.length !== 55) console.warn(`[${domain}] ${cards.length} cards after patch (expected 55)`);
  }

  console.log("fetching Riftbound catalog…");
  const groups = (await fetchJson<{ results: { groupId: number; abbreviation: string }[] }>(`${BASE}/groups`)).results;
  const products: Product[] = [];
  for (const g of groups) {
    const r = await fetchJson<{ results: Product[] }>(`${BASE}/${g.groupId}/products`);
    for (const p of r.results) products.push({ ...p, setCode: g.abbreviation });
  }
  console.log(`  ${products.length} products across ${groups.length} sets`);

  // Index base names once; resolution is normalised-equality with fixups.
  const byNorm = new Map<string, Product[]>();
  for (const p of products) {
    const key = norm(baseName(p.name));
    const arr = byNorm.get(key) ?? [];
    arr.push(p);
    byNorm.set(key, arr);
  }

  const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Epic"];
  const unresolved: string[] = [];
  const entries: string[] = [];

  for (const domain of ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"] as Domain[]) {
    const rarities: Record<string, number> = {};
    const epics: { name: string; energy: string; power: string; slug: string; product: Product }[] = [];

    for (const sheetName of lists[domain]) {
      const lookup = FIXUPS[sheetName] ?? sheetName;
      const hit = pick(byNorm.get(norm(lookup)) ?? []);
      if (!hit) {
        unresolved.push(`[${domain}] ${sheetName}`);
        continue;
      }
      const rarity = ext(hit, "Rarity");
      rarities[rarity] = (rarities[rarity] ?? 0) + 1;
      if (rarity === "Epic") {
        epics.push({
          name: baseName(hit.name),
          energy: ext(hit, "Energy Cost"),
          power: ext(hit, "Power Cost"),
          slug: slugify(baseName(hit.name)),
          product: hit,
        });
      }
    }

    // Bombs first: the guide reads top-end down, like the sheet's price column.
    epics.sort((a, b) => Number(b.energy || 0) - Number(a.energy || 0));

    console.log(
      `${domain.padEnd(6)} ${lists[domain].length} cards → ` +
        RARITY_ORDER.map((r) => `${r} ${rarities[r] ?? 0}`).join(", ") +
        ` → ${epics.length} epics`
    );

    const cards: string[] = [];
    for (const e of epics) {
      const file = await downloadArt(e.product, e.slug);
      cards.push(
        `    { slug: ${JSON.stringify(e.slug)}, name: ${JSON.stringify(e.name)}, ` +
          `energy: ${JSON.stringify(e.energy)}, power: ${JSON.stringify(e.power)}, file: ${JSON.stringify(file)} },`
      );
    }
    entries.push(`  ${domain}: [\n${cards.join("\n")}\n  ],`);
  }

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/cube/sync-domains.ts. Do not edit by hand.\n` +
      `// The Epic-rarity cards in each domain column of the cube, Vendetta patch\n` +
      `// applied, art vendored to public/cube-cards/ from tcgcsv.com.\n\n` +
      `import type { Domain } from "./props";\n\n` +
      `export interface DomainEpic {\n  slug: string;\n  name: string;\n  energy: string;\n  power: string;\n` +
      `  /** Filename under public/cube-cards/ */\n  file: string;\n}\n\n` +
      `export const DOMAIN_EPICS: Record<Domain, DomainEpic[]> = {\n${entries.join("\n")}\n};\n`,
    "utf8"
  );
  console.log(`\nwrote ${path.relative(process.cwd(), GENERATED)}`);

  if (unresolved.length) {
    console.log(`\n${unresolved.length} unresolved (excluded from the guides until fixed):`);
    for (const u of unresolved) console.log(`  - ${u}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
